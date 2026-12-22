"""Makes the hero animation: a milkshake poured, topped with cream and given its straw.

The master pictures supply the glass, the filled glass and the straw. The cream is a 3D
model, rendered by scripts/cream.py, which has to run first. This script makes the rest:

  pour    a height field for the surface of the shake, which mounds, slumps and levels
  cream   the rendered frames, set into the photograph behind the edge of the glass
  straw   the photographed straw, moved along its own axis

Run through scripts/build-hero.mjs, which prepares the raw inputs and encodes.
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

clamp = lambda v: np.clip(v, 0, 1)
def step(v, a, b):
    t = clamp((v - a) / (b - a))
    return t * t * (3 - 2 * t)
mix = lambda a, b, t: a + (b - a) * (t[..., None] if np.ndim(t) == 2 and np.ndim(b) != 2 else t)
over = mix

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

RIM = 287.0
rgb = lambda *c: np.array(c, np.float32)

def wave(v, seed, scale):
    """Smooth, irregular noise in one dimension, roughly between -1 and 1."""
    r = np.random.default_rng(seed)
    return sum(np.sin(v / scale * f + p) * a for f, p, a in zip((0.7, 1.31, 2.17, 3.6), r.uniform(0, 6.28, 4), (0.5, 0.4, 0.25, 0.15)))

# --- The glass. ---
ROWS = np.array([287, 300, 340, 380, 420, 460, 500, 540, 580, 620, 660, 700, 716], np.float32)
WALL_L = np.array([253, 253, 254, 256, 258, 262, 267, 274, 281, 291, 302, 316, 330], np.float32)
WALL_R = np.array([475, 475, 474, 472, 470, 466, 461, 455, 446, 437, 425, 409, 396], np.float32)
wall = lambda y: (np.interp(y, ROWS, WALL_L), np.interp(y, ROWS, WALL_R))
depth_axis = np.arange(716, 286, -1.0)
volume = np.cumsum((np.interp(depth_axis, ROWS, WALL_R - WALL_L) / 2) ** 2)
volume /= volume[-1]
level_at = lambda v: float(np.interp(v, volume, depth_axis))
# Streaks and highlights that belong to the glass, kept in front of whatever is inside it.
GLASS = np.clip(FULL.mean(2) / blur(FULL, 13).mean(2), 0.84, 1.22) * (yy > RIM) + (yy <= RIM)

# --- The pour. ---
POUR = 58               # frames from the first drop to a level surface
LAND, STOP = 7.0, 45.0  # the stream reaches the bottom; the jug is lifted
CENTRE = 358.0
TILT = 0.10             # how far the camera looks down onto the surface
SHAKE = rgb(224, 199, 172)
LIGHT = np.array([-0.42, 0.55, 0.72]); LIGHT = LIGHT / np.linalg.norm(LIGHT)   # right, to the viewer, up

def lit(nx, ny, nz):
    return clamp((nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) * 0.72 + 0.28)

def poured(k):
    return float(np.clip(1.0 - (1 - np.clip((k - LAND + 1) / (STOP + 5 - LAND), 0, 1)) ** 1.12, 0, 1))

def heights(X, Y, k, R):
    """The surface around the stream. Thick, so it piles up; not solid, so it sinks and spreads."""
    flow = float(step(np.float32(k), LAND, LAND + 5) * (1 - step(np.float32(k), STOP - 1, STOP + 11)))
    r = np.hypot(X, Y)
    wide = 0.50 * R + 6
    z = (7 + 17 * flow) * np.exp(-(r / wide) ** 2) + 9 * flow * np.exp(-(r / 25) ** 2)
    rng = np.random.default_rng(11)
    at = LAND - 1
    while at < STOP + 1:
        turn, reach, size = rng.uniform(0, 6.28), rng.uniform(4, 13), rng.uniform(0.7, 1.25)
        age = k - at
        at += rng.uniform(3.2, 6.4)
        if age <= 0 or age > 34: continue
        cx, cy = reach * np.cos(turn), reach * np.sin(turn) * 0.8
        d = np.hypot(X - cx, Y - cy); a = np.arctan2(Y - cy, X - cx)
        out = 9 + 10.5 * age ** 0.66 + 4 * np.sin(2 * a + turn * 3)
        thick = 7 + 1.5 * age
        side = 0.5 + 0.5 * np.cos(a - turn)
        z = z + size * 13 * (1 - np.exp(-age / 1.6)) * np.exp(-age / 10) * np.exp(-((d - out) / thick) ** 2) * side
    # It meets the glass with a slight upward curl.
    return z * (1 - step(r, 0.8 * R, 1.02 * R)) + 2.2 * np.exp(-(R - np.minimum(r, R)) / 5)

def filled(k):
    """The glass with the shake as high as it is on frame k."""
    v = poured(k)
    if v <= 0: return EMPTY, 712.0
    level = level_at(v)
    top = max(level, RIM + 1.5)
    l, r = wall(top + 4)
    mid, R = (l + r) / 2, (r - l) / 2
    x0, x1 = int(l) - 2, int(r) + 3
    y0, y1 = int(max(level - 62, 180)), int(min(level + 26, 740))
    X = np.arange(x0, x1, dtype=np.float32) - mid
    sx = CENTRE - mid
    out = EMPTY.copy()
    rows = yy[y0:y1, x0:x1]
    colour = np.zeros((y1 - y0, x1 - x0, 3), np.float32); cover = np.zeros((y1 - y0, x1 - x0), np.float32)
    grid = np.linspace(-1, 1, 150)
    Y = (grid[:, None] * np.sqrt(np.maximum(R * R - X ** 2, 0))[None]).astype(np.float32)
    XX = np.broadcast_to(X, Y.shape)
    f = lambda a, b: heights(a - sx, b, k, R)
    z = f(XX, Y); dzx = (f(XX + 1, Y) - f(XX - 1, Y)) / 2; dzy = (f(XX, Y + 1) - f(XX, Y - 1)) / 2
    n = np.sqrt(dzx ** 2 + dzy ** 2 + 1)
    shade = 0.40 + 0.72 * lit(-dzx / n, -dzy / n, 1 / n)
    # Hollows between the folds are a little darker.
    hollow = blur(z, 6) - z
    shade = shade - 0.045 * np.clip(hollow, -1.0, 4) - 0.05 * step(-Y / R, 0.2, 1)
    ys = level - z + Y * TILT
    for i in range(len(grid)):                       # from the back of the glass to the front
        c = clamp(rows - ys[i][None] + 0.5)
        tone = SHAKE * shade[i][:, None] ** rgb(0.9, 1.05, 1.3)
        colour += (tone[None] - colour) * c[..., None]
        cover = np.maximum(cover, c)
    inside = step(xx[y0:y1, x0:x1], l + 0, l + 3) * (1 - step(xx[y0:y1, x0:x1], r - 3, r))
    colour = colour * (1 + (GLASS[y0:y1, x0:x1] - 1) * 0.45)[..., None]
    out[y0:y1, x0:x1] = over(out[y0:y1, x0:x1], colour, cover * inside)
    # Below the line where the surface meets the front of the glass, it is the photographed shake.
    span = np.sqrt(np.maximum(1 - ((xx - mid) / R) ** 2, 0))
    front = level + TILT * R * span - 2.2 - 0.6 * wave(xx, 5, 26) + 1.2 * np.sin(k * 0.21) * wave(xx + 3 * k, 8, 40)
    body = FULL
    near = np.exp(-clamp((yy - front) / 60) * 3) * float(1 - step(np.float32(level), 330, 296))
    drift = wave(yy * 0.8 + 1.6 * k + 14 * wave(xx, 3, 34), 21, 22) * wave(xx - 0.4 * k, 22, 30)
    inside_all = step(np.abs(FULL - EMPTY).max(2), 8, 20)
    body = body * (1 + (0.055 * near + 0.03 * drift * float(1 - step(np.float32(k), STOP, POUR))) * inside_all)[..., None]
    lip = np.exp(-((yy - front - 1.5) / 1.8) ** 2) * inside_all * float(1 - step(np.float32(level), 320, 292))
    body = body * (1 + 0.07 * lip)[..., None]
    w = step(yy - front, -1.5, 3.5)
    if level < 330:                                  # nothing of the photo's cream above the rim yet
        w = w * (yy > RIM - 2)
    return mix(out, body, w), level

def stream(base, level, k):
    """A soft cord of shake: thicker at the top, drawn thinner as it falls, never quite regular."""
    fall = lambda t: 0.5 * 2.05 * np.maximum(t, 0) ** 2 + 78 * np.maximum(t, 0)
    head = -40 + fall(np.float32(k + 1)) * (760 / float(fall(np.float32(LAND))))
    l, r = wall(max(level, RIM + 1.5) + 4)
    mound = float(heights(np.float32(0), np.float32(6), k, (r - l) / 2)) if k > LAND else 0
    end = min(head, level - mound + 12)
    since = k - STOP
    tail = -60 + (fall(np.float32(since)) * 0.72 if since > 0 else 0)
    if tail > end - 4: return base
    moved = yy - 27 * k
    sway = 3.2 * np.sin(k * 0.19) + 1.8 * np.sin(k * 0.083 + 1)
    centre = CENTRE + sway * step(yy, -60, max(end, 60)) + 1.3 * wave(moved, 31, 90)
    radius = (18.5 - 5.5 * step(yy, 0, 420)) * (1 + 0.075 * wave(moved, 32, 62))
    radius = radius * (1 + 0.10 * np.sin(k * 0.31) * step(yy, 60, 300))
    lift = float(step(np.float32(k), STOP - 7, STOP + 3))
    radius = radius * (1 - 0.62 * lift * (1 - 0.35 * step(yy, 60, 330)))
    if since > 0: radius = radius * np.sqrt(clamp((yy - tail) / 70)) ** 1.3
    if k > LAND: radius = radius + 13 * np.exp(-np.maximum(end - yy, 0) / 11.0) * (1 - 0.6 * lift)
    else: radius = radius * np.where(yy > head - 24, np.sqrt(clamp(1 - ((yy - head + 24) / 24) ** 2)), 1)
    n = np.clip((xx - centre) / np.maximum(radius, 0.5), -1, 1)
    up = np.sqrt(1 - n * n)
    shade = 0.70 + 0.40 * lit(n, up * 0.98, 0.12 * up) - 0.10 * step(n, 0.35, 1)
    shade = shade + 0.018 * wave(moved * 0.6 + 40 * n, 33, 30) * up
    tone = SHAKE * shade[..., None] ** rgb(0.9, 1.05, 1.3)
    tone = tone * (1 + (GLASS - 1) * 0.3)[..., None]
    a = clamp(radius - np.abs(xx - centre) + 0.5) * (radius > 0.8) * (yy > tail)
    a = a * (1 - step(yy, end - 11, end + 6)) if k > LAND else a * (yy < head)
    return over(base, tone, a)

def pour(k):
    base, level = filled(k)
    return stream(base, level, k)

# --- The cream. ---
# scripts/cream.py renders the same model on every frame, so the last one is also the still picture.
ARRIVE, LAY, LEAVE = 6, 36, 10
CREAM = ARRIVE + LAY + LEAVE
CW, CH, CX, CY = 320, 316, 204, 3                  # its size and place; six pixels down, inside the rim
SETTLED = filled(POUR + 40)[0]
MID, HALF = 364.0, 111.0                           # the opening of the glass
SPAN = np.sqrt(np.maximum(1 - ((xx - MID) / HALF) ** 2, 0))
RIM_FRONT = 284.5 + 10.5 * SPAN                    # the near edge of the glass, which the cream sits behind
# The photograph's own softness and grain. The grain belongs to the picture, so it does not move.
_g = np.random.default_rng(7).normal(0, 1, (H, W, 1)).astype(np.float32)
_c = np.random.default_rng(8).normal(0, 1, (H, W, 3)).astype(np.float32)
soften = lambda a, s: sum(w * np.roll(a, (i, j), (0, 1)) for i, j, w in
    [(0, 0, (1 - s) ** 2)] + [(d, 0, s * (1 - s) / 2) for d in (-1, 1)] + [(0, d, s * (1 - s) / 2) for d in (-1, 1)] + [(d, e, s * s / 4) for d in (-1, 1) for e in (-1, 1)])
GRAIN_L, GRAIN_C, SOFT, SHADOW = 1.5, 0.6, 0.50, 1.1
GRAIN = soften(_g, 0.42) * GRAIN_L + soften(_c, 0.5) * GRAIN_C

def cream(base, k):
    """The rendered cream and nozzle, set into the photograph."""
    r = np.fromfile(f'{work}/cream/f/{k:02d}.rgba', np.uint8).reshape(CH, CW, 4).astype(np.float32)
    full = np.zeros((H, W, 4), np.float32); full[CY:CY + CH, CX:CX + CW] = r
    alpha = full[..., 3:] / 255; colour = full[..., :3] * alpha
    # On the surface of the shake, what is black is only shadow.
    low = step(yy, 268, 274)
    solid = mix(np.ones_like(yy), step(full[..., :3].max(2), 38, 95), low)[..., None]
    shadow = (alpha * (1 - solid))[..., 0]
    shadow = soften(shadow[..., None], 0.5)[..., 0]
    cover = soften(alpha * solid, SOFT); colour = soften(colour * solid, SOFT)
    colour = colour / np.maximum(cover, 1e-3)
    colour = colour - 5 * step(colour.mean(2), 215, 255)[..., None] + GRAIN      # no brighter than the photograph
    behind = step(yy - RIM_FRONT, -0.6, 0.8)
    cover = mix(cover[..., 0], blur(cover[..., 0], 2), behind)               # the glass blurs what is behind it
    shadow = shadow * (1 - 0.55 * behind)
    out = base * (1 - np.minimum(shadow * SHADOW, 0.85)[..., None] * rgb(0.62, 0.78, 0.92))
    # Its weight also shades the shake just under it, through the glass.
    size = blur(cover * (yy < RIM_FRONT + 8), 5)
    under = step(yy, 286, 296) * np.exp(-np.maximum(yy - RIM_FRONT - 7, 0) / 8) * step(np.roll(size, 6, 0), 0.02, 0.5)
    out = out * (1 - (0.26 * under)[..., None] * rgb(0.7, 0.9, 1.1))
    # Below the near edge of the glass it is seen through it, and is lost in the shake.
    through = mix(colour * GLASS[..., None] * rgb(0.955, 0.93, 0.90), out, 0.22 + 0.78 * step(yy - RIM_FRONT, 1, 9.5))
    seen = mix(colour, through, behind)
    out = mix(out, seen, cover)
    # The edge itself: a thin bright line with a darker one under it, clearest where the cream is behind it.
    round_ = 0.55 * float(step(np.float32(k), ARRIVE, ARRIVE + 14))
    near = np.maximum(cover, round_) * step(HALF - np.abs(xx - MID), 0, 3)
    d = yy - RIM_FRONT
    out = out + (np.exp(-((d + 0.2) / 0.8) ** 2) * near * (0.35 + 0.65 * np.abs(xx - MID) / HALF))[..., None] * 0.30 * (255 - out)
    out = out * (1 - (np.exp(-((d - 1.9) / 1.0) ** 2) * near)[..., None] * rgb(0.13, 0.17, 0.21))
    return out

def piping(k):
    return cream(pour(POUR - 1 + k) if k < 16 else SETTLED, k)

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
STRAW_FRAMES = 17
def straw_in(k):
    """The straw goes in behind the cream."""
    t = (k + 1) / STRAW_FRAMES
    away = 345 * (1 - t ** 1.25) ** 2.6
    return cream(straw(SETTLED, away if away > 0.25 else 0), CREAM - 1)

ORDER = (
    [lambda: EMPTY] * 2
    + [lambda k=k: pour(k) for k in range(POUR - 1)]
    + [lambda k=k: piping(k) for k in range(CREAM)]
    + [lambda k=k: straw_in(k) for k in range(STRAW_FRAMES)]
    + [lambda: straw_in(STRAW_FRAMES - 1)] * 3
)

def render(i):
    return np.clip(ORDER[i]()[:Y1, X0:X1] + 0.5, 0, 255).astype(np.uint8).tobytes()

if __name__ == '__main__':
    from multiprocessing import Pool, cpu_count
    part = len(sys.argv) > 2                          # start:end:step writes only those frames, to part.rgb
    picked = range(*map(int, sys.argv[2].split(':'))) if part else range(len(ORDER))
    with Pool(max(1, min(8, cpu_count() - 2))) as pool, open(f'{work}/' + ('part.rgb' if part else 'shake.rgb'), 'wb') as out:
        for frame in pool.imap(render, picked, chunksize=1 if part else 4):
            out.write(frame)
    print(len(ORDER), 'frames', X1 - X0, Y1)
