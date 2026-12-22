/**
 * How empty the page looks during a quick scroll: node scripts/test-fast-scroll.mjs [url]
 * Reports the largest share of the content on screen that is still less than half visible, and for how long it is over a quarter.
 */
import { chromium } from 'playwright-core';
const sites = [process.argv[2] ?? 'http://localhost:4361/princess-restaurant-concept/'];
const browser = await chromium.launch({ channel: 'chrome' });
for (const site of sites)
  for (const [width, height] of [[1440, 900], [390, 844]])
    for (const path of ['', 'our-story/', 'menu/', 'catering/'])
      for (const speed of [0.7, 2, 4]) {
        const page = await browser.newPage({ viewport: { width, height } });
        await page.goto(site + path, { waitUntil: 'load' });
        await page.waitForTimeout(700);
        const result = await page.evaluate(
          (speed) =>
            new Promise((done) => {
              const items = [...document.querySelectorAll('[data-reveal]')];
              const start = performance.now();
              let [worst, over, before] = [0, 0, start];
              const step = (now) => {
                scrollTo({ top: (now - start) * speed, behavior: 'instant' });
                let [all, faint] = [0, 0];
                for (const item of items) {
                  const box = item.getBoundingClientRect();
                  const seen = Math.min(box.bottom, innerHeight) - Math.max(box.top, 80);
                  if (seen <= 0) continue;
                  const area = seen * box.width;
                  all += area;
                  const photo = item.matches('picture') ? item.querySelector('img') : item;
                  const style = getComputedStyle(photo);
                  const covered = style.clipPath.match(/inset\(0px ([\d.]+)%/)?.[1] ?? 0;
                  if (style.opacity < 0.5 || covered > 50) faint += area;
                }
                const share = all ? faint / all : 0;
                worst = Math.max(worst, share);
                if (share > 0.25) over += now - before;
                before = now;
                if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) done({ worst: Math.round(worst * 100), over: Math.round(over) });
                else requestAnimationFrame(step);
              };
              requestAnimationFrame(step);
            }),
          speed,
        );
        console.log(site.includes('localhost') ? 'here ' : 'other', width, (path || 'home').padEnd(10), `${speed * 1000} px/s`.padEnd(10), `worst ${result.worst}%`.padEnd(12), `over a quarter for ${result.over} ms`);
        await page.close();
      }
await browser.close();
