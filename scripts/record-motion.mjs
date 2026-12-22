/**
 * Films the pages being scrolled and hovered in real time: node scripts/record-motion.mjs <desktop|mobile> <folder>
 * Writes numbered frames and list.txt, which ffmpeg joins:  ffmpeg -f concat -i list.txt -r 60 demo.mp4
 */
import { chromium } from 'playwright-core';
import { mkdir, rm, writeFile } from 'node:fs/promises';

const [mode, out] = process.argv.slice(2);
const mobile = mode === 'mobile';
const base = 'http://localhost:4361/princess-restaurant-concept/';
const size = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 };
await rm(`${out}/frames-${mode}`, { recursive: true, force: true });
await mkdir(`${out}/frames-${mode}`, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: size, isMobile: mobile, hasTouch: mobile });
// A drawn cursor, since a recording of the page does not include the real one.
if (!mobile)
  await context.addInitScript(() => {
    const at = JSON.parse(sessionStorage.getItem('cursor') ?? '[900,420]');
    document.addEventListener('DOMContentLoaded', () => {
      const dot = document.createElement('div');
      dot.innerHTML = '<svg width="24" height="28" viewBox="0 0 24 28"><path d="M3 2v20l5.4-4.8 3.4 7.6 3.6-1.6-3.4-7.4H19z" fill="#111" stroke="#fff" stroke-width="1.6"/></svg>';
      dot.style.cssText = `position:fixed;left:-3px;top:-2px;z-index:99999;pointer-events:none;transform:translate(${at[0]}px,${at[1]}px)`;
      document.documentElement.append(dot);
      addEventListener('mousemove', (e) => {
        dot.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
        sessionStorage.setItem('cursor', JSON.stringify([e.clientX, e.clientY]));
      });
    });
  });
const page = await context.newPage();
const film = await context.newCDPSession(page);
const frames = [];
const saving = [];
film.on('Page.screencastFrame', ({ data, sessionId, metadata }) => {
  film.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  const name = `${String(frames.length).padStart(5, '0')}.jpg`;
  frames.push({ name, at: metadata.timestamp });
  saving.push(writeFile(`${out}/frames-${mode}/${name}`, Buffer.from(data, 'base64')));
});

let [x, y] = [900, 420];
const pause = (ms) => page.waitForTimeout(ms);
/** Glides the cursor the way a hand does: quick in the middle, slow at both ends. */
const glide = async (toX, toY, ms = 550) => {
  const [fromX, fromY, start] = [x, y, Date.now()];
  for (let t = 0; t < 1; ) {
    t = Math.min(1, (Date.now() - start) / ms);
    const e = t * t * (3 - 2 * t);
    await page.mouse.move((x = fromX + (toX - fromX) * e), (y = fromY + (toY - fromY) * e));
    await pause(8);
  }
};
const hover = async (selector, hold = 800, nth = 0) => {
  const box = await page.locator(selector).nth(nth).boundingBox();
  if (!box) throw new Error(`nothing to hover: ${selector}`);
  await glide(box.x + box.width * 0.5, Math.min(box.y + box.height * 0.5, size.height - 40));
  await pause(hold);
};
/** Scrolls at a steady reading pace, easing in and out. */
const scroll = (to, speed = mobile ? 620 : 720) =>
  page.evaluate(
    ([to, speed]) =>
      new Promise((done) => {
        const target = typeof to === 'string' ? document.querySelector(to).getBoundingClientRect().top + scrollY - 110 : to;
        const from = scrollY;
        const end = Math.max(0, Math.min(target, document.documentElement.scrollHeight - innerHeight));
        const ms = Math.max(500, (Math.abs(end - from) / speed) * 1000);
        const start = performance.now();
        const step = (now) => {
          const t = Math.min(1, Math.max(0, (now - start) / ms));
          const ease = t < 0.12 ? (t * t) / 0.2112 : t > 0.88 ? 1 - (1 - t) ** 2 / 0.2112 : (t - 0.06) / 0.88;
          scrollTo({ top: from + (end - from) * ease, behavior: 'instant' });
          t < 1 ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      }),
    [to, speed],
  );
const open = (path) => page.goto(base + path, { waitUntil: 'load' });

// Load everything once first, so the film shows the site and not the network.
for (const path of ['menu/', 'our-story/', 'catering/', 'visit/', '']) await open(path);
await page.goto('about:blank');
await film.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: size.width * 2, maxHeight: size.height * 2, everyNthFrame: 1 });

await open('');
if (mobile) {
  await pause(4600);
  await scroll('#menu');
  await pause(500);
  await scroll('#story');
  await pause(700);
  await scroll('.family');
  await pause(700);
  await scroll(99999);
  await pause(700);
  await scroll(0, 6000);
  await page.locator('header button, header summary').first().tap();
  await pause(1100);
  for (const [path, stops] of [['menu/', [900, 1900]], ['our-story/', [700, 1500, 2700, 3900]], ['catering/', [500, 99999]], ['visit/', [500, 99999]]]) {
    await open(path);
    await pause(1000);
    for (const stop of stops) {
      await scroll(stop);
      await pause(450);
    }
  }
} else {
  await pause(4300);
  await hover('.hero .button', 550);
  await hover('.hero .button', 550, 1);
  for (const n of [0, 1, 2]) await hover('header nav a', 380, n);
  await scroll('#menu');
  await pause(700);
  await hover('#menu li img', 900);
  await hover('#menu li img', 900, 1);
  await glide(x, 130, 350);
  await scroll('#menu li:nth-child(3)');
  await hover('#menu li img', 800, 2);
  await hover('#menu li img', 800, 3);
  await scroll(await page.evaluate(() => scrollY + 200));
  await hover('.full', 900);
  await scroll('#story');
  await pause(1000);
  await scroll('.family');
  await pause(900);
  await hover('.more', 750);
  await scroll(99999);
  await pause(900);
  await hover('footer nav a', 350, 1);
  await hover('footer nav a', 350, 2);

  await open('menu/');
  await pause(1000);
  await scroll(1500);
  await pause(400);
  await hover('a[href="#dinners"]', 250);
  await page.mouse.click(x, y);
  await pause(1700);

  await open('our-story/');
  await pause(900);
  for (const stop of [620, 1350, 2150, 3000, 3900]) {
    await scroll(stop);
    await pause(550);
  }

  await open('catering/');
  await pause(1000);
  await hover('main .button', 600);
  await scroll(99999);
  await pause(1000);

  await open('visit/');
  await pause(1000);
  await hover('main .button', 600);
  await scroll(99999);
  await pause(1300);
}
await film.send('Page.stopScreencast');
await Promise.all(saving);
await browser.close();

const lines = frames.map(({ name, at }, i) => `file 'frames-${mode}/${name}'\nduration ${(frames[i + 1] ? frames[i + 1].at - at : 0.5).toFixed(4)}`);
await writeFile(`${out}/${mode}.txt`, `${lines.join('\n')}\nfile 'frames-${mode}/${frames.at(-1).name}'\n`);
const gaps = frames.slice(1).map((f, i) => (f.at - frames[i].at) * 1000).sort((a, b) => a - b);
console.log(mode, frames.length, 'frames', (frames.at(-1).at - frames[0].at).toFixed(1), 's, median gap', gaps[gaps.length >> 1].toFixed(1), 'ms');
