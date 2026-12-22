/** Cuts tall screenshots into side-by-side columns for review: node scripts/strip.mjs <out> <file...> */
import sharp from 'sharp';
const [out, ...files] = process.argv.slice(2);
const parts = [];
let left = 0;
for (const file of files) {
  const { width, height } = await sharp(file).metadata();
  for (let top = 0; top < height; top += 2200) {
    parts.push({ input: await sharp(file).extract({ left: 0, top, width, height: Math.min(2200, height - top) }).png().toBuffer(), left, top: 0 });
    left += width + 16;
  }
}
await sharp({ create: { width: left, height: 2200, channels: 3, background: '#777' } }).composite(parts).png().toFile(out);
