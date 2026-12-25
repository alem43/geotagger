// Removes embedded metadata (EXIF incl. GPS, XMP, IPTC, comments, text chunks) from
// uploaded profile pictures. JPEG keeps only the EXIF Orientation value, so photos
// taken on phones are still shown the right way up. Returns null if the file
// can't be parsed, so the caller can reject it instead of storing it unchanged.

type Kind = "jpg" | "png" | "webp";

export function stripMetadata(bytes: Uint8Array, kind: Kind): Uint8Array | null {
  try {
    if (kind === "jpg") return stripJpeg(bytes);
    if (kind === "png") return stripPng(bytes);
    return stripWebp(bytes);
  } catch {
    return null;
  }
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function readOrientation(app1: Uint8Array): number | null {
  // app1 = segment payload after the 2-byte length: "Exif\0\0" + TIFF
  if (app1.length < 14 || String.fromCharCode(...app1.subarray(0, 4)) !== "Exif") return null;
  const t = app1.subarray(6);
  const le = t[0] === 0x49 && t[1] === 0x49;
  if (!le && !(t[0] === 0x4d && t[1] === 0x4d)) return null;
  const dv = new DataView(t.buffer, t.byteOffset, t.byteLength);
  const ifd = dv.getUint32(4, le);
  const count = dv.getUint16(ifd, le);
  for (let i = 0; i < count; i++) {
    const e = ifd + 2 + i * 12;
    if (dv.getUint16(e, le) === 0x0112) {
      const v = dv.getUint16(e + 8, le);
      return v >= 1 && v <= 8 ? v : null;
    }
  }
  return null;
}

function orientationSegment(orientation: number): Uint8Array {
  // APP1 with "Exif\0\0" + little-endian TIFF holding one IFD0 entry: Orientation.
  const payload = new Uint8Array(6 + 8 + 2 + 12 + 4);
  payload.set([0x45, 0x78, 0x69, 0x66, 0, 0], 0);
  const dv = new DataView(payload.buffer, 6);
  dv.setUint8(0, 0x49);
  dv.setUint8(1, 0x49);
  dv.setUint16(2, 42, true);
  dv.setUint32(4, 8, true);
  dv.setUint16(8, 1, true);
  dv.setUint16(10, 0x0112, true);
  dv.setUint16(12, 3, true);
  dv.setUint32(14, 1, true);
  dv.setUint16(18, orientation, true);
  dv.setUint32(22, 0, true);
  const len = payload.length + 2;
  return concat([new Uint8Array([0xff, 0xe1, len >> 8, len & 0xff]), payload]);
}

function stripJpeg(b: Uint8Array): Uint8Array {
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error("not a jpeg");
  const keep: Uint8Array[] = [b.subarray(0, 2)];
  let orientation: number | null = null;
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) throw new Error("bad marker");
    const marker = b[i + 1];
    if (marker === 0xff) {
      i += 1;
      continue;
    }
    if (marker === 0xda) {
      keep.push(b.subarray(i));
      break;
    }
    if (marker === 0xd9) {
      keep.push(b.subarray(i, i + 2));
      break;
    }
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      keep.push(b.subarray(i, i + 2));
      i += 2;
      continue;
    }
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) throw new Error("bad length");
    const seg = b.subarray(i, i + 2 + len);
    const isApp1 = marker === 0xe1;
    const drop = isApp1 || marker === 0xed || marker === 0xfe;
    if (isApp1 && orientation === null) orientation = readOrientation(seg.subarray(4));
    if (!drop) keep.push(seg);
    i += 2 + len;
  }
  if (orientation && orientation !== 1) keep.splice(1, 0, orientationSegment(orientation));
  return concat(keep);
}

const PNG_DROP = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "tIME"]);

function stripPng(b: Uint8Array): Uint8Array {
  const keep: Uint8Array[] = [b.subarray(0, 8)];
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let i = 8;
  while (i < b.length) {
    const len = dv.getUint32(i);
    const type = String.fromCharCode(...b.subarray(i + 4, i + 8));
    const end = i + 12 + len;
    if (end > b.length) throw new Error("bad chunk");
    if (!PNG_DROP.has(type)) keep.push(b.subarray(i, end));
    i = end;
    if (type === "IEND") break;
  }
  return concat(keep);
}

function stripWebp(b: Uint8Array): Uint8Array {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const chunks: Uint8Array[] = [];
  let i = 12;
  while (i + 8 <= b.length) {
    const type = String.fromCharCode(...b.subarray(i, i + 4));
    const size = dv.getUint32(i + 4, true);
    const end = i + 8 + size + (size & 1);
    if (end > b.length + 1) throw new Error("bad chunk");
    if (type !== "EXIF" && type !== "XMP ") {
      const chunk = b.slice(i, Math.min(end, b.length));
      if (type === "VP8X") chunk[8] &= ~(0x08 | 0x04);
      chunks.push(chunk);
    }
    i = end;
  }
  const body = concat(chunks);
  const header = new Uint8Array(12);
  header.set(b.subarray(0, 12));
  new DataView(header.buffer).setUint32(4, body.length + 4, true);
  return concat([header, body]);
}
