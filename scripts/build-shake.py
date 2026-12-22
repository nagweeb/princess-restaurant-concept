"""Makes the hero animation: a milkshake poured, topped with cream and given its straw.

Everything that is at rest is a photograph. The master pictures supply the glass, the
filled glass, the cream and the straw; this script only makes what moves between them:

  pour    a height field for the surface of the shake, which mounds, slumps and levels
  cream   a ridged rope laid in loose turns, each of which settles into the photographed cream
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
CREAM = 46
SS = 3
STEP = 0.5
# One continuous rope: turns, centre, reach, height on screen, thickness.
KEYS = np.array([
    #  turn   x    reach   y    radius
    [0.00, 352, 30, 272, 21],
    [0.30, 348, 50, 268, 24],
    [1.20, 346, 52, 264, 25],
    [1.55, 356, 35, 243, 23],
    [2.40, 361, 28, 227, 21],
    [2.75, 357, 19, 208, 18],
    [3.45, 354, 12, 195, 16],
    [3.80, 350, 4, 179, 11],
    [4.00, 348, 0, 165, 3.5],
], np.float32)
PITCH = 0.22

def smooth_keys(t):
    fine = np.linspace(0, 4, 801); kern = np.hanning(81); kern /= kern.sum()
    out = []
    for c in range(1, 5):
        v = np.interp(fine, KEYS[:, 0], KEYS[:, c])
        v = np.convolve(np.pad(v, 40, mode='edge'), kern, 'valid')
        out.append(np.interp(t, fine, v))
    return out

def make_path():
    t = np.linspace(0, 4, 4001)
    x, reach, y, r = smooth_keys(t)
    a = t * 2 * np.pi + 2.5
    irregular = 1 + 0.10 * wave(t * 100, 41, 60)
    P = np.stack([x + reach * irregular * np.cos(a), reach * irregular * np.sin(a), -(y - PITCH * 0) + 2.2 * wave(t * 100, 42, 38)], 1)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    even = np.arange(0, s[-1], STEP)
    P = np.stack([np.interp(even, s, P[:, i]) for i in range(3)], 1)
    return even, P, np.interp(even, s, r) * (1 + 0.10 * wave(even, 43, 19)) * np.sqrt(clamp(even / 20))
S, PATH, THICK = make_path()

def tube(points, radius, s, age):
    """Points and normals on a rope squeezed from a star tip."""
    T = np.gradient(points, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-6)
    # A frame carried along the rope without twisting.
    N = np.empty_like(T); v = np.cross(T[0], [0.1, 1.0, 0.2])
    for i in range(len(T)):
        v = v - T[i] * (v @ T[i]); v = v / (np.sqrt(v @ v) + 1e-9); N[i] = v
    B = np.cross(T, N)
    th = np.linspace(0, 2 * np.pi, 420, endpoint=False)
    air = 1 - step(age, 0, 4)                          # still hanging: long clean grooves. Laid: they buckle into folds.
    twist = s / 170 + 0.5 * wave(s, 51, 70)
    a = 3.5 * (th[None] + twist[:, None] + 0.10 * np.sin(2 * th[None] + s[:, None] / 31))
    lobes = np.abs(np.cos(a))
    uneven = 1 + 0.4 * np.sin(th[None] * 2 + s[:, None] / 27)
    deep = 0.27 * (1 - 0.35 * step(age, 6, 18))[:, None] * uneven * (1 + 0.4 * wave(s, 52, 23))[:, None]
    folds = 0.085 * wave(s[:, None] + 5 * np.sin(2 * th[None] + 1) + 3 * lobes, 53, 6.5) * (1 - 0.8 * air)[:, None]
    fine = 0.010 * np.sin(th[None] * 11 + 3 * wave(s, 54, 12)[:, None])
    r = radius[:, None] * (1 - deep * (1 - lobes ** 0.75) + folds + fine)
    out = np.cos(th)[None, :, None] * N[:, None] + np.sin(th)[None, :, None] * B[:, None]
    p = points[:, None] + r[..., None] * out
    ds = np.gradient(p, axis=0); dt = np.roll(p, -1, 1) - np.roll(p, 1, 1)
    n = np.cross(dt, ds); n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6)
    n *= np.sign((n * out).sum(2, keepdims=True) + 1e-9)
    return p, n, np.clip((1 - lobes) * deep / 0.23, 0, 1)

BX0, BX1, BY0, BY1 = 232, 500, -8, 300

def draw(p, n, groove, age):
    """The rope with a depth buffer, at twice the size, then reduced."""
    w, h = (BX1 - BX0) * SS, (BY1 - BY0) * SS
    sx = ((p[..., 0] - BX0) * SS).ravel(); sy = ((-p[..., 2] + PITCH * p[..., 1] - BY0) * SS).ravel()
    depth = p[..., 1].ravel(); face = n[..., 1].ravel() > -0.1
    zbuf = np.full((h + 3) * (w + 3), -1e6, np.float32); who = np.full((h + 3) * (w + 3), -1, np.int64)
    ok = np.nonzero(face & (sx >= 0) & (sx < w) & (sy >= 0) & (sy < h))[0]
    ok = ok[np.argsort(depth[ok], kind='stable')]
    ix, iy = sx[ok].astype(int), sy[ok].astype(int)
    for dy in (2, 1, 0):
        for dx in (2, 1, 0):
            at = (iy + dy) * (w + 3) + ix + dx
            z = np.full_like(zbuf, -1e6); o = np.full_like(who, -1)
            z[at] = depth[ok]; o[at] = ok
            better = z > zbuf + 0.01
            zbuf[better] = z[better]; who[better] = o[better]
    zbuf = zbuf.reshape(h + 3, w + 3)[:h, :w]; who = who.reshape(h + 3, w + 3)[:h, :w]
    seen = who >= 0
    nn = n.reshape(-1, 3)[who]; g = groove.ravel()[who]; ag = np.repeat(age, p.shape[1])[who]
    light = clamp((nn[..., 0] * -0.38 + nn[..., 1] * 0.42 + nn[..., 2] * 0.82) * 0.66 + 0.45)
    # Creases: darker where something nearby stands further forward.
    zf = np.where(seen, zbuf, -60).astype(np.float32)
    ao = clamp((blur(zf, 10) - zf) / 24) * 0.55 + clamp((blur(zf, 4) - zf) / 9) * 0.35
    light = clamp(light - 0.20 * g - ao * 0.6)
    dark, lightc = rgb(206, 180, 148), rgb(252, 248, 241)
    c = dark + (lightc - dark) * (light[..., None] ** rgb(0.75, 0.82, 0.95))
    c = c * seen[..., None]
    pool = lambda a: a.reshape(h // SS, SS, w // SS, SS, *a.shape[2:]).mean((1, 3))
    cover = pool(seen.astype(np.float32))
    return pool(c.astype(np.float32)) / np.maximum(cover, 1e-3)[..., None], cover, pool((ag * seen).astype(np.float32)) / np.maximum(cover, 1e-3)

def feed(k, end, tangent, radius):
    """The part of the rope still in the air, from where it lands up to the nozzle."""
    lift = float(step(np.float32(k), CREAM - 17, CREAM - 9))
    start = np.array([356 + 0.45 * (end[0] - 356) + 3 * np.sin(k * 0.27), end[1] * 0.4, 46.0])
    p1 = end + tangent * 20 + np.array([0, 0, 6.0])
    p2 = np.array([0.55 * start[0] + 0.45 * (end[0] + tangent[0] * 14), 0.6 * end[1] + 0.4 * start[1], end[2] + 95.0])
    t = np.linspace(0, 1, 900)[:, None]
    P = (1 - t) ** 3 * end + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * start
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    even = np.arange(STEP, d[-1], STEP)
    P = np.stack([np.interp(even, d, P[:, i]) for i in range(3)], 1)
    hang = 15.5 * (1 - 0.45 * lift)
    return P, hang + (radius - hang) * np.exp(-even / 26), even

# The photographed cream on its own, and its colour carried a little past its edge.
box = (slice(0, BY1), slice(BX0, BX1))
_hump = (xx > 425 + (yy - 266) * 0.4) & (yy > 262)     # the shake that shows beside the cream
_photo = step(blur(np.abs(FULL - EMPTY).max(2), 1), 10, 24) * ~_hump * (yy < RIM + 6) * (yy > 150)
_photo = np.maximum(_photo, (yy >= RIM - 3) * (yy < RIM + 6) * (xx > 258) * (xx < 432))[box].astype(np.float32)
def spread(colour, cover):
    for size in (2, 5, 9):
        w = blur(cover, size)
        colour = mix(blur(colour * cover[..., None], size) / np.maximum(w, 1e-4)[..., None], colour, clamp(cover * 1.0))
        cover = np.maximum(cover, step(w, 0.004, 0.05))
    return colour
PHOTO_COLOUR = spread(FULL[box], step(_photo, 0.75, 1))
# The surface of the full glass, carried on behind the cream from the part of it the photograph shows.
_beside = np.where((xx < 440)[..., None], FULL[:, 440:441], FULL)
_shows = np.where(xx < 440, step(np.abs(FULL - EMPTY).max(2)[:, 440:441], 10, 24), 1) * (xx > 385) * (yy > 262)
RESTING = mix(mix(EMPTY, _beside, _shows.astype(np.float32)), FULL, step(yy, RIM - 3, RIM - 1))

def cream(k):
    base = pour(POUR - 1 + k) if k < 16 else filled(POUR + 40)[0]
    base = mix(base, RESTING, float(step(np.float32(k), 14, 30)))
    LAY, first = CREAM - 16, 6                         # frames to lay the rope, after it has come down
    u = np.clip((k - first + 1) / LAY, 0, 1)
    at = S[-1] * u ** 0.95
    speed = S[-1] / LAY
    n = max(int((S <= at).sum()), 3)
    after = max(0, k - first + 1 - LAY)
    age = (at - S[:n]) / speed + after
    P, r, s = PATH[:n].copy(), THICK[:n] * (1 + 0.05 * step(age, 0, 6)), S[:n]
    P[:, 2] += 3.5 * (1 - step(age, 0, 8))
    tangent = P[-1] - P[-min(8, n)]; tangent = tangent / (np.linalg.norm(tangent) + 1e-9)
    Q, q, even = feed(k, P[-1], tangent, max(float(THICK[n - 1]), 3))
    pieces = []
    if k < first:                                      # its tip on the way down
        height = -Q[:, 2]
        tip = -30 + (-P[-1, 2] + 36) * ((k + 1) / first) ** 1.5
        keep = height < tip
        Q, q, even = Q[keep], q[keep], even[keep]
        if len(Q) > 30:
            q = 15.5 * np.sqrt(clamp(1 - (1 - clamp((even - even[0]) / 26)) ** 2) + 0.004)
            pieces.append((Q, q, even, np.zeros(len(Q))))
    elif not after:                                    # one rope, from its first turn to the nozzle
        A = np.concatenate([P, Q]); R = np.concatenate([r, q])
        kern = np.hanning(33); kern /= kern.sum()
        smooth = np.stack([np.convolve(np.pad(A[:, i], 16, mode='edge'), kern, 'valid') for i in range(3)], 1)
        near = np.exp(-((np.arange(len(A)) - n) / 40.0) ** 2)[:, None]
        pieces.append((A + (smooth - A) * near, R, np.concatenate([s, S[n - 1] + even]), np.concatenate([age, np.zeros(len(Q))])))
    else:                                              # it breaks at the peak and the rest is lifted away
        pieces.append((P, r, s, age))
        keep = even > 24 + 62 * after ** 1.15
        if keep.sum() > 40:
            q = q * (0.12 + 0.88 * clamp((even - even[keep][0]) / 110))
            pieces.append((Q[keep], q[keep], (S[-1] + even)[keep], np.zeros(int(keep.sum()))))
    if not pieces: return base
    made = [tube(*piece) for piece in pieces]
    colour, cover, aged = draw(*[np.concatenate([m[i] for m in made]) for i in range(3)], np.concatenate([p[3] for p in pieces]))
    colour, cover, aged = (a[-BY0:].astype(np.float32) for a in (colour, cover, aged))
    ys = yy[box]
    # Each turn sinks into the photographed cream as it settles. The outline slides from one to the other.
    finish = float(step(np.float32(k), CREAM - 12, CREAM - 1))
    known = blur(cover, 6)
    weight = np.maximum(clamp(blur(step(aged, 9, 22) * cover, 6) / np.maximum(known, 0.03)), finish)
    weight = weight * step(known, 0.0, 0.05) if finish == 0 else weight
    a, b = blur(cover, 2), blur(_photo, 2)
    outline = step(mix(a, b, weight), 0.40, 0.60)
    shape = mix(outline, _photo, step(weight, 0.8, 1))
    shape = mix(cover, shape, step(weight, 0, 0.12))
    skin = mix(spread(colour, step(cover, 0.6, 1)), PHOTO_COLOUR, step(weight, 0.1, 0.95))
    skin = mix(colour, skin, np.maximum(step(weight, 0, 0.1), step(0.99 - cover, 0, 0.1) * 0))
    behind = 1 - step(ys, RIM - 2.5, RIM - 0.5)
    under = base[box] * (1 - 0.16 * clamp(blur(cover, 5) - cover) * (ys > 262) * behind * (1 - finish))[..., None]
    out = base.copy()
    out[box] = over(under, skin, shape * behind)
    return FULL if k >= CREAM - 1 else mix(out, FULL, float(step(np.float32(k), CREAM - 5, CREAM - 1)))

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
    t = (k + 1) / STRAW_FRAMES
    away = 345 * (1 - t ** 1.25) ** 2.6
    hit = 90 - away
    return straw(FULL, away if away > 0.25 else 0, 1.6 * np.sin(hit / 9) * np.exp(-hit / 60) if hit > 0 and k < STRAW_FRAMES - 1 else 0)

ORDER = (
    [lambda: EMPTY] * 2
    + [lambda k=k: pour(k) for k in range(POUR - 1)]
    + [lambda k=k: cream(k) for k in range(CREAM)]
    + [lambda k=k: straw_in(k) for k in range(STRAW_FRAMES)]
    + [lambda: DONE] * 3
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
