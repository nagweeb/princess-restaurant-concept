/**
 * The milkshake being made, about three seconds, once.
 *
 * Every layer is cut from photographs of the same glass in the same light, so the
 * drawing ends exactly on the finished picture underneath and then removes itself.
 * Coordinates are the ones used by scripts/build-hero.mjs.
 */
const WIDTH = 320;
const HEIGHT = 880;
const RIM = 357;
const BASE = 738;

const LAYERS = ['glass', 'milk', 'body', 'cream', 'straw'] as const;
type Layer = (typeof LAYERS)[number];

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const between = (time: number, from: number, to: number) => clamp((time - from) / (to - from));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

/** Half the inside width of the glass, from the neck up to the rim. */
const profile = [28, 47, 60, 70, 79, 86, 91, 94, 96];
const halfWidth = (share: number) => {
  const at = share * (profile.length - 1);
  const low = Math.floor(at);
  return profile[low] + ((profile[low + 1] ?? profile[low]) - profile[low]) * (at - low);
};

/** Surface height for each share of the volume: a steady pour climbs quickly in the narrow foot, then slows. */
const surface = (() => {
  const steps = 100;
  const volume = [0];
  for (let i = 1; i <= steps; i++) volume.push(volume[i - 1] + halfWidth(i / steps) ** 2);
  return (share: number) => {
    const target = share * volume[steps];
    const index = volume.findIndex((value) => value >= target);
    if (index <= 0) return BASE;
    const part = (target - volume[index - 1]) / (volume[index] - volume[index - 1]);
    return BASE - ((index - 1 + part) / steps) * (BASE - RIM);
  };
})();

const makeCanvas = () => {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  return canvas.getContext('2d')!;
};

export async function playShake(scene: HTMLElement) {
  const cover = scene.querySelector<HTMLImageElement>('.cover')!;
  const canvas = scene.querySelector('canvas')!;
  const photo = scene.querySelector<HTMLImageElement>('.photo')!;
  const context = canvas.getContext('2d')!;

  const images = {} as Record<Layer, HTMLImageElement>;
  await Promise.all([
    cover.decode(),
    photo.decode(),
    ...LAYERS.map((name) => {
      const image = new Image();
      image.src = canvas.dataset[name]!;
      images[name] = image;
      return image.decode();
    }),
  ]);

  // On phones the scene continues above the photo, so the canvas does too.
  const headroom = Math.round((canvas.clientHeight / canvas.clientWidth) * WIDTH) - HEIGHT;
  canvas.width = WIDTH;
  canvas.height = HEIGHT + headroom;

  const milk = makeCanvas();
  const piping = makeCanvas();
  const creamed = makeCanvas();
  let piped = 0;

  const drawMilk = (time: number) => {
    const share = easeInOut(between(time, 440, 1740)) * 0.55 + between(time, 440, 1740) * 0.45;
    if (share <= 0) return;
    const level = surface(share);
    const ripple = 2.4 * (1 - share) + 0.8 * (1 - between(time, 1740, 1960));
    milk.globalCompositeOperation = 'source-over';
    milk.clearRect(0, 0, WIDTH, HEIGHT);
    milk.save();
    milk.beginPath();
    milk.moveTo(0, HEIGHT);
    for (let x = 0; x <= WIDTH; x += 4) {
      milk.lineTo(x, level + Math.sin(x * 0.075 - time * 0.013) * ripple);
    }
    milk.lineTo(WIDTH, HEIGHT);
    milk.clip();
    milk.drawImage(images.milk, 0, 0);
    milk.restore();
    // A pale line of froth rides on the surface and settles once the glass is full.
    const froth = milk.createLinearGradient(0, level - 5, 0, level + 22);
    const strength = 0.75 * (1 - between(time, 1740, 2000));
    froth.addColorStop(0, `rgb(255 247 234 / ${strength})`);
    froth.addColorStop(0.35, `rgb(250 234 212 / ${strength * 0.7})`);
    froth.addColorStop(1, 'rgb(250 234 212 / 0)');
    milk.globalCompositeOperation = 'source-atop';
    milk.fillStyle = froth;
    milk.fillRect(0, level - 8, WIDTH, 32);
    context.drawImage(milk.canvas, 0, 0);
  };

  /** Piped on in a rising spiral: a soft brush uncovers the photographed cream. */
  const drawCream = (time: number) => {
    const progress = easeInOut(between(time, 1900, 2680));
    if (progress <= 0) return;
    const stamps = 90;
    for (; piped <= progress * stamps; piped++) {
      const t = piped / stamps;
      const x = 116 + t * 5 + Math.sin(t * Math.PI * 6.4 - 1.4) * (82 * (1 - t) ** 0.8);
      const y = 350 - t * 92;
      const radius = 30 - t * 6;
      const brush = piping.createRadialGradient(x, y, radius * 0.6, x, y, radius);
      brush.addColorStop(0, '#000');
      brush.addColorStop(1, 'transparent');
      piping.fillStyle = brush;
      piping.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    creamed.globalCompositeOperation = 'source-over';
    creamed.clearRect(0, 0, WIDTH, HEIGHT);
    creamed.drawImage(piping.canvas, 0, 0);
    creamed.globalCompositeOperation = 'source-in';
    creamed.drawImage(images.cream, 0, 0);
    context.drawImage(creamed.canvas, 0, 0);
    context.globalAlpha = between(time, 2540, 2720);
    context.drawImage(images.cream, 0, 0);
    context.globalAlpha = 1;
  };

  /** Slides in along its own angle; the part under the surface is hidden. */
  const drawStraw = (time: number) => {
    const progress = between(time, 2660, 3160);
    if (progress <= 0) return;
    const away = (1 - easeOut(progress)) * 190;
    context.save();
    context.beginPath();
    context.rect(0, -headroom, WIDTH, 355 + headroom);
    context.clip();
    context.globalAlpha = clamp(progress * 5);
    for (const along of [away - 190, away]) {
      if (along < 0 && away < 1) continue;
      context.drawImage(images.straw, along * 0.347, along * -0.938);
    }
    context.restore();
  };

  const draw = (time: number) => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.translate(0, headroom);
    context.drawImage(cover, 0, 0, WIDTH, HEIGHT);
    const placed = easeOut(between(time, 0, 460));
    context.globalAlpha = clamp(placed * 1.4);
    context.drawImage(images.glass, 0, (1 - placed) * -16);
    context.globalAlpha = 1;
    drawMilk(time);
    context.globalAlpha = between(time, 1800, 2200);
    context.drawImage(images.body, 0, 0);
    context.globalAlpha = 1;
    drawStraw(time);
    drawCream(time);
    canvas.style.opacity = String(1 - between(time, 3180, 3400));
  };

  await new Promise<void>((resolve) => {
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      draw(now - start);
      if (cover.isConnected) cover.remove();
      if (now - start < 3400) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
  canvas.remove();
}
