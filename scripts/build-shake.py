"""Turns the generated pour (art/hero/pour.mp4) into the hero animation frames.

The master photographs decide every pixel that is not moving: wherever the footage
matches the empty or the finished master, the master's own pixels are used. So the
sequence starts and ends on the photograph itself and there is nothing to swap.

Run through scripts/build-shake.mjs, which prepares the raw inputs and encodes.
Coordinates are pixels of the 724 x 966 crop that starts at x = 1008 in the master.
"""
import sys
import numpy as np

W, H, LEFT = 724, 966, 1008
work = sys.argv[1]
X0, X1, Y1 = 1240 - LEFT, 1568 - LEFT, 864          # the animated window
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

load = lambda n, c=3: np.fromfile(f'{work}/{n}', np.uint8).reshape(H, W, c).astype(np.float32)
EMPTY, FULL, DONE = load('empty.rgb'), load('nostraw.rgb'), load('finished.rgb')
STRAW = load('straw.rgba', 4)
clip = np.memmap(f'{work}/wan.rgb', np.uint8, 'r').reshape(-1, H, W, 3)

clamp = lambda v: np.clip(v, 0, 1)
def step(v, a, b):
    t = clamp((v - a) / (b - a))
    return t * t * (3 - 2 * t)
mix = lambda a, b, t: a + (b - a) * (t[..., None] if np.ndim(t) == 2 else t)

def blur(a, r):
    for axis in (0, 1):
        for _ in range(2):
            pad = [(0, 0)] * a.ndim; pad[axis] = (r + 1, r)
            c = np.cumsum(np.pad(a, pad, mode='edge'), axis, dtype=np.float64)
            n = a.shape[axis]
            hi = np.take(c, np.arange(2 * r + 1, n + 2 * r + 1), axis); lo = np.take(c, np.arange(0, n), axis)
            a = ((hi - lo) / (2 * r + 1)).astype(np.float32)
    return a

def sample(img, x, y):
    x = np.clip(x, 0, W - 1.001); y = np.clip(y, 0, H - 1.001)
    i, j = x.astype(int), y.astype(int); fx, fy = (x - i)[..., None], (y - j)[..., None]
    return (img[j, i] * (1 - fx) + img[j, i + 1] * fx) * (1 - fy) + (img[j + 1, i] * (1 - fx) + img[j + 1, i + 1] * fx) * fy

# --- Register the footage to the master: half a pixel of offset and a small grade. ---
raw = lambda i: sample(clip[i].astype(np.float32), xx + 0.5, yy + 0.3)
def grade(src, ref):
    m = np.abs(src - ref).max(2) < 40
    return [np.polyfit(src[..., c][m], ref[..., c][m], 1) for c in range(3)]
g0, g1 = grade(raw(0), EMPTY), grade(raw(104), FULL)
gain = np.array([(a[0] + b[0]) / 2 for a, b in zip(g0, g1)], np.float32)
lift = np.array([(a[1] + b[1]) / 2 for a, b in zip(g0, g1)], np.float32)
cache = {}
def V(i):
    if i not in cache:
        cache[i] = np.clip(raw(i) * gain + lift, 0, 255)
        if len(cache) > 12: cache.pop(next(iter(cache)))
    return cache[i]
FIRST, LAST = V(0).copy(), V(104).copy()
diff = lambda a, b: blur(np.abs(a - b).max(2), 2)

def settle(frame):
    """Use the master's own pixels wherever the footage already agrees with it."""
    out = mix(FULL, frame, step(diff(frame, LAST), 7, 20))
    return mix(EMPTY, out, step(diff(frame, FIRST), 7, 20))

# --- Things in front of the wall, lifted off it so they can be moved. ---
def lift_off(i):
    f = V(i)
    d = np.abs(f - FIRST).max(2)
    a = step(blur(d, 1), 16, 44)
    inside = step(blur(a, 3), 0.55, 0.8)            # no pinholes where cream and paper look alike
    return f, np.maximum(a, inside)

RIM = 287.0

def over(base, colour, alpha):
    return mix(base, colour, alpha)

def pour_end(k, n):
    """The ribbon of shake thins, breaks away at the top and drops into the glass."""
    t = (k + 1) / n
    f, a = lift_off(66)
    base = settle(V(66 + min(4, k)))
    clean = step(yy, RIM - 6, RIM + 14)
    base = mix(EMPTY, base, clean)
    top = -150 + 470 * t ** 1.7
    centre = 356 - 4 * step(yy, 0, 120)
    # A strand that thins from the top down and keeps some body where it meets the shake.
    low = clamp(yy / RIM) ** 2.2
    width = 1 - min(1, 1.25 * t) * (0.86 - 0.5 * low)
    width = width * (0.35 + 0.65 * np.sqrt(clamp((yy - top) / 60)))
    x = centre + (xx - centre) / np.maximum(width, 0.03)
    colour, alpha = sample(f, x, yy), sample(a[..., None], x, yy)[..., 0]
    alpha = alpha * step(yy, top, top + 5) * (1 - step(yy, RIM - 4, RIM + 12))
    return over(base, colour, alpha)

