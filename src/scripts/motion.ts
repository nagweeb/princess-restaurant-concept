/**
 * Lets each part of a page arrive once, as it is scrolled to. The movement itself is in motion.css.
 *
 * data-reveal="rise | text | date | row | photo | uncover"   one thing that arrives
 * data-group                                                 things side by side that arrive together on wide screens
 */
const STEP = 60;
const MOST = 3;
const root = document.documentElement;

if (root.classList.contains('motion')) {
  // Coming back to a page finds it as it was left.
  const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  let returning = entry?.type === 'back_forward';

  const show = (item: HTMLElement, order: number, still = false) => {
    if (item.hasAttribute('data-in')) return;
    const arrive = () => {
      item.style.setProperty('--d', `${Math.min(order, MOST) * STEP}ms`);
      item.setAttribute('data-in', still ? '' : item.dataset.reveal!);
    };
    const image = item.querySelector<HTMLImageElement>(':scope > img');
    if (still || !image || image.complete) return arrive();
    // An empty frame is nothing to look at, so a photo gets a moment to load first.
    const wait = setTimeout(arrive, 600);
    image.addEventListener('load', () => (clearTimeout(wait), arrive()), { once: true });
  };

  // What has already gone under the sticky header is not worth waiting for.
  const header = document.querySelector('header')?.offsetHeight ?? 0;

  const inside = (group: Element) => [...group.querySelectorAll<HTMLElement>('[data-reveal]')];

  /** Everything above the line counts as seen, so a jump down the page leaves nothing hidden behind it. */
  const watch = (line: string, members: (target: Element) => HTMLElement[]) =>
    new IntersectionObserver(
      (entries, observer) => {
        const seen = entries.filter((item) => item.isIntersecting);
        let order = 0;
        for (const { target, boundingClientRect } of seen) {
          observer.unobserve(target);
          const still = returning || boundingClientRect.bottom < header;
          for (const item of members(target)) {
            // In a group the photo sits beside the words, so it sets off with the heading, not after the last paragraph.
            const beside = target !== item && item.matches('picture');
            show(item, still ? 0 : beside ? Math.min(order, 1) : order, still);
            if (!still) order++;
          }
        }
      },
      { rootMargin: `1000000px 0px ${line} 0px` },
    );

  const single = watch('-6%', (item) => [item as HTMLElement]);
  const together = watch('-12%', inside);
  const grouped = new Set<Element>();
  if (matchMedia('(min-width: 900px)').matches)
    for (const group of document.querySelectorAll('[data-group]')) {
      inside(group).forEach((item) => grouped.add(item));
      together.observe(group);
    }
  for (const item of document.querySelectorAll('[data-reveal]')) if (!grouped.has(item)) single.observe(item);

  // In a quick scroll, what is about to come up sets off before it is on screen, so nobody lands on an empty page.
  const near = new Set<HTMLElement>();
  let fast = false;
  let last = { y: scrollY, at: performance.now() };
  const hurry = () => {
    if (!fast) return;
    near.forEach((item) => show(item, 0));
    near.clear();
  };
  const ahead = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) near[isIntersecting ? 'add' : 'delete'](target as HTMLElement);
      hurry();
    },
    { rootMargin: '0px 0px 60% 0px' },
  );
  document.querySelectorAll('[data-reveal]').forEach((item) => ahead.observe(item));
  addEventListener(
    'scroll',
    () => {
      const now = { y: scrollY, at: performance.now() };
      fast = (now.y - last.y) / Math.max(now.at - last.at, 1) > 1.2;
      last = now;
      hurry();
    },
    { passive: true },
  );

  // Nothing may take keyboard focus while it is still hidden.
  document.addEventListener('focusin', ({ target }) => {
    const item = (target as Element).closest<HTMLElement>('[data-reveal]');
    if (item) show(item, 0, true);
  });
  root.setAttribute('data-motion-ready', '');
  setTimeout(() => (returning = false), 600);
}
