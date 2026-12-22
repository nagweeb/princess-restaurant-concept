/** Clicks through the menu page and the site links: node scripts/test-menu.mjs */
import { chromium } from 'playwright-core';
const base = 'http://localhost:4361/princess-restaurant-concept/';
const browser = await chromium.launch({ channel: 'chrome' });
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', name, extra); };
for (const width of [390, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
  await page.goto(`${base}menu/`, { waitUntil: 'networkidle' });
  const ids = await page.$$eval('.categories a', (links) => links.map((a) => a.hash.slice(1)));
  for (const id of ids) {
    await page.click(`.categories a[href="#${id}"]`);
    await page.waitForTimeout(150);
    const seen = await page.evaluate((id) => {
      const bar = document.querySelector('.categories').getBoundingClientRect();
      const cover = innerWidth < 1000 ? bar.bottom : document.querySelector('.site-header').getBoundingClientRect().bottom;
      const link = document.querySelector('.categories [aria-current]');
      const box = link?.getBoundingClientRect();
      return { gap: Math.round(document.querySelector(`#${id}-title`).getBoundingClientRect().top - cover), current: link?.hash, inView: box && box.left >= 0 && box.right <= innerWidth };
    }, id);
    const last = id === ids.at(-1);
    check(`${width} ${id}`, seen.gap >= 0 && (last || seen.gap < 90) && seen.current === `#${id}` && seen.inView, JSON.stringify(seen));
  }
  await page.click('.to-top');
  await page.waitForTimeout(300);
  const top = await page.evaluate(() => [scrollY, document.querySelector('.categories ul').scrollLeft, getComputedStyle(document.querySelector('.to-top')).visibility]);
  check(`${width} back to top`, top[0] < 90 && top[1] === 0 && top[2] === 'hidden', JSON.stringify(top));
  await page.goto(base, { waitUntil: 'networkidle' });
  for (const [i, id] of ['eggs', 'burgers', 'dinners', 'shakes'].entries()) {
    await page.locator('#menu .dishes li').nth(i).click({ position: { x: 60, y: 60 } });
    await page.waitForURL(`**/menu/#${id}`, { timeout: 4000 }).then(() => check(`${width} homepage photo to ${id}`, true), () => check(`${width} homepage photo to ${id}`, false, page.url()));
    await page.goBack();
  }
  await page.close();
}
const page = await browser.newPage();
const seen = new Set(), queue = [base];
while (queue.length) {
  const url = queue.pop();
  if (seen.has(url)) continue;
  seen.add(url);
  const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
  check(url.replace(base, '/'), response.status() === 200);
  for (const link of await page.$$eval('a[href]', (a) => a.map((x) => x.href.split('#')[0]))) if (link.startsWith(base)) queue.push(link);
}
await browser.close();
process.exit(failed ? 1 : 0);
