"""Sculpts Nitzotz and writes models/nitzotz.bin. How to run it: see clay.py."""
from clay import *

VIOLET, DEEP, LIGHT = rgb("#9a7cf0"), rgb("#7a5ad8"), rgb("#bda8fb")
CREAM, SAND, WARM, HOT = rgb("#ffdfae"), rgb("#efbb7c"), rgb("#ffa662"), rgb("#ff7f50")
PINK = rgb("#ff9db0")

# ---------- bones: name, parent, joint ----------
BONES = [("body", None, (0, 0.3, 0)), ("chest", "body", (0, 0.52, 0)), ("head", "chest", (0, 0.72, 0.03)),
         ("tail0", "body", (0, 0.24, -0.2)), ("tail1", "tail0", (0, 0.155, -0.4)), ("tail2", "tail1", (0, 0.15, -0.58)), ("tail3", "tail2", (0, 0.24, -0.74))]
for n, s in (("L", -1), ("R", 1)):
    BONES += [("arm" + n, "chest", (s * 0.19, 0.56, 0.08)), ("leg" + n, "body", (s * 0.17, 0.24, 0.03)), ("ear" + n, "head", (s * 0.31, 1.0, -0.04)),
              ("lid" + n, "head", (s * 0.165, 1.0, 0.285)), ("wing" + n, "chest", (s * 0.13, 0.62, -0.17)), ("tip" + n, "wing" + n, (s * 0.42, 0.98, -0.27))]
BONES += [("mouth", "head", (0, 0.815, 0.4))]

# ---------- volumes ----------
volumes = []
def add(name, bone, group, k, f): volumes.append((bone, group, k, f))
add("belly", "body", "skin", 0.10, ball((0, 0.345, 0.0), (0.285, 0.3, 0.265)))
add("chest", "chest", "skin", 0.10, ball((0, 0.59, 0.01), (0.2, 0.2, 0.18)))
add("skull", "head", "skin", 0.06, ball((0, 0.985, 0.03), (0.36, 0.3, 0.315)))
add("snout", "head", "skin", 0.07, ball((0, 0.845, 0.29), (0.2, 0.125, 0.185)))
for s in (-1, 1):
    n = "L" if s < 0 else "R"
    add("jowl", "head", "skin", 0.08, ball((s * 0.2, 0.865, 0.14), (0.15, 0.13, 0.16)))
    add("brow", "head", "skin", 0.05, limb((s * 0.1, 1.145, 0.22), (s * 0.24, 1.135, 0.16), 0.035, 0.03))
    add("nose", "head", "skin", 0.035, ball((s * 0.075, 0.915, 0.405), 0.038))
    add("shoulder", "arm" + n, "skin", 0.05, limb((s * 0.19, 0.56, 0.08), (s * 0.29, 0.43, 0.15), 0.075, 0.056))
    add("forearm", "arm" + n, "skin", 0.035, limb((s * 0.29, 0.43, 0.15), (s * 0.245, 0.415, 0.265), 0.055, 0.052))
    for j in (-1, 0, 1):
        add("finger", "arm" + n, "deep", 0.018, limb((s * 0.24 + j * 0.032, 0.412, 0.28), (s * 0.228 + j * 0.04, 0.402, 0.325), 0.026, 0.021))
    add("thigh", "leg" + n, "skin", 0.07, ball((s * 0.185, 0.21, 0.03), (0.125, 0.15, 0.15)))
    add("foot", "leg" + n, "deep", 0.05, ball((s * 0.2, 0.065, 0.12), (0.1, 0.066, 0.15)))
    for j in (-1, 0, 1):
        add("toe", "leg" + n, "deep", 0.022, ball((s * 0.2 + j * 0.06, 0.05, 0.235 - abs(j) * 0.02), (0.036, 0.042, 0.045)))
        add("claw", "leg" + n, "cream", 0.004, limb((s * 0.2 + j * 0.062, 0.045, 0.262 - abs(j) * 0.02), (s * 0.2 + j * 0.066, 0.032, 0.3 - abs(j) * 0.02), 0.02, 0.008))
    # ears: a leaf with a hollow
    e0, e1, e2 = (s * 0.3, 1.0, -0.03), (s * 0.44, 1.06, -0.08), (s * 0.575, 1.075, -0.15)
    N = (s * 0.15, 0.45, 0.9)
    add("ear", "ear" + n, "ear", 0.03, limb(e0, e1, 0.05, 0.085, (N, 0.3)))
    add("ear", "ear" + n, "ear", 0.03, limb(e1, e2, 0.085, 0.016, (N, 0.3)))
    # horns bend back
    h = [(s * 0.15, 1.24, -0.01, 0.058), (s * 0.175, 1.34, -0.035, 0.044), (s * 0.18, 1.425, -0.085, 0.029), (s * 0.165, 1.475, -0.145, 0.014)]
    for a, b in zip(h, h[1:]): add("horn", "head", "horn", 0.008, limb(a[:3], b[:3], a[3], b[3]))
