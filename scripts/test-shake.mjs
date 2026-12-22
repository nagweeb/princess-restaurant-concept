/**
 * Steps through the hero animation in Chrome and compares its last frame with the resting photo.
 *   node scripts/test-shake.mjs <folder> [widths]
 * Writes a sheet with a frame every 100 ms, and the final half second at full size.
 */
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const [out, list = '1440,390'] = process.argv.slice(2);
const url = 'http://localhost:4361/princess-restaurant-concept/';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });

const compare = async (a, b) => {
  const [x, y] = await Promise.all([a, b].map((png) => sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  let total = 0, worst = 0, over = 0;
  for (let i = 0; i < x.data.length; i++) {
    const d = Math.abs(x.data[i] - y.data[i]);
    total += d; if (d > worst) worst = d; if (d > 12) over++;
  }
  return { mean: +(total / x.data.length).toFixed(3), worst, over12: `${((over / x.data.length) * 100).toFixed(3)}%` };
};
const sheet = async (shots, columns, width, file) => {
  const small = await Promise.all(shots.map((s) => sharp(s).resize(width).png().toBuffer()));
  const { height } = await sharp(small[0]).metadata();
  await sharp({ create: { width: (width + 4) * columns, height: (height + 4) * Math.ceil(small.length / columns), channels: 3, background: '#fff' } })
    .composite(small.map((input, i) => ({ input, left: (i % columns) * (width + 4), top: Math.floor(i / columns) * (height + 4) }))).png().toFile(file);
};

await Promise.all(list.split(',').map(Number).map(async (width) => {
  const phone = width < 560;
  const context = await browser.newContext({ viewport: { width, height: phone ? 844 : Math.max(900, Math.round(width * 0.56)) }, deviceScaleFactor: phone ? 2 : 1 });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(width, String(e)));
  // The clock is stepped by hand, so every frame can be photographed.
  await page.addInitScript(() => { HTMLMediaElement.prototype.play = async function () { this.currentTime = 0.001; }; });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('.scene video')?.style.opacity === '1', null, { timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
  const box = await page.locator('.scene video').boundingBox();
  const pad = phone ? 40 : 60;
  const y = phone ? 68 : box.y;
  const clip = { x: Math.max(0, box.x - pad), y, width: Math.min(box.width + pad * 2, width - Math.max(0, box.x - pad)), height: box.y + box.height - y + 20 };
  const duration = await page.evaluate(() => document.querySelector('.scene video').duration);
  const at = async (time) => {
    await page.evaluate((t) => new Promise((done) => {
      const v = document.querySelector('.scene video');
      v.requestVideoFrameCallback(() => requestAnimationFrame(() => requestAnimationFrame(done)));
      v.currentTime = t; setTimeout(done, 400);
    }), time);
    return page.screenshot({ clip });
  };
  const times = Array.from({ length: Math.ceil(duration * 10) }, (_, i) => Math.min(i / 10 + 0.001, duration - 0.01));
  const shots = [];
  for (const t of times) shots.push(await at(t));
  await sheet(shots, 10, phone ? 190 : 196, `${out}/sheet-${width}.png`);
  const last = [];
  for (let i = 5; i >= 0; i--) last.push(await at(duration - 0.012 - i / 10));
  await page.evaluate(() => document.querySelector('.scene video').remove());
  await page.waitForTimeout(100);
  const rest = await page.screenshot({ clip });
  await sheet([...last, rest], 7, phone ? 280 : Math.min(280, Math.round(clip.width)), `${out}/last-${width}.png`);
  console.log(width, 'duration', duration.toFixed(2), 'last frame against resting photo', await compare(last.at(-1), rest));
  // A map of the difference, ten times brighter than it is.
  const [a, b] = await Promise.all([last.at(-1), rest].map((png) => sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  await sharp(Buffer.from(a.data.map((v, i) => Math.min(255, Math.abs(v - b.data[i]) * 10))), { raw: a.info }).png().toFile(`${out}/diff-${width}.png`);
  await page.screenshot({ path: `${out}/rest-${width}.png` });
  await context.close();
}));
await browser.close();