def nozzle_in(k, n):
    """The nozzle comes down from above and the cream reaches the shake."""
    t = (k + 1) / n
    drop = 118 * (1 - t) ** 1.6
    f, a = lift_off(72)
    tip = 62 + (RIM + 6 - 62) * t ** 1.3
    colour, alpha = sample(f, xx, yy + drop), sample(a[..., None], xx, yy + drop)[..., 0]
    spout = 92 - drop
    weight = np.where(yy < spout + 4, 0, alpha)
    rows = weight.sum(1)
    middle = np.where(rows > 6, (weight * xx).sum(1) / np.maximum(rows, 1), np.nan)
    at = int(np.clip(tip - 16, 0, RIM - 22))
    good = np.where(~np.isnan(middle))[0]
    centre = middle[good[np.argmin(np.abs(good - at))]] if len(good) else 352.0
    round_end = np.sqrt(clamp(1 - (clamp((yy - (tip - 20)) / 20)) ** 2)) * 26
    inside = np.where(yy > tip - 20, step(round_end - np.abs(xx - centre), -0.5, 2), 1) * (yy < tip)
    alpha = alpha * np.where(yy < spout - 6, 1, inside) * (1 - step(yy, RIM - 4, RIM + 10))
    base = settle(V(70 + min(2, k // 3)))
    base = mix(EMPTY, base, step(yy, RIM - 6, RIM + 14))
    return over(base, colour, alpha)

# --- The upper swirl, piped ring by ring onto the mound. ---
PEAK_BASE = 236.0
TURNS = 2.3
def path(u):
    phase = u * TURNS * 2 * np.pi
    reach = 36 * (1 - u) ** 0.8 + 2
    return 366 - 4 * u + reach * np.cos(phase), 216 - 46 * u - 5 * (1 - u) * np.sin(phase), 27 - 13 * u, np.sin(phase)

def piping(k, n):
    u = (k + 1) / n
    f, a = lift_off(94)
    old = settle(f)
    # The mound relaxes and widens under the weight while the shake is pushed up to the rim.
    ease = float(step(np.array(u), 0, 0.75))
    grow = 1 + 0.115 * ease
    mound = sample(f, 354 + (xx - (354 - 4 * ease)) / grow, RIM + (yy - RIM) / (1 - 0.05 * ease))
    mound_a = sample(a[..., None], 354 + (xx - (354 - 4 * ease)) / grow, RIM + (yy - RIM) / (1 - 0.05 * ease))[..., 0]
    out = mix(EMPTY, old, step(yy, RIM - 3, RIM + 3))
    level = 322 - 40 * ease + 5 * (1 - ease) * ((xx - 362) / 112) ** 2 * -1
    out = mix(out, FULL, step(yy - level, -2, 5) * (yy > RIM - 4))
    skin = 215 + 14 * step(xx, 338, 362)
    below_rope = step(yy, skin, skin + 5)
    out = over(out, mound, step(mound_a, 0.4, 1) * below_rope * (yy < RIM - 3) * (np.abs(xx - 354) < 96))
    settled = float(step(np.array(u), 0.15, 0.95))
    mound_full = step(diff(FULL, EMPTY), 8, 22) * step(yy, 226, 236) * (yy < RIM + 1)
    out = over(out, FULL, mound_full * settled)
    # Rings already laid.
    laid = np.full((H, W), -99.0, np.float32)
    for s in np.linspace(0, u, 60):
        px, py, r, _ = path(s)
        laid = np.maximum(laid, r - np.hypot((xx - px) * 0.94, (yy - py - 4) * 1.12))
    peak_a = step(diff(FULL, EMPTY), 8, 22) * (yy < PEAK_BASE + 4)
    shown = step(laid, -0.6, 1.4)
    edge = 1 - 0.13 * (1 - step(laid, 0, 7)) * (1 - float(step(np.array(u), 0.9, 1)))
    out = over(out, FULL * edge[..., None] ** np.array([1, 1.08, 1.35], np.float32), peak_a * shown)
    # The rope that feeds it, bent so that it always lands where the ring is being laid.
    px, py, r, front = path(u)
    end = py + 8
    away = float(step(np.array(u), 0.78, 1.0))
    v = clamp(yy / end)
    sy = np.where(yy < end, v * 226, 400) + 46 * away * (1 - v)
    width = (1 - 0.32 * u) * (1 - 0.62 * away * (0.4 + 0.6 * v))
    core = 366 - 4 * u
    bend = (core + 0.6 * (px - core) - 388) * step(v, 0.2, 0.95)
    sc = 352 + 36 * step(sy, 150, 215)
    x = sc + (xx - (sc + bend)) / width
    rope, rope_a = sample(f, x, sy), sample(a[..., None], x, sy)[..., 0]
    rope_a = step(rope_a, 0.35, 1)
    # Its end is round and sinks into the ring being laid.
    low = clamp((yy - (end - 30)) / 30)
    rope_a = rope_a * step(44 * width * np.sqrt(1 - low ** 2) - np.abs(xx - (sc + bend)), -1, 3) * (yy < end)
    return over(out, rope, rope_a)

def rest(n, i, total=7):
    """The thread breaks, and the peak sinks a little to its resting height."""
    ease = float(step(np.array((n + 1) / total), 0.1, 0.95))
    f, a = lift_off(i)
    y = np.where(yy < PEAK_BASE, PEAK_BASE - (PEAK_BASE - yy) * (1 + 0.2 * ease), yy)
    x = np.where(yy < PEAK_BASE, 360 + (xx - 360) * (1 + 0.07 * ease * step(PEAK_BASE - yy, 0, 30)), xx)
    base = mix(EMPTY, settle(f), step(yy, PEAK_BASE - 3, PEAK_BASE + 3))
    out = over(base, sample(f, x, y), sample(a[..., None], x, y)[..., 0] * (1 - step(yy, PEAK_BASE + 4, PEAK_BASE + 10)))
    return mix(out, FULL, float(step(np.array((n + 1) / total), 0.4, 1)))

# --- The straw: one rigid object, moved only along its own axis. ---
TOP, END = np.array([541.9, 38.8]), np.array([454.0, 279.8])
AXIS = (END - TOP) / np.linalg.norm(END - TOP)
LENGTH = float(np.linalg.norm(END - TOP))
along = (xx - TOP[0]) * AXIS[0] + (yy - TOP[1]) * AXIS[1]
across = (xx - TOP[0]) * AXIS[1] - (yy - TOP[1]) * AXIS[0]

def straw(base, away, ripple=0.0):
    if ripple:
        near = np.exp(-((xx - 452) / 20) ** 2 - ((yy - 281) / 9) ** 2)
        moved = sample(base, xx, yy - ripple * near)
        base = mix(base, moved, step(near, 0.02, 0.2))
    if away >= 330: return base
    s = along + away                                  # position on the straw itself
    body = LENGTH - 22
    s_tex = np.where(s <= body, s, body - np.abs(((s - body) % 280) - 140) + 0)
    s_tex = np.where(s <= body, s, body - (140 - np.abs(((s - body) % 280) - 140)))
    tex = np.where(away < 1e-3, along, s_tex)
    look = sample(STRAW, TOP[0] + tex * AXIS[0] + across * AXIS[1], TOP[1] + tex * AXIS[1] - across * AXIS[0])
    colour, alpha = look[..., :3], look[..., 3] / 255
    tip = LENGTH + 90 - 5 * np.sqrt(clamp(1 - (across / 9) ** 2)) * -1
    alpha = alpha * (1 - step(s, tip - 1.2, tip + 0.6))
    ring = np.exp(-((s - tip + 3) / 1.6) ** 2) * 0.5
    colour = mix(colour, np.array([250, 244, 236], np.float32), ring.astype(np.float32))
    if away >= 1e-3:                                  # under the surface, behind the cream
        entry = sample(STRAW, TOP[0] + (along - 0) * AXIS[0] + across * AXIS[1], TOP[1] + along * AXIS[1] - across * AXIS[0])[..., 3] / 255
        alpha = alpha * np.where(along > LENGTH - 26, np.clip(entry * 1.0, 0, 1), 1)
    return over(base, colour, alpha)

# --- The running order. ---
STRAW_FRAMES = 19
def straw_in(k):
    t = (k + 1) / STRAW_FRAMES
    away = 345 * (1 - t ** 1.25) ** 2.6
    hit = 90 - away
    return straw(FULL, away if away > 0.25 else 0, 1.6 * np.sin(hit / 9) * np.exp(-hit / 60) if hit > 0 and k < STRAW_FRAMES - 1 else 0)

ORDER = (
    [lambda: EMPTY] * 4
    + [lambda i=i: settle(V(i)) for i in range(2, 67)]
    + [lambda k=k: pour_end(k, 8) for k in range(8)]
    + [lambda k=k: nozzle_in(k, 7) for k in range(7)]
    + [lambda i=i: settle(V(i)) for i in range(73, 95)]
    + [lambda k=k: piping(k, 22) for k in range(22)]
    + [lambda n=n, i=i: rest(n, i, 9) for n, i in enumerate(range(95, 104))]
    + [lambda: FULL] * 2
    + [lambda k=k: straw_in(k) for k in range(STRAW_FRAMES)]
    + [lambda: DONE] * 5
)

def render(i):
    return np.clip(ORDER[i]()[:Y1, X0:X1] + 0.5, 0, 255).astype(np.uint8).tobytes()

if __name__ == '__main__':
    from multiprocessing import Pool, cpu_count
    with Pool(max(1, min(8, cpu_count() - 2))) as pool, open(f'{work}/' + ('part.rgb' if len(sys.argv) > 2 else 'shake.rgb'), 'wb') as out:
        picked = range(*map(int, sys.argv[2].split(':'))) if len(sys.argv) > 2 else range(len(ORDER))
        for frame in pool.imap(render, picked, chunksize=3 if len(sys.argv) > 2 else 5):
            out.write(frame)
    print(len(ORDER), 'frames', X1 - X0, Y1)
