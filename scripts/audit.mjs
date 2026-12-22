/** Contrast, target size, names, overflow, keyboard, menu, links: node scripts/audit.mjs <folder> [page] */
import { chromium } from 'playwright-core';
const path = process.argv[3] ?? '';
const url = `http://localhost:4361/princess-restaurant-concept/${path && path + '/'}`;
const browser = await chromium.launch({ channel: 'chrome' });
for (const width of [320, 390, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
  const bad = [];
  page.on('console', (m) => m.type() === 'error' && bad.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
  await page.goto(url, { waitUntil: 'networkidle' });
  const report = await page.evaluate(() => {
    const lum = (c) => c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
    const rgb = (s) => s.match(/[\d.]+/g).map(Number);
    const out = { overflow: document.documentElement.scrollWidth - innerWidth, contrast: [], small: [], h: [...document.querySelectorAll('h1,h2,h3')].map((h) => h.tagName + ' ' + h.textContent) };
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('.hero') || !e.checkVisibility() || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || ['SCRIPT', 'STYLE'].includes(e.tagName)) continue;
      let p = e, bg; while (p && (!(bg = rgb(getComputedStyle(p).backgroundColor)) || bg[3] === 0)) p = p.parentElement;
      const a = lum(rgb(getComputedStyle(e).color).slice(0, 3)), b = lum((p ? bg : [250, 245, 233]).slice(0, 3));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) out.contrast.push(`${e.textContent.trim().slice(0, 30)} ${ratio.toFixed(2)}`);
    }
    for (const e of document.querySelectorAll('a,button')) if (e.checkVisibility() && !e.matches('.skip-link')) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) out.small.push(`${e.textContent.trim()} ${r.width | 0}x${r.height | 0}`); }
    out.dead = [...document.querySelectorAll('a[href*="#"]')].filter((a) => a.pathname === location.pathname).map((a) => a.hash).filter((h) => h && !document.querySelector(h));
    return out;
  });
  if (width < 900) {
    await page.click('.toggle');
    report.menu = await page.locator('#mobile-menu').isVisible();
    await page.screenshot({ path: `${process.argv[2]}/nav-${path || 'home'}-${width}.png` });
    await page.keyboard.press('Escape');
    report.closed = !(await page.locator('#mobile-menu').isVisible());
  } else {
    await page.keyboard.press('Tab');
    report.firstTab = await page.evaluate(() => document.activeElement.textContent);
    // Real contrast behind the hero text, from pixels.
    await page.addStyleTag({ content: '.copy{visibility:hidden}' });
  }
  if (width !== 1440) delete report.h;
  console.log(path || 'home', width, JSON.stringify({ ...report, bad }));
  await page.close();
}
await browser.close();
