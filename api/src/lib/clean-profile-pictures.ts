import fs from "node:fs";
import path from "node:path";
import {sniffImage} from "./validate.js";
import {stripMetadata} from "./strip-metadata.js";

// Removes embedded metadata (location, camera details) from profile pictures that
// were uploaded before uploads were cleaned. Safe to run on every start: a file is
// only rewritten when stripping actually removes something.
export async function cleanProfilePictures(dir: string) {
  let names: string[];
  try {
    names = await fs.promises.readdir(dir);
  } catch {
    return {checked: 0, cleaned: 0};
  }
  let checked = 0;
  let cleaned = 0;
  for (const name of names) {
    const file = path.join(dir, name);
    try {
      const bytes = new Uint8Array(await fs.promises.readFile(file));
      const kind = sniffImage(bytes);
      if (!kind) continue;
      checked++;
      const clean = stripMetadata(bytes, kind);
      if (!clean || Buffer.from(clean).equals(Buffer.from(bytes))) continue;
      const tmp = `${file}.tmp`;
      await fs.promises.writeFile(tmp, clean);
      await fs.promises.rename(tmp, file);
      cleaned++;
    } catch (err) {
      console.error(`Could not clean ${name}:`, err);
    }
  }
  return {checked, cleaned};
}
