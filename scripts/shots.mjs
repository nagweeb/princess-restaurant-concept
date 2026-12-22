/** Screenshots for review: node scripts/shots.mjs <folder> [widths] [page] */
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
const [out, list = '1440,390', path = ''] = process.argv.slice(2);
const url = `http://localhost:4361/princess-restaurant-concept/${path && path + '/'}`;
const name = path || 'home';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
await Promise.all(list.split(',').map(Number).map(async (width) => {
  const height = width < 700 ? 844 : width < 1100 ? 1024 : 900;
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && console.log(width, m.text()));
  page.on('pageerror', (e) => console.log(width, String(e)));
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
  await context.close();
}));
await browser.close();
