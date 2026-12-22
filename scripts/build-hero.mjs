/**
 * Builds the hero pictures and the two pour videos from the master frames.
 *
 *   node scripts/build-master.mjs                     the master frames
 *   BLENDER=path/to/blender FFMPEG=path/to/ffmpeg node scripts/build-hero.mjs
 *                                                     everything the page loads
 *
 * The cream is modelled in scripts/cream.py. The still picture is the last frame of the video,
 * saved as art/hero/master-cream.png, so the two cannot differ.
 *
 * Add "pictures" to rebuild only the pictures from that file, or "encode" to reuse the frames
 * already in SHAKE_WORK. The rest also needs Python with NumPy.
 * All numbers are pixels in the 1920 x 966 master.
 */
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const W = 1920;
const H = 966;
const OUT = 'src/assets/hero';
/** The animated window. HeroShake.astro and build-shake.py use the same numbers. */
const BOX = { left: 1240, top: 0, width: 328, height: 864 };
const FPS = 34;
await mkdir(OUT, { recursive: true });

const only = process.argv[2];
const work = process.env.SHAKE_WORK ?? (only === 'pictures' ? '' : await mkdtemp(join(tmpdir(), 'shake-')));
if (!only) {
  const crop = { left: 1008, top: 0, width: 724, height: H };
  for (const name of ['empty', 'nostraw', 'finished'])
    await writeFile(`${work}/${name}.rgb`, await sharp(`art/hero/master-${name}.png`).removeAlpha().extract(crop).raw().toBuffer());
  await writeFile(`${work}/straw.rgba`, await sharp('art/hero/master-straw.png').ensureAlpha().extract(crop).raw().toBuffer());
  execFileSync(process.env.BLENDER ?? 'blender', ['-b', '--factory-startup', '-P', 'scripts/cream.py', '--', `${work}/cream/f`, '0:99:1'], { stdio: 'ignore' });
  execFileSync('python', ['scripts/build-shake.py', work], { stdio: 'inherit' });
}
if (only !== 'pictures') {
  const frames = await readFile(`${work}/shake.rgb`);
  const last = await sharp(frames.subarray(frames.length - BOX.width * BOX.height * 3), { raw: { width: BOX.width, height: BOX.height, channels: 3 } }).png().toBuffer();
  await sharp('art/hero/master-finished.png').removeAlpha().composite([{ input: last, left: BOX.left, top: BOX.top }]).removeAlpha().toFile('art/hero/master-cream.png');
}

const finished = await sharp('art/hero/master-cream.png').removeAlpha().png().toBuffer();
const empty = await sharp('art/hero/master-empty.png').removeAlpha().png().toBuffer();

// Desktop: the photo, continued to the left by a mirrored, darkened strip.
const EXTRA = 480;
const strip = await sharp(finished).extract({ left: 0, top: 0, width: EXTRA, height: H }).flop().toBuffer();
const shade = Buffer.from(
  `<svg width="${W + EXTRA}" height="${H}"><linearGradient id="g"><stop offset="0" stop-color="#140a06" stop-opacity=".62"/><stop offset=".3" stop-color="#140a06" stop-opacity=".34"/><stop offset=".56" stop-color="#140a06" stop-opacity="0"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
);
await sharp({ create: { width: W + EXTRA, height: H, channels: 3, background: '#1b0f0a' } })
  .composite([{ input: strip, left: 0, top: 0 }, { input: finished, left: EXTRA, top: 0 }, { input: shade }])
  .png()
  .toFile(`${OUT}/scene-wide.png`);

// Phone: the glass stands in the middle, and the panelling's vertical grain is drawn upward to make room for the headline.
// The master ends 72 px short on the right, so its blurred edge is mirrored. The shade is measured from the photo's top
// edge: moving it against the glass would mean encoding the phone video again.
const PHONE = { left: 752, width: 1240, height: 880, extra: 1020 };
const phoneHeight = PHONE.height + PHONE.extra;
const phoneShade = Buffer.from(
  `<svg width="${PHONE.width}" height="${phoneHeight}"><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${PHONE.extra - 690}" y2="${PHONE.extra + 880}"><stop offset="0" stop-color="#1b0d07" stop-opacity=".9"/><stop offset=".36" stop-color="#1b0d07" stop-opacity=".74"/><stop offset=".53" stop-color="#1b0d07" stop-opacity="0"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
);
const past = PHONE.left + PHONE.width - W;
const edge = await sharp(finished).extract({ left: W - past, top: 0, width: past, height: H }).flop().toBuffer();
const broad = await sharp({ create: { width: W + past, height: H, channels: 3, background: '#1b0f0a' } })
  .composite([{ input: finished, left: 0, top: 0 }, { input: edge, left: W, top: 0 }])
  .png()
  .toBuffer();
