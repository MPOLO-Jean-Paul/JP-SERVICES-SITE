import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

const dir = join(process.cwd(), "public", "brand", "mobile-menu");
const budget = 100 * 1024;
for (const id of ["services", "learn", "resources", "explore"]) {
  const input = join(dir, id + ".png");
  const output = join(dir, id + "-v1.webp");
  let bytes;
  for (const width of [800, 720, 640]) {
    for (const quality of [80, 74, 68, 60]) {
      bytes = await sharp(input).resize({ width, withoutEnlargement: true })
        .webp({ quality, effort: 5 }).toBuffer();
      if (bytes.length <= budget) break;
    }
    if (bytes.length <= budget) break;
  }
  if (!bytes || bytes.length > budget) throw new Error("Mobile showcase exceeds size budget: " + id);
  await writeFile(output, bytes);
  console.log("Mobile menu " + id + ": " + Math.ceil(bytes.length / 1024) + " KiB");
}
