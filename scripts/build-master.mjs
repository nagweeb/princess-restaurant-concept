/**
 * Builds the master frames of the hero from the photographs in art/hero:
 *   master-finished.png  the photograph, with its own cream (build-hero.mjs replaces that)
 *   master-empty.png     the same pixels everywhere, with an empty glass
 *   master-nostraw.png   the same, before the straw goes in
 *   master-straw.png     the straw alone
 * Run: node scripts/build-master.mjs, then node scripts/build-hero.mjs
 */
import sharp from 'sharp';

const W = 1920;
const H = 966;
const SHIFT = { empty: 5, table: 7, finished: 0 };
/** The shake is enlarged from the point where the foot meets the table. */
const SCALE = 1.15;
const BASE = { x: 1370, y: 849 };

const at = (points) => points.map(([x, y]) => [x + 1200, y + 40]);
const body = at([
  [75, 319.5], [76, 380], [79, 440], [84, 490], [92, 540], [100, 585], [110, 630], [122, 665], [139, 698],
  [199, 698], [217, 665], [230, 630], [241, 590], [252, 540], [259, 490], [264, 440], [267, 380], [269, 319.5],
]);
const foot = at([
  [139, 696], [130, 704], [132, 714], [142, 722], [110, 742], [86, 772], [74, 795], [100, 808], [160, 812],
  [230, 808], [267, 795], [255, 772], [230, 742], [200, 722], [210, 714], [212, 704], [199, 696],
]);
const cream = at([
  [80, 319], [83, 304], [89, 287], [98, 278], [111, 272], [122, 271], [124, 258], [132, 246], [135, 228], [145, 215],
  [160, 210], [166, 216], [177, 219], [187, 231], [197, 239], [201, 247], [211, 251], [214, 266], [220, 278],
  [217, 288], [228, 300], [250, 303], [262, 319],
]);
const straw = at([[317.5, 103], [335, 106], [257, 316], [243, 312]]);
/** The empty glass, inside its walls: everything the milk will cover. */
const inside = at([
  [75.5, 317.5], [100, 317], [170, 316.5], [240, 317], [268.5, 317.5], [270, 330], [267, 380], [264, 440], [259, 490], [252, 540], [241, 590], [230, 630], [217, 665], [201, 694],
  [137, 694], [122, 665], [110, 630], [100, 585], [92, 540], [84, 490], [79, 440], [76, 380], [74, 330],
]);

const load = async (name) =>
  sharp(`art/hero/${name}.png`).removeAlpha().extract({ left: SHIFT[name], top: 0, width: W - 8, height: H }).extend({ right: 8, extendWith: 'copy' }).png().toBuffer();
const [finished, empty, table] = await Promise.all(['finished', 'empty', 'table'].map(load));

const poly = (points) => `<polygon points="${points.map((p) => p.join(',')).join(' ')}"/>`;
/** `trim` pulls the soft edge inward, so no old background comes along. */
const mask = (shapes, { grow = 0, soft = 1, trim = 0 }) =>
  sharp(Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/><g fill="#fff" stroke="#fff" stroke-linejoin="round" stroke-width="${grow * 2}">${shapes}</g></svg>`,
  )).blur(Math.max(soft, 0.31)).linear(1 + trim, -255 * trim).extractChannel(0).raw().toBuffer();
const cut = async (image, shapes, options) =>
  sharp(await sharp(image).removeAlpha().raw().toBuffer(), { raw: { width: W, height: H, channels: 3 } })
    .joinChannel(await mask(shapes, options), { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();
const over = (base, ...inputs) => sharp(base).composite(inputs.map((input) => ({ input }))).png().toBuffer();

// 1. The room with no shake in it.
let room = await over(finished, await cut(table, [body, foot, cream, straw].map(poly).join(''), { grow: 16, soft: 6 }));

// 2. The jukebox steps back: a little softer and darker, as it would be further out of focus.
const juke = '<rect x="1425" y="312" width="305" height="335" rx="14"/>';
const quiet = await sharp(room).blur(2.6).linear([0.66, 0.63, 0.61], [4, 2, 1]).png().toBuffer();
room = await over(room, await cut(quiet, juke, { soft: 9 }));

// 3. The shake, enlarged. Photo and outline are scaled apart, so the edge never mixes with black.
const enlarge = async (image) => {
  const [w, h] = [Math.round(W * SCALE), Math.round(H * SCALE)];
  return sharp(await sharp(image).removeAlpha().resize(w, h, { kernel: 'lanczos3', fit: 'fill' }).png().toBuffer())
    .extract({ left: Math.round(BASE.x * SCALE - BASE.x), top: Math.round(BASE.y * SCALE - BASE.y), width: W, height: H })
    .png().toBuffer();
};
const grown = (points) => poly(points.map(([x, y]) => [BASE.x + (x - BASE.x) * SCALE, BASE.y + (y - BASE.y) * SCALE]));
const [bigFinished, bigEmpty] = await Promise.all([finished, empty].map(enlarge));
const plain = await over(
  room,
  await cut(bigFinished, [body, foot].map(grown).join(''), { grow: 0.5, soft: 1.2 }),
  await cut(bigFinished, grown(cream), { soft: 1.7, trim: 1.3 }),
);
const strawCut = await cut(bigFinished, grown(straw), { soft: 1.1, trim: 0.9 });
const shake = await over(plain, strawCut);
const glass = await over(
  room,
  await cut(bigFinished, [body, foot].map(grown).join(''), { grow: 0.5, soft: 1.2 }),
  await cut(bigEmpty, grown(inside), { grow: 0.8, soft: 1.2 }),
);
await sharp(shake).removeAlpha().toFile('art/hero/master-finished.png');
await sharp(plain).removeAlpha().toFile('art/hero/master-nostraw.png');
await sharp(strawCut).toFile('art/hero/master-straw.png');
await sharp(glass).removeAlpha().toFile('art/hero/master-empty.png');
