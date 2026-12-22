/**
 * Plays the milkshake being made, once, over the resting photograph.
 *
 * The video is made from the same master image as the photograph and stops on its last frame,
 * which stays where it is. Nothing is faded or swapped when it ends. If it cannot start in time,
 * or the browser refuses to play it, the finished photograph is shown instead.
 */
const START_BY = 4000;
/** Where the video sits in each scene, in the scene's own pixels. scripts/build-hero.mjs uses the same numbers. */
const SIZE = { width: 328, height: 864 };
const WIDE = { scene: 2400, left: 1720, top: 0 };
const PHONE = { scene: 1240, left: 488, top: 1020 };

const once = (target: EventTarget, name: string) => new Promise<void>((resolve) => target.addEventListener(name, () => resolve(), { once: true }));
const failure = (video: HTMLVideoElement) => new Promise<never>((_, reject) => video.addEventListener('error', () => reject(video.error), { once: true }));

/**
 * A box is drawn on whole pixels, which would set the video up to half a pixel off the photo.
 * A transform is not rounded, so the video is placed from the photo's drawn edges with one.
 * The rotation is far too small to see. Without it Chrome rounds the transform as well.
 */
const fit = (video: HTMLVideoElement, photo: HTMLImageElement, place: typeof WIDE) => {
  const snap = (value: number) => Math.round(value * devicePixelRatio) / devicePixelRatio;
  const parent = photo.closest('.scene')!.getBoundingClientRect();
  const { left, right, top, bottom } = photo.getBoundingClientRect();
  const scaleX = (snap(right) - snap(left)) / place.scene;
  const scaleY = (snap(bottom) - snap(top)) / ((parent.height / parent.width) * place.scene);
  const x = snap(left) - parent.left + place.left * scaleX;
  const y = snap(top) - parent.top + place.top * scaleY;
  Object.assign(video.style, { top: '0', left: '0', width: `${SIZE.width}px`, height: `${SIZE.height}px`, transformOrigin: '0 0', transform: `translate(${x}px, ${y}px) scale(${scaleX}, ${scaleY}) rotate(0.003deg)` });
};

export async function playShake(scene: HTMLElement) {
  const video = scene.querySelector<HTMLVideoElement>('video')!;
  const cover = scene.querySelector<HTMLImageElement>('.cover')!;
  const photo = scene.querySelector<HTMLImageElement>('.photo')!;
  const broken = failure(video);
  const narrow = matchMedia('(max-width: 559px)');
  const phone = narrow.matches;
  const place = () => fit(video, photo, phone ? PHONE : WIDE);

  try {
    video.muted = true;
    video.src = phone ? video.dataset.phone! : video.dataset.wide!;
    video.load();
    await Promise.race([
      // The photograph has to be there too: it surrounds the video.
      Promise.all([once(video, 'canplaythrough'), photo.decode()]),
      broken,
      new Promise((_, reject) => setTimeout(reject, START_BY)),
    ]);

    place();
    addEventListener('resize', place);
    // The other layout has its own photograph, which already shows the finished shake.
    narrow.addEventListener('change', () => {
      removeEventListener('resize', place);
      video.remove();
    }, { once: true });
    const shown = 'requestVideoFrameCallback' in video ? new Promise<void>((resolve) => video.requestVideoFrameCallback(() => resolve())) : once(video, 'playing');
    const ended = once(video, 'ended');
    await video.play();
    await shown;
    video.style.opacity = '1';
    cover.remove();
    await Promise.race([ended, broken]);
  } catch (error) {
    removeEventListener('resize', place);
    video.remove();
    if (cover.isConnected) {
      await cover.animate({ opacity: [1, 0] }, { duration: 300, fill: 'forwards' }).finished;
      cover.remove();
    }
    throw error;
  }
}
