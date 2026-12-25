import {test} from "node:test";
import assert from "node:assert/strict";
import {stripMetadata} from "../src/lib/strip-metadata.ts";

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const has = (b: Uint8Array, s: string) => Buffer.from(b).includes(Buffer.from(s, "latin1"));

function exifApp1(orientation: number) {
  // Exif\0\0 + big-endian TIFF, IFD0: Orientation + GPSInfo pointer, then a fake GPS blob
  const tiff = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 2,
    0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0,
    0x88, 0x25, 0, 4, 0, 0, 0, 1, 0, 0, 0, 38,
    0, 0, 0, 0, ...ascii("GPS-LAT-44.6N-LNG-17.9E")];
  const payload = [...ascii("Exif"), 0, 0, ...tiff];
  const len = payload.length + 2;
  return [0xff, 0xe1, len >> 8, len & 0xff, ...payload];
}

test("jpeg: drops EXIF/GPS, comments and IPTC, keeps orientation and image data", () => {
  const dqt = [0xff, 0xdb, 0, 4, 1, 2];
  const com = [0xff, 0xfe, 0, 9, ...ascii("secret!")];
  const iptc = [0xff, 0xed, 0, 7, ...ascii("IPTC_")];
  const sos = [0xff, 0xda, 0, 4, 9, 9, 0xaa, 0xbb, 0xff, 0xd9];
  const input = new Uint8Array([0xff, 0xd8, ...exifApp1(6), ...com, ...iptc, ...dqt, ...sos]);
  const out = stripMetadata(input, "jpg")!;
  assert.ok(out);
  assert.ok(!has(out, "GPS-LAT"));
  assert.ok(!has(out, "secret!"));
  assert.ok(!has(out, "IPTC_"));
  assert.ok(has(out, "Exif"), "orientation APP1 present");
  assert.deepEqual([...out.subarray(0, 4)], [0xff, 0xd8, 0xff, 0xe1]);
  const tail = Buffer.from(out).subarray(out.length - 16);
  assert.ok(Buffer.from(tail).includes(Buffer.from([1, 2, 0xff, 0xda])), "DQT and scan kept");
  assert.ok(Buffer.from(out).includes(Buffer.from([0x01, 0x12, 0x00, 0x03])) === false); // re-written little-endian
  assert.ok(Buffer.from(out).includes(Buffer.from([0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, 0x06, 0x00])));
});

test("jpeg: orientation 1 or missing adds no EXIF", () => {
  const input = new Uint8Array([0xff, 0xd8, ...exifApp1(1), 0xff, 0xda, 0, 2, 0xff, 0xd9]);
  const out = stripMetadata(input, "jpg")!;
  assert.ok(!has(out, "Exif"));
});

function pngChunk(type: string, data: number[]) {
  const len = data.length;
  return [len >>> 24, (len >> 16) & 255, (len >> 8) & 255, len & 255, ...ascii(type), ...data, 0, 0, 0, 0];
}

test("png: drops text and eXIf chunks", () => {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const input = new Uint8Array([...sig, ...pngChunk("IHDR", Array(13).fill(1)), ...pngChunk("tEXt", ascii("Author\0me")),
    ...pngChunk("eXIf", ascii("GPS-LAT")), ...pngChunk("IDAT", [5, 6]), ...pngChunk("IEND", [])]);
  const out = stripMetadata(input, "png")!;
  assert.ok(!has(out, "Author") && !has(out, "GPS-LAT"));
  assert.ok(has(out, "IHDR") && has(out, "IDAT") && has(out, "IEND"));
});

test("webp: drops EXIF/XMP chunks, clears VP8X flags, fixes RIFF size", () => {
  const chunk = (t: string, d: number[]) => [...ascii(t), d.length & 255, 0, 0, 0, ...d, ...(d.length & 1 ? [0] : [])];
  const body = [...ascii("WEBP"), ...chunk("VP8X", [0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0]), ...chunk("VP8 ", [1, 2, 3, 4]),
    ...chunk("EXIF", ascii("GPS-LAT")), ...chunk("XMP ", ascii("<x>"))];
  const input = new Uint8Array([...ascii("RIFF"), body.length & 255, body.length >> 8, 0, 0, ...body]);
  const out = stripMetadata(input, "webp")!;
  assert.ok(!has(out, "GPS-LAT") && !has(out, "<x>"));
  const dv = new DataView(out.buffer, out.byteOffset);
  assert.equal(dv.getUint32(4, true), out.length - 8);
  assert.equal(out[20] & 0x0c, 0, "EXIF/XMP flags cleared");
});

test("garbage returns null", () => {
  assert.equal(stripMetadata(new Uint8Array([0xff, 0xd8, 0x00, 0x01]), "jpg"), null);
});

test("cleanProfilePictures rewrites only files that carried metadata", async () => {
  const {mkdtemp, writeFile, readFile, readdir, rm} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const {cleanProfilePictures} = await import("../src/lib/clean-profile-pictures.ts");
  const dir = await mkdtemp(join(tmpdir(), "geo-pics-"));
  const sos = [0xff, 0xda, 0, 4, 9, 9, 0xaa, 0xbb, 0xff, 0xd9];
  const dirty = new Uint8Array([0xff, 0xd8, ...exifApp1(1), ...sos]);
  const clean = new Uint8Array([0xff, 0xd8, ...sos]);
  await writeFile(join(dir, "a.jpg"), dirty);
  await writeFile(join(dir, "b.jpg"), clean);
  await writeFile(join(dir, "notes.txt"), "not an image");
  const result = await cleanProfilePictures(dir);
  assert.deepEqual(result, {checked: 2, cleaned: 1});
  assert.ok(!has(new Uint8Array(await readFile(join(dir, "a.jpg"))), "GPS-LAT"));
  assert.deepEqual([...await readFile(join(dir, "b.jpg"))], [...clean]);
  assert.deepEqual((await readdir(dir)).sort(), ["a.jpg", "b.jpg", "notes.txt"]);
  assert.deepEqual(await cleanProfilePictures(dir), {checked: 2, cleaned: 0}, "second run changes nothing");
  await rm(dir, {recursive: true});
});
