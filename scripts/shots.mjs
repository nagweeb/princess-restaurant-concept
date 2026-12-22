/** Screenshots for review: node scripts/shots.mjs <folder> pages|shake [widths] [page] */
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
const [out, mode, list = '1440,390', path = ''] = process.argv.slice(2);
const url = `http://localhost:4361/princess-restaurant-concept/${path && path + '/'}`;
const name = path || 'home';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
await Promise.all(list.split(',').map(Number).map(async (width) => {
  const height = width < 700 ? 844 : width < 1100 ? 1024 : 900;
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: mode === 'pages' ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && console.log(width, m.text()));
  page.on('pageerror', (e) => console.log(width, String(e)));
  if (mode === 'pages') {
    await page.goto(url, { waitUntil: 'networkidle' });
    for (let y = 0; y < 20000; y += 700) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(25); }
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(300);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(name, width, 'overflow', over);
    await page.screenshot({ path: `${out}/${name}-${width}-top.png` });
    if (path === 'visit') {
      // The embedded map only paints fully when the window is already as tall as the page.
      await page.setViewportSize({ width, height: await page.evaluate(() => document.documentElement.scrollHeight) });
      await page.waitForTimeout(2500);
    }
    await page.screenshot({ path: `${out}/${name}-${width}.png`, fullPage: path !== 'visit' });
  } else {
    // Real time is too coarse for screenshots, so the clock is stepped by hand.
    await page.addInitScript(() => {
      const queue = []; let now = 0;
      window.requestAnimationFrame = (f) => queue.push(f);
      window.__step = (t) => { now = 1000 + t; const q = queue.splice(0); q.forEach((f) => f(now)); return q.length; };
    });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    const times = [0, 250, 560, 800, 1100, 1450, 1720, 1950, 2200, 2450, 2700, 2850, 3000, 3200, 3500];
    const shots = [];
    const box = await page.locator('.cover').boundingBox();
    const clip = width < 700 ? { x: 0, y: 68, width, height: 776 } : { x: box.x - 60, y: box.y, width: box.width + 120, height: box.height + 20 };
    for (const t of times) {
      for (let s = 0; s < 6 && t; s++) await page.evaluate((v) => window.__step(v), t - 100 + s * 20);
      if (!t) await page.evaluate(() => window.__step(0));
      shots.push(await sharp(await page.screenshot({ clip })).resize(300).png().toBuffer());
    }
    const h = (await sharp(shots[0]).metadata()).height;
    await sharp({ create: { width: 304 * 5, height: (h + 4) * 3, channels: 3, background: '#fff' } })
      .composite(shots.map((input, i) => ({ input, left: (i % 5) * 304, top: Math.floor(i / 5) * (h + 4) }))).png().toFile(`${out}/shake-${width}.png`);
  }
  await context.close();
}));
await browser.close();
