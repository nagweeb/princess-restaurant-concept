/** Preview of the hero animation as an animated WebP: node scripts/demo.mjs <folder> <width> */
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const [out, w] = process.argv.slice(2);
const width = Number(w);
const step = 2 / 34;
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width, height: width < 560 ? 844 : 760 } });
// The video is stepped by hand so every frame is captured.
await page.addInitScript(() => { HTMLMediaElement.prototype.play = async function () { this.currentTime = 0.001; }; });
await page.goto('http://localhost:4361/princess-restaurant-concept/', { waitUntil: 'load' });
await page.waitForFunction(() => document.querySelector('.scene video')?.style.opacity === '1');
await page.evaluate(() => document.fonts.ready);
const duration = await page.evaluate(() => document.querySelector('.scene video').duration);
const frames = [];
const take = async () => frames.push(await sharp(await page.screenshot()).resize(width < 560 ? 390 : 1100).png().toBuffer());
for (let t = 0.005; t < duration; t += step) {
  await page.evaluate((time) => new Promise((done) => {
    const video = document.querySelector('.scene video');
    video.requestVideoFrameCallback(() => requestAnimationFrame(() => requestAnimationFrame(done)));
    video.currentTime = time;
    setTimeout(done, 400);
  }), t);
  await take();
}
await page.evaluate(() => document.querySelector('.scene video').remove());
await take();
await browser.close();
const delay = frames.map((_, i) => (i === frames.length - 1 ? 2500 : Math.round(step * 1000)));
await sharp(frames, { join: { animated: true } }).webp({ quality: 80, delay, loop: 0, effort: 2 }).toFile(`${out}/shake-${width}.webp`);
console.log(width, frames.length, 'frames');