const column = await sharp(broad).extract({ left: PHONE.left, top: 0, width: PHONE.width, height: PHONE.height }).toBuffer();
const grain = await sharp(broad)
  .extract({ left: PHONE.left, top: 0, width: PHONE.width, height: 26 })
  .resize(PHONE.width, PHONE.extra + 2, { fit: 'fill', kernel: 'cubic' })
  .toBuffer();
await sharp({ create: { width: PHONE.width, height: phoneHeight, channels: 3, background: '#1b0f0a' } })
  .composite([{ input: grain, left: 0, top: 0 }, { input: column, left: 0, top: PHONE.extra }, { input: phoneShade }])
  .png()
  .toFile(`${OUT}/scene-phone.png`);

// The empty glass, shown until the video starts. On phones it sits under the same shade as the scene.
const shadeOverBox = await sharp(phoneShade).extract({ left: BOX.left - PHONE.left, top: PHONE.extra, width: BOX.width, height: BOX.height }).png().toBuffer();
const still = await sharp(empty).extract(BOX).png().toBuffer();
await sharp(still).webp({ quality: 80 }).toFile(`${OUT}/empty-wide.webp`);
await sharp(still).composite([{ input: shadeOverBox }]).webp({ quality: 80 }).toFile(`${OUT}/empty-phone.webp`);

// The link preview.
await sharp(`${OUT}/scene-wide.png`).extract({ left: 560, top: 0, width: 1840, height: H }).resize(1200, 630).jpeg({ quality: 82, mozjpeg: true }).toFile('public/share.jpg');

if (only !== 'pictures') {
  const ffmpeg = process.env.FFMPEG ?? 'ffmpeg';
  // The phone version sits under the scene's shade, and anything coming in from above appears out of it.
  const wide = await readFile(`${work}/shake.rgb`);
  const size = BOX.width * BOX.height * 3;
  const veil = await sharp(shadeOverBox).ensureAlpha().raw().toBuffer();
  const first = wide.subarray(0, size);
  const phone = Buffer.alloc(wide.length);
  for (let f = 0; f < wide.length; f += size)
    for (let y = 0, i = 0, p = 0; y < BOX.height; y++) {
      const t = Math.min(1, y / 34);
      const seen = t * t * (3 - 2 * t);
      for (let x = 0; x < BOX.width; x++, p += 4) {
        const a = veil[p + 3] / 255;
        for (let c = 0; c < 3; c++, i++) phone[f + i] = (first[i] + (wide[f + i] - first[i]) * seen) * (1 - a) + veil[p + c] * a + 0.5;
      }
    }
  await writeFile(`${work}/shake-phone.rgb`, phone);
  for (const [name, source] of [['pour-wide', 'shake.rgb'], ['pour-phone', 'shake-phone.rgb']])
    execFileSync(ffmpeg, [
      '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${BOX.width}x${BOX.height}`, '-r', String(FPS), '-i', `${work}/${source}`,
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=nv12',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
      ...(process.env.ENCODER ?? '-c:v libx264 -preset slow -crf 19').split(' '),
      '-an', '-movflags', '+faststart', `${OUT}/${name}.mp4`,
    ]);
  if (!process.env.SHAKE_WORK) await rm(work, { recursive: true });
}