T = [(0, 0.27, -0.16, 0.165), (0, 0.18, -0.36, 0.115), (0, 0.145, -0.53, 0.083), (0, 0.19, -0.69, 0.057), (0, 0.3, -0.8, 0.036), (0, 0.38, -0.83, 0.026)]
for i, (a, b) in enumerate(zip(T, T[1:])): add("tail", f"tail{min(3, i)}", "skin", 0.06 if i == 0 else 0.03, limb(a[:3], b[:3], a[3], b[3]))
# a leaf at the end of the tail
for s in (-1, 1): add("leaf", "tail3", "warm", 0.02, limb((s * 0.045, 0.42, -0.83), (0, 0.6, -0.815), 0.07, 0.012, ((0, 0.1, 1), 0.38)))
# a comb of soft plates from the forehead to the tail
for bone, y, z, h, ay, az in [("head", 1.265, 0.06, 0.115, 1, -0.45), ("head", 1.2, -0.17, 0.12, 0.75, -0.8), ("head", 1.03, -0.27, 0.105, 0.3, -1), ("chest", 0.68, -0.15, 0.09, 0.35, -1), ("body", 0.5, -0.215, 0.105, 0.3, -1), ("tail0", 0.33, -0.27, 0.095, 0.8, -0.8), ("tail1", 0.235, -0.45, 0.08, 1, -0.45), ("tail2", 0.21, -0.61, 0.06, 1, 0.1)]:
    l = np.hypot(ay, az)
    add("plate", bone, "warm", 0.012, limb((0, y, z), (0, y + ay / l * h, z + az / l * h), 0.062 * h / 0.105, 0.014, ((1, 0, 0), 0.5)))

belly_r = lambda p: np.sqrt((p[..., 0] / 0.2) ** 2 + ((p[..., 1] - 0.4) / 0.29) ** 2)
SPOTS = [(0.2, 0.66, -0.2, 0.035), (-0.21, 0.6, -0.2, 0.045), (0.24, 0.45, -0.18, 0.05), (-0.25, 0.4, -0.12, 0.032), (-0.12, 0.42, -0.26, 0.035), (0.14, 0.32, -0.27, 0.03),
         (0.23, 1.18, -0.08, 0.045), (-0.25, 1.16, -0.06, 0.035), (-0.18, 1.14, -0.2, 0.05), (0.2, 1.06, -0.22, 0.035), (0.3, 1.08, -0.1, 0.025), (-0.1, 0.92, -0.29, 0.03), (0.12, 0.88, -0.27, 0.036), (0.07, 1.24, 0.17, 0.02), (-0.06, 1.2, 0.24, 0.016), (0.02, 1.18, 0.27, 0.013)]
