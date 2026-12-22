/**
 * Builds the hero scene and the layers of the milkshake animation from the four
 * frames in art/hero. Run after changing a frame: node scripts/build-hero.mjs
 *
 * All coordinates below are pixels in the 1920 x 966 "finished" frame.
 */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const W = 1920;
const H = 966;
const OUT = 'src/assets/hero';
/** The animated window. HeroShake.astro and shake.ts use the same numbers. */
const BOX = { left: 1240, top: 0, width: 320, height: 880 };
/** How far the generated frames sit to the right of the finished one. */
const SHIFT = { empty: 5, filled: 5, table: 7 };

await mkdir(OUT, { recursive: true });
const frame = (name) => sharp(`art/hero/${name}.png`).removeAlpha();

// Outlines were traced on a crop that starts at 1200, 40.
const at = (points) => points.map(([x, y]) => [x + 1200, y + 40]);
const body = at([
  [74, 317], [76, 380], [79, 440], [84, 490], [92, 540], [100, 585], [110, 630], [122, 665], [139, 698],
  [199, 698], [217, 665], [230, 630], [241, 590], [252, 540], [259, 490], [264, 440], [267, 380], [270, 317],
]);
const foot = at([
  [139, 696], [130, 704], [132, 714], [142, 722], [110, 742], [86, 772], [74, 795], [100, 808], [160, 812],
  [230, 808], [267, 795], [255, 772], [230, 742], [200, 722], [210, 714], [212, 704], [199, 696],
]);
const cream = at([
  [78, 319], [81, 303], [87, 285], [97, 276], [110, 270], [121, 270], [123, 257], [131, 245], [135, 228], [145, 215],
  [160, 210], [166, 216], [177, 219], [187, 231], [197, 239], [201, 247], [211, 251], [214, 266], [220, 278],
  [217, 288], [228, 300], [250, 303], [262, 319],
]);
const straw = at([[316, 103], [335, 106], [257, 316], [241, 312]]);

/** A mask of polygons, optionally grown and softened, in BOX coordinates. */
const mask = (polygons, { grow = 0, soft = 1 } = {}) => {
  const shapes = polygons
    .map((p) => `<polygon points="${p.map(([x, y]) => `${x - BOX.left},${y - BOX.top}`).join(' ')}"/>`)
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${BOX.width}" height="${BOX.height}"><rect width="100%" height="100%" fill="#000"/><g fill="#fff" stroke="#fff" stroke-linejoin="round" stroke-width="${grow * 2}">${shapes}</g></svg>`;
  return sharp(Buffer.from(svg)).blur(Math.max(soft, 0.31)).extractChannel(0).raw().toBuffer();
};

const cut = async (name, polygons, options) => {
  const pixels = await frame(name)
    .extract({ ...BOX, left: BOX.left + (SHIFT[name] ?? 0) })
    .raw()
    .toBuffer();
  const raw = { width: BOX.width, height: BOX.height };
  return sharp(pixels, { raw: { ...raw, channels: 3 } })
    .joinChannel(await mask(polygons, options), { raw: { ...raw, channels: 1 } })
    .png()
    .toBuffer();
};

const layers = {
  glass: await cut('empty', [body, foot], { grow: 1, soft: 1.2 }),
  milk: await cut('filled', [body], { soft: 1.2 }),
  body: await cut('finished', [body], { soft: 1.2 }),
  cream: await cut('finished', [cream], { grow: 0.5, soft: 0.9 }),
  straw: await cut('finished', [straw], { soft: 0.7 }),
};
for (const [name, png] of Object.entries(layers)) await sharp(png).webp({ quality: 88 }).toFile(`${OUT}/${name}.webp`);

// The spot without the shake: the empty frame above the rim, the table frame below it.
const above = await cut('empty', [cream, straw], { grow: 7, soft: 3 });
let below = await cut('table', [body, foot], { grow: 8, soft: 4 });

// Under the foot, use clean tabletop from the finished photo itself, shaded to meet its surroundings on both sides.
{
  const TABLE = 726;
  const FROM = 232;
  const [left, right] = [1250, 1484];
  const { data: photo } = await frame('finished').raw().toBuffer({ resolveWithObject: true });
  const near = (x, y, c) => {
    let total = 0;
    let count = 0;
    for (let dy = -7; dy <= 7; dy++)
      for (let dx = -5; dx <= 5; dx++) {
        const row = Math.max(TABLE + 2, Math.min(H - 1, y + dy));
        total += photo[(row * W + x + dx) * 3 + c];
        count++;
      }
    return total / count;
  };
  const { data, info } = await sharp(below).raw().toBuffer({ resolveWithObject: true });
  for (let y = TABLE; y < info.height; y++)
    for (let c = 0; c < 3; c++) {
      const start = near(left, y, c) / near(left + FROM, y, c);
      const end = near(right, y, c) / near(right + FROM, y, c);
      for (let x = Math.max(left, BOX.left); x <= right; x++) {
        const gain = start + ((end - start) * (x - left)) / (right - left);
        data[(y * info.width + x - BOX.left) * info.channels + c] = Math.min(255, photo[(y * W + x + FROM) * 3 + c] * gain);
      }
    }
  below = await sharp(data, { raw: info }).png().toBuffer();
}
await sharp(above).composite([{ input: below }]).webp({ quality: 74 }).toFile(`${OUT}/bare.webp`);

// Desktop scene: the photo, continued to the left by a mirrored, darkened strip.
const EXTRA = 480;
const finished = await frame('finished').extract({ left: 0, top: 0, width: W, height: H }).png().toBuffer();
const strip = await sharp(finished).extract({ left: 0, top: 0, width: EXTRA, height: H }).flop().toBuffer();
const shade = Buffer.from(
  `<svg width="${W + EXTRA}" height="${H}"><linearGradient id="g"><stop offset="0" stop-color="#140a06" stop-opacity=".62"/><stop offset=".3" stop-color="#140a06" stop-opacity=".34"/><stop offset=".56" stop-color="#140a06" stop-opacity="0"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
);
await sharp({ create: { width: W + EXTRA, height: H, channels: 3, background: '#1b0f0a' } })
  .composite([{ input: strip, left: 0, top: 0 }, { input: finished, left: EXTRA, top: 0 }, { input: shade }])
  .png()
  .toFile(`${OUT}/scene-wide.png`);

// Phone scene: the panelling's vertical grain is drawn upward to make room for the headline.
const PHONE = { left: 900, width: 730, height: 906, extra: 540 };
const column = await sharp(finished).extract({ left: PHONE.left, top: 0, width: PHONE.width, height: PHONE.height }).toBuffer();
const grain = await sharp(finished)
  .extract({ left: PHONE.left, top: 0, width: PHONE.width, height: 26 })
  .resize(PHONE.width, PHONE.extra + 2, { fit: 'fill', kernel: 'cubic' })
  .toBuffer();
const phoneHeight = PHONE.height + PHONE.extra;
const phoneShade = Buffer.from(
  `<svg width="${PHONE.width}" height="${phoneHeight}"><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#1b0d07" stop-opacity=".9"/><stop offset=".34" stop-color="#1b0d07" stop-opacity=".74"/><stop offset=".5" stop-color="#1b0d07" stop-opacity="0"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
);
await sharp({ create: { width: PHONE.width, height: phoneHeight, channels: 3, background: '#1b0f0a' } })
  .composite([{ input: grain, left: 0, top: 0 }, { input: column, left: 0, top: PHONE.extra }, { input: phoneShade }])
  .png()
  .toFile(`${OUT}/scene-phone.png`);
