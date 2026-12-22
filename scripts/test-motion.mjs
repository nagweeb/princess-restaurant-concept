/**
 * Checks the scroll and hover system on every page: node scripts/test-motion.mjs [url to compare the layout with]
 */
import { chromium } from 'playwright-core';
const base = 'http://localhost:4361/princess-restaurant-concept/';
const other = process.argv[2];
const pages = ['', 'menu/', 'our-story/', 'catering/', 'visit/'];
const browser = await chromium.launch({ channel: 'chrome' });
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', name, extra); };
const hidden = () => [...document.querySelectorAll('main *')].filter((e) => !e.closest('.scene') && e.checkVisibility() && +getComputedStyle(e).opacity < 1 && !e.matches('.to-top')).map((e) => e.tagName + '.' + e.className).slice(0, 5);
// A link with an arrow is wider than the same link was without one.
const boxes = () => [...document.querySelectorAll('main h1,main h2,main h3,main p,main img,main li,main a,footer')].filter((e) => !e.closest('.scene')).map((e) => { let x = 0, y = 0, n = e; while (n) { x += n.offsetLeft ?? 0; y += n.offsetTop ?? 0; n = n.offsetParent; } return [e.tagName, x, y, e.matches('.text-link') ? 'arrow' : e.offsetWidth, e.offsetHeight].join(' '); });
const down = async (page, step = 240) => {
  await page.evaluate(async (step) => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 35)); }
  }, step);
  await page.waitForTimeout(1500);
};

await Promise.all(pages.map(async (path) => {
  const name = path || 'home';
  for (const width of [1440, 768, 390]) {
    const touch = width < 1000;
    const context = await browser.newContext({ viewport: { width, height: touch ? 844 : 900 }, hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    const bad = [];
    page.on('pageerror', (e) => bad.push(String(e)));
    await page.addInitScript(() => { window.shift = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.shift += e.value; })).observe({ type: 'layout-shift', buffered: true }); });
    await page.goto(base + path, { waitUntil: 'load' });
    let wide = 0;
    await page.exposeFunction('noteWide', (v) => { wide = Math.max(wide, v); });
    await page.evaluate(() => { const w = () => { const v = document.documentElement.scrollWidth - innerWidth; if (v > 0) window.noteWide(v); requestAnimationFrame(w); }; w(); });
    await down(page);
    check(`${name} ${width} everything shown`, !(await page.evaluate(hidden)).length, (await page.evaluate(hidden)).join());
    check(`${name} ${width} layout shift`, (await page.evaluate(() => window.shift)) < 0.01, String(await page.evaluate(() => +window.shift.toFixed(4))));
    check(`${name} ${width} no sideways scroll, no errors`, !wide && !bad.length, `${wide} ${bad}`);
    if (other) {
      const mine = await page.evaluate(boxes);
      const old = await context.newPage();
      await old.goto(other + path, { waitUntil: 'load' }); await down(old, 700);
      const theirs = await old.evaluate(boxes);
      const diff = mine.map((v, i) => [v, theirs[i]]).filter(([a, b]) => a !== b);
      check(`${name} ${width} same layout as the live site`, mine.length === theirs.length && !diff.length, `${mine.length}/${theirs.length} ${diff.slice(0, 3).map((d) => d.join(' < ')).join(' | ')}`);
    }
    await context.close();
  }
  for (const [label, options] of [['no JavaScript', { javaScriptEnabled: false }], ['reduced motion', { reducedMotion: 'reduce' }]]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    await page.goto(base + path, { waitUntil: 'load' });
    if (options.reducedMotion) {
      check(`${name} ${label}`, !(await page.evaluate(hidden)).length && !(await page.evaluate(() => document.getAnimations().filter((a) => !(a instanceof CSSTransition)).length)));
    } else check(`${name} ${label}`, await page.locator('html:not(.motion)').count() === 1);
    await context.close();
  }
}));

// Hovers, on a desktop and on a touchscreen.
for (const touch of [false, true]) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  await page.goto(base, { waitUntil: 'load' });
  const read = async (hover, target) => {
    await page.locator(hover).first().scrollIntoViewIfNeeded(); await page.waitForTimeout(1300);
    if (touch) await page.locator(hover).first().dispatchEvent('mouseover'); else await page.locator(hover).first().hover();
    await page.waitForTimeout(800);
    const v = await page.locator(target).first().evaluate((e) => getComputedStyle(e).transform);
    await page.mouse.move(2, 400); await page.waitForTimeout(800);
    return [v, await page.locator(target).first().evaluate((e) => getComputedStyle(e).transform)];
  };
  const want = { button: ['.hero .button', '.hero .button', 'matrix(1.025, 0, 0, 1.025, 0, -2)'], photo: ['.dishes li', '.dishes li img', 'matrix(1.05, 0, 0, 1.05, 0, 0)'], card: ['.dishes li', '.dishes li h3', 'matrix(1, 0, 0, 1, 0, -5)'], arrow: ['.more', '.more svg', 'matrix(1, 0, 0, 1, 5, 0)'] };
  for (const [k, [h, t, m]] of Object.entries(want)) { const got = await read(h, t); check(`${touch ? 'touch' : 'mouse'} ${k}`, got[0] === (touch ? 'none' : m) && got[1] === 'none', got.join(' then ')); }
  await context.close();
}
// Jumps: a link to a dish section, the End key, and back again.
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(base + 'menu/#shakes', { waitUntil: 'load' }); await page.waitForTimeout(1800);
check('link to a section shows it', (await page.locator('#shakes-title').evaluate((e) => +getComputedStyle(e).opacity)) === 1);
check('and nothing above it stays hidden', !(await page.evaluate(() => [...document.querySelectorAll('[data-reveal]:not([data-in])')].filter((e) => e.getBoundingClientRect().bottom < 0).length)));
await page.goto(base, { waitUntil: 'load' }); await page.keyboard.press('End'); await page.waitForTimeout(2600);
check('End key leaves nothing hidden', !(await page.evaluate(hidden)).length);
await browser.close();
process.exit(failed ? 1 : 0);