class Nitzotz(Sculpt):
    def carve(self, p, d):
        """Small shapes cut into the finished body: nostrils, folds on the belly, the hollow of the ears."""
        for s in (-1, 1):
            n = ball((s * 0.082, 0.922, 0.447), (0.014, 0.018, 0.02))(p)
            d = -smin(-d, n, 0.012)
        front = sm(0.05, 0.12, p[..., 2]) * (1 - sm(0.8, 1.0, belly_r(p)))
        d = d + front * 0.006 * np.maximum(0, np.cos((p[..., 1] - 0.4) * 2 * np.pi / 0.095)) ** 6
        return d
    def colour(self, p, near):
        skin = np.minimum(near("skin"), near("deep"))
        x, y, z = p.T
        up = sm(0.1, 1.2, y)[:, None]
        c = DEEP * 1.02 * (1 - up) + VIOLET * up
        m = mix
        c = m(c, DEEP, 1 - sm(-0.01, 0.03, near("deep") - near("skin")))
        for s in SPOTS: c = m(c, LIGHT, 0.75 * (1 - sm(s[3] * 0.8, s[3] * 1.15, np.linalg.norm(p - A(*s[:3]), axis=1))))
        muzzle = np.sqrt((x / 0.205) ** 2 + ((y - 0.835) / 0.125) ** 2)
        c = m(c, LIGHT, 0.8 * (1 - sm(0.86, 1.06, muzzle)) * sm(0.27, 0.32, z))
        b = (1 - sm(0.9, 1.0, belly_r(p))) * sm(0.02, 0.06, z) * (y < 0.72)
        fold = np.maximum(0, np.cos((y - 0.4) * 2 * np.pi / 0.095)) ** 6
        c = m(c, CREAM, b); c = m(c, SAND, b * fold * 0.7)
        for s in (-1, 1): c = m(c, PINK, 0.85 * (1 - sm(0.032, 0.062, np.linalg.norm((p - A(s * 0.285, 0.862, 0.245)) / A(1, 0.75, 1), axis=1))))
        for s in (-1, 1): c = m(c, INK, 1 - sm(0.8, 1.25, np.linalg.norm((p - A(s * 0.082, 0.922, 0.447)) / A(0.017, 0.021, 0.03), axis=1)))
        # ears: warm inside, violet rim
        ear = near("ear")
        inside = np.maximum(*[(np.sign(x) == s) * sm(0.0, 0.008, (p - A(s * 0.44, 1.06, -0.08)) @ A(s * 0.147, 0.442, 0.885)) for s in (-1, 1)])
        rim = np.zeros(len(p))
        for s in (-1, 1):
            a, bb = A(s * 0.34, 1.02, -0.03), A(s * 0.54, 1.07, -0.12)
            t = np.clip(((p - a) @ (bb - a)) / ((bb - a) @ (bb - a)), 0, 1)
            q = np.linalg.norm((p - a - t[:, None] * (bb - a)) * A(1, 1, 0.4), axis=1)
            rim = np.maximum(rim, 1 - sm(0.9, 1.0, q / (0.056 * np.sin(np.pi * (0.2 + 0.72 * t)) + 0.006)))
        c = m(c, WARM, rim * inside * (ear < skin + 0.01))
        # horns, claws and plates have clear borders
        for name, a, bcol, y0, y1 in (("horn", SAND, CREAM, 1.24, 1.4), ("cream", CREAM, CREAM, 0, 1)):
            t = sm(y0, y1, y)[:, None]
            band = (1 - 0.12 * (np.sin(y * 150) > 0.3))[:, None] if name == "horn" else 1
            c = np.where((near(name) < skin)[:, None], (a * (1 - t) + bcol * t) * band, c)
        w = near("warm")
        t = sm(0.0, 0.09, skin)[:, None]
        c = np.where((w < skin)[:, None], HOT * (1 - t) + rgb("#ffbf72") * t, c)
        return c

    def hide(self, p, near):
        """Scales on the back, the sides and the tail; the belly, the hands and the head are smooth."""
        skin, x, y, z = near("skin"), *p.T
        face = y > 0.74; belly = (belly_r(p) < 1.12) & (z > 0)
        limbs = near("deep") < skin + 0.03; arm = (np.abs(x) > 0.2) & (z > 0.06) & (y > 0.33) & (y < 0.72)
        h = np.where(~face & ~belly & ~limbs & ~arm, SCALES, 0)
        h[near("horn") < skin] = HORN
        h[(near("warm") < skin) | (near("ear") < skin - 0.002) | (near("cream") < skin)] = 0
        return h

