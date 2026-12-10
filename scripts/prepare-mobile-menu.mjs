import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
const dir = join(process.cwd(), "public", "brand", "mobile-menu");
const budget = 100 * 1024;
for (const id of ["services", "learn", "resources", "explore"]) {
  for (const width of [400, 800]) {
    let bytes;
    for (const quality of [82, 76, 70, 64, 58, 50, 42, 34]) {
      bytes = await sharp(join(dir, id + ".png")).resize({ width, height: width * 9 / 16, fit: "cover" })
        .webp({ quality, effort: 5 }).toBuffer();
      if (bytes.length <= budget) break;
    }
    if (!bytes || bytes.length > budget) throw new Error("Mobile showcase exceeds size budget: " + id);
    await writeFile(join(dir, id + "-v2-" + width + ".webp"), bytes);
    console.log("Mobile menu " + id + "/" + width + ": " + Math.ceil(bytes.length / 1024) + " KiB");
  }
}
