/** Preview of the shake animation as an animated WebP: node scripts/demo.mjs <folder> <width> */
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const [out, w] = process.argv.slice(2);
const width = Number(w);
const height = width < 700 ? 844 : 760;
const step = 80;
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width, height } });
// The clock is stepped by hand so every frame is captured.
await page.addInitScript(() => {
  const queue = [];
  window.requestAnimationFrame = (f) => queue.push(f);
  window.__step = (t) => queue.splice(0).forEach((f) => f(1000 + t));
});
await page.goto('http://localhost:4361/princess-restaurant-concept/', { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
const frames = [];
for (let t = 0; t <= 3600; t += step) {
  await page.evaluate((v) => window.__step(v), t);
  frames.push(await sharp(await page.screenshot()).resize(width < 700 ? 390 : 1100).png().toBuffer());
}
await browser.close();
const delay = frames.map((_, i) => (i === frames.length - 1 ? 2500 : step));
await sharp(frames, { join: { animated: true } }).webp({ quality: 76, delay, loop: 0, effort: 3 }).toFile(`${out}/shake-${width}.webp`);
await sharp(frames[Math.round(1900 / step)]).toFile(`${out}/.check-${width}.png`);
console.log(width, frames.length, 'frames');