M = Nitzotz("nitzotz", BONES, 9000)
for v in volumes: M.add(*v)
M.info["lidOpen"] = LID_OPEN = 150
M.info["spine"] = [[round(float(q), 3) for q in p] for p in [(1.27, 0.06, 0.2), (0.98, 0.02, 0.35), (0.6, 0, 0.2), (0.36, -0.02, 0.28)] + [(y, z, r) for _, y, z, r in T]]
M.info["round"] = 24
ID, one, emit, front, slope = M.ID, M.one, M.emit, M.front, M.slope

def eyes():
    for s, n in ((-1, "L"), (1, "R")):
        c = A(s * 0.165, 1.0, 0.285); r = 0.128
        d = (s * 0.08, 0.2, 1)
        deg = np.pi / 180
        iris = lambda y: rgb("#e8792b") * (0.5 + y / 2) + rgb("#ffd45e") * (0.5 - y / 2)
        pupil = rgb("#271a4d"); white = rgb("#fffaf2"); ring = rgb("#7a3a2a")
        v, m, col, f = dome(c, r, [(0.001, pupil), (16 * deg, pupil), (30 * deg, pupil), (30 * deg, iris), (41 * deg, iris), (41 * deg, ring), (44 * deg, ring), (44 * deg, white), (55 * deg, white), (75 * deg, white), (95 * deg, white), (120 * deg, rgb("#d9cfe8"))], d, 32)
        emit(v, m, col, PAINT, one("head", len(v)), f)
        for ox, oy, q in ((-0.032, 0.046, 0.024), (0.03, -0.034, 0.011)):
            t = A(d[0] + ox / r, d[1] + oy / r, 1); t = t / np.linalg.norm(t)
            v, m, col, f = dome(c + t * (r - q * 0.8), q, [(0.001, rgb("#ffffff")), (45 * deg, rgb("#ffffff")), (95 * deg, rgb("#ffffff"))], t, 14)
            emit(v, m, col, PAINT, one("head", len(v)), f)
        # the lid: half a shell that turns round the eye; at rest it is open
        v, m, col, f = dome((0, 0, 0), r * 1.055, [(a * deg, VIOLET * 0.93) for a in (0.1, 18, 36, 54, 70, 84, 92)], (0, 0, 1), 28)
        w = np.linspace(0, 2 * np.pi, 41)
        e, en, ef = tube(np.stack([np.cos(w) * r * 1.062, np.sin(w) * r * 1.062, np.full(41, -0.002)], 1), 0.0065, 6, (0, 0, 1))
        a = -np.radians(LID_OPEN); R = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
        emit(c + v @ R.T, m @ R.T, col, SOFT, one("lid" + n, len(v)), f)
        emit(c + e @ R.T, en @ R.T, INK, SOFT, one("lid" + n, len(e)), ef)
