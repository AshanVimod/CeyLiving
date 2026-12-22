import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

// B15: small, real JPEG photos for the uploads (SEC-07: the worker checks the real file and converts it). Each one is
// a plain colour field at 1000x800, above the minimum side, made fresh so no photo of a person is ever used.

const folder = path.join("test-results", "e2e-photos");

export async function photo(name: string, colour: { r: number; g: number; b: number }): Promise<string> {
  fs.mkdirSync(folder, { recursive: true });
  const file = path.join(folder, `${name}.jpg`);
  await sharp({ create: { width: 1000, height: 800, channels: 3, background: colour } })
    .jpeg({ quality: 80 })
    .toFile(file);
  return file;
}