def mouth():
    x = np.linspace(-0.125, 0.125, 25); y = 0.805 + 2.6 * x * x
    p = front(x, y); n = slope(p); r = 0.0085 * np.sqrt(np.clip(1.08 - (x / 0.125) ** 2, 0.1, 1))
    v, m, f = tube(p + n * 0.002, r, 7); emit(v, m, INK, SOFT, one("head", len(v)), f)
    # an open mouth, flat until the bone "mouth" opens it
    X, Y = np.meshgrid(np.linspace(-1, 1, 19), np.linspace(0, 1, 8)); q = X.ravel() * 0.098; t = Y.ravel()
    top = 0.808 + 2.6 * q * q
    yy = top - t * 0.085 * np.sqrt(np.clip(1 - X.ravel() ** 2, 0, 1)); p = front(q, yy); n = slope(p); p = p + n * 0.005
    tongue = sm(0.0, 0.12, 1 - ((q / 0.055) ** 2 + ((yy - 0.735) / 0.036) ** 2))[:, None]
    col = rgb("#6b1f45") * (1 - tongue) + rgb("#ff7d95") * tongue
    g = lambda i, j: i * 19 + j
    f = [k for i in range(7) for j in range(18) for k in ((g(i, j), g(i + 1, j), g(i + 1, j + 1)), (g(i, j), g(i + 1, j + 1), g(i, j + 1)))]
    emit(p, n, col, PAINT, one("mouth", len(p)), f)

def wings():
    for s, n in ((-1, "L"), (1, "R")):
        S = lambda *q: A(s * q[0], q[1], q[2])
        root, elbow, wrist = S(0.13, 0.62, -0.17), S(0.27, 0.78, -0.24), S(0.42, 0.98, -0.27)
        tips = [S(0.93, 0.95, -0.42), S(0.83, 0.62, -0.42), S(0.6, 0.42, -0.36)]
        heel = S(0.11, 0.42, -0.215)
        def bow(a, b, up, k=9):
            t = np.linspace(0, 1, k)[:, None]; return a + (b - a) * t + A(0, 1, -0.25) * up * (4 * t * (1 - t))
        rays = [bow(wrist, tips[0], 0.07, 11), bow(wrist, tips[1], 0.05, 11), bow(wrist, tips[2], 0.02, 11)]
        inner = np.concatenate([np.stack([wrist + (elbow - wrist) * t for t in np.linspace(0, 1, 6)]), np.stack([elbow + (root - elbow) * t for t in np.linspace(0, 1, 6)[1:]])])
        low = np.stack([root + (heel - root) * t for t in np.linspace(0, 1, 11)])
        reach = np.linalg.norm(tips[0] - root)
        def W(v):
            t = sm(0.24, 0.46, np.abs(v[:, 0])); w = np.zeros((len(v), len(BONES)), np.float32); w[:, ID["tip" + n]] = t; w[:, ID["wing" + n]] = 1 - t; return w
        def skin(a, b, scallop, belly, across=9):
            """Stretched between two curves, with a hanging edge."""
            G = np.zeros((11, across, 3), np.float32)
            mid = (a[0] + b[0]) / 2
            for j, t in enumerate(np.linspace(0, 1, across)):
                h = 4 * t * (1 - t)
                line = a * (1 - t) + b * t
                k = 1 - scallop * h * np.linspace(0, 1, 11)[:, None] ** 2
                line = line[0] + (line - line[0]) * k
                line[:, 2] -= belly * h * np.sin(np.linspace(0, np.pi * 0.8, 11))
                G[:, j] = line
            du, dv = np.gradient(G, axis=0), np.gradient(G, axis=1); N = np.cross(du, dv); l = np.linalg.norm(N, axis=-1, keepdims=True); N = np.where(l > 1e-8, N / np.maximum(l, 1e-8), N[5, across // 2] / np.linalg.norm(N[5, across // 2]))
            if N[..., 2].mean() < 0: N = -N
            v = G.reshape(-1, 3); N = N.reshape(-1, 3)
            i = np.linspace(0, 1, 11)[:, None]; t = np.linspace(0, 1, across)[None]
            edge = sm(0.55, 1, i * np.ones_like(t)); by = 1 - sm(0, 0.16, np.minimum(t, 1 - t)) * np.ones_like(i)
            col = (rgb("#ff9a58")[None, None] * (1 - edge[..., None]) + rgb("#ffd08a")[None, None] * edge[..., None]) * (1 - 0.13 * by[..., None])
            f = [q for x in range(10) for y in range(across - 1) for q in ((x * across + y, (x + 1) * across + y, (x + 1) * across + y + 1), (x * across + y, (x + 1) * across + y + 1, x * across + y + 1))]
            fn = np.cross(v[f[40][1]] - v[f[40][0]], v[f[40][2]] - v[f[40][0]])
            if fn @ N[f[40][0]] < 0: f = [(a, c, b) for a, b, c in f]
            emit(v + N * 0.004, N, col.reshape(-1, 3), SOFT + WING, W(v), f)
            emit(v - N * 0.004, -N, col.reshape(-1, 3) * 0.95, SOFT + WING, W(v), [(a, c, b) for a, b, c in f])
        skin(rays[0], rays[1], 0.2, 0.05); skin(rays[1], rays[2], 0.22, 0.05)
        # the panel between the last finger, the arm and the body
        edge = np.stack([tips[2] + (heel - tips[2]) * t for t in np.linspace(0, 1, 11)])
        G = lambda t: inner[int(round(t * 10))]
        a = rays[2]; cols = np.linspace(0, 1, 11); grid = np.zeros((11, 11, 3), np.float32)
        for j, t in enumerate(cols):
            top = inner[j]; h = 4 * t * (1 - t); bot = edge[j] + (top - edge[j]) * 0.2 * h
            q = np.linspace(0, 1, 11)[:, None]; grid[:, j] = top + (bot - top) * q; grid[:, j, 2] -= (0.045 * h * np.sin(q[:, 0] * np.pi * 0.85))
        grid[:, 0] = a; grid[:, 10] = low
        for j in (1, 2): grid[:, j] = grid[:, j] * (0.55 + 0.2 * j) + (a + (grid[:, 3] - a) * j / 3) * (0.45 - 0.2 * j)
        du, dv = np.gradient(grid, axis=0), np.gradient(grid, axis=1); N = np.cross(du, dv); N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-8)
        if N[..., 2].mean() < 0: N = -N
        v, N = grid.reshape(-1, 3), N.reshape(-1, 3)
        e = sm(0.55, 1, np.repeat(np.linspace(0, 1, 11), 11))[:, None]; col = rgb("#ff9a58") * (1 - e) + rgb("#ffd08a") * e
        f = [q for x in range(10) for y in range(10) for q in ((x * 11 + y, (x + 1) * 11 + y, (x + 1) * 11 + y + 1), (x * 11 + y, (x + 1) * 11 + y + 1, x * 11 + y + 1))]
        fn = np.cross(v[f[100][1]] - v[f[100][0]], v[f[100][2]] - v[f[100][0]])
        if fn @ N[f[100][0]] < 0: f = [(a, c, b) for a, b, c in f]
        emit(v + N * 0.004, N, col, SOFT + WING, W(v), f); emit(v - N * 0.004, -N, col * 0.95, SOFT + WING, W(v), [(a, c, b) for a, b, c in f])
        arm = np.concatenate([bow(root + S(-0.05, -0.04, 0.03), elbow, 0.01, 6), bow(elbow, wrist, 0.012, 6)[1:]])
        v, m, f = tube(arm, np.linspace(0.05, 0.03, len(arm)), 10, (0.3, 0.2, 1)); emit(v, m, VIOLET * 0.92, SOFT, W(v), f)
        for r in rays: v, m, f = tube(r, np.linspace(0.024, 0.007, len(r)), 8, (0.3, 0.2, 1)); emit(v, m, DEEP * 1.05, SOFT, W(v), f)
        v, m, col, f = dome(wrist, 0.034, [(np.radians(a), VIOLET * 0.92) for a in (0.1, 30, 60, 90, 120, 150, 179.9)], (0, 0, 1), 12); emit(v, m, col, SOFT, W(v), f)
        v, m, f = tube(np.stack([wrist, wrist + S(0.0, 0.05, 0.015), wrist + S(-0.022, 0.092, 0.035)]), [0.02, 0.014, 0.004], 8, (0.3, 0.2, 1)); emit(v, m, CREAM, SOFT, W(v), f)

M.body(); eyes(); mouth(); wings(); M.save()
