"""Sculpts the great dragon, a grown-up Nitzotz. How to run it: see clay.py."""
from clay import *

VIOLET, DEEP, LIGHT = rgb("#8c6cec"), rgb("#6a4bd0"), rgb("#b49df8")
CREAM, SAND, HOT, GOLD = rgb("#ffdfae"), rgb("#efbb7c"), rgb("#ff7f50"), rgb("#ffbf72")
PINK = rgb("#ff9db0")

# It stands on the floor, straight, with its neck half way up.
NECK = [(0, 1.5, 1.15, 0.7), (0, 1.95, 1.75, 0.55), (0, 2.45, 2.15, 0.47), (0, 2.9, 2.4, 0.45)]
TAIL = [(0, 1.1, -1.35, 0.72), (0, 0.8, -2.25, 0.5), (0, 0.6, -3.1, 0.36), (0, 0.5, -3.9, 0.25), (0, 0.52, -4.6, 0.15), (0, 0.6, -5.0, 0.1)]
BONES = [("body", None, (0, 1.2, 0)), ("neck0", "body", (0, 1.45, 1.05)), ("neck1", "neck0", (0, 1.95, 1.7)), ("neck2", "neck1", (0, 2.4, 2.1)), ("head", "neck2", (0, 2.9, 2.35)), ("mouth", "head", (0, 2.68, 3.3))]
for i in range(5): BONES.append((f"tail{i}", f"tail{i - 1}" if i else "body", TAIL[i][:3]))
for n, s in (("L", -1), ("R", 1)):
    BONES += [("front" + n, "body", (s * 0.8, 1.1, 0.95)), ("paw" + n, "front" + n, (s * 0.92, 0.55, 1.0)),
              ("hind" + n, "body", (s * 0.85, 1.0, -0.95)), ("foot" + n, "hind" + n, (s * 1.0, 0.4, -0.95)),
              ("ear" + n, "head", (s * 0.66, 3.25, 2.25)), ("lid" + n, "head", (s * 0.4, 3.3, 2.93)),
              ("wing" + n, "body", (s * 0.6, 1.9, 0.5)), ("fore" + n, "wing" + n, (s * 1.7, 2.5, 0.25)),
              *[(f"f{j}{n}", "fore" + n, (s * 2.7, 2.75, 0.95)) for j in range(3)]]

VOL = []
def add(bone, group, k, f): VOL.append((bone, group, k, f))
add("body", "skin", 0.3, ball((0, 1.3, 0.6), (0.98, 0.9, 1.0)))
add("body", "skin", 0.3, ball((0, 1.18, -0.25), (1.12, 0.96, 1.15)))
add("body", "skin", 0.3, ball((0, 1.15, -0.95), (0.98, 0.86, 0.85)))
for i, (a, b) in enumerate(zip(NECK, NECK[1:])): add(f"neck{i}", "skin", 0.25, limb(a[:3], b[:3], a[3], b[3]))
add("head", "skin", 0.16, ball((0, 3.22, 2.45), (0.8, 0.66, 0.7)))
add("head", "skin", 0.18, ball((0, 2.88, 2.98), (0.52, 0.32, 0.5)))
for s in (-1, 1):
    n = "L" if s < 0 else "R"
    add("head", "skin", 0.18, ball((s * 0.42, 2.92, 2.62), (0.36, 0.3, 0.4)))
    add("head", "skin", 0.1, limb((s * 0.22, 3.63, 2.8), (s * 0.56, 3.62, 2.66), 0.09, 0.075))
    add("head", "skin", 0.08, ball((s * 0.19, 3.08, 3.28), 0.1))
    # legs: a shoulder that disappears in the body, a round paw
    add("front" + n, "skin", 0.22, limb((s * 0.8, 1.1, 0.95), (s * 0.95, 0.55, 1.02), 0.38, 0.27))
    add("paw" + n, "deep", 0.12, limb((s * 0.95, 0.5, 1.02), (s * 0.97, 0.24, 1.08), 0.27, 0.24))
    add("paw" + n, "deep", 0.12, ball((s * 0.98, 0.17, 1.22), (0.3, 0.18, 0.36)))
    add("hind" + n, "skin", 0.22, ball((s * 0.9, 0.85, -0.85), (0.42, 0.62, 0.62)))
    add("foot" + n, "deep", 0.12, limb((s * 1.0, 0.5, -0.95), (s * 1.02, 0.24, -0.92), 0.28, 0.24))
    add("foot" + n, "deep", 0.12, ball((s * 1.03, 0.17, -0.74), (0.3, 0.18, 0.4)))
    for z, bone, x in ((1.5, "paw", 0.98), (-0.42, "foot", 1.03)):
        for j in (-1, 0, 1):
            add(bone + n, "deep", 0.06, ball((s * x + j * 0.17, 0.14, z - abs(j) * 0.06), (0.11, 0.12, 0.13)))
            add(bone + n, "cream", 0.012, limb((s * x + j * 0.18, 0.12, z + 0.08 - abs(j) * 0.06), (s * x + j * 0.19, 0.06, z + 0.2 - abs(j) * 0.06), 0.06, 0.02))
    # ears: a leaf with a hollow
    e0, e1, e2 = (s * 0.66, 3.26, 2.27), (s * 0.98, 3.42, 2.15), (s * 1.32, 3.48, 1.97)
    N = (s * 0.15, 0.45, 0.9)
    add("ear" + n, "ear", 0.07, limb(e0, e1, 0.11, 0.2, (N, 0.3)))
    add("ear" + n, "ear", 0.07, limb(e1, e2, 0.2, 0.035, (N, 0.3)))
    h = [(s * 0.34, 3.74, 2.35, 0.14), (s * 0.44, 4.02, 2.2, 0.115), (s * 0.5, 4.25, 1.95, 0.085), (s * 0.48, 4.37, 1.65, 0.055), (s * 0.42, 4.38, 1.42, 0.028)]
    for a, b in zip(h, h[1:]): add("head", "horn", 0.02, limb(a[:3], b[:3], a[3], b[3]))
    h = [(s * 0.62, 3.5, 2.2, 0.085), (s * 0.78, 3.66, 2.02, 0.06), (s * 0.84, 3.72, 1.82, 0.025)]
    for a, b in zip(h, h[1:]): add("head", "horn", 0.02, limb(a[:3], b[:3], a[3], b[3]))
for i, (a, b) in enumerate(zip(TAIL, TAIL[1:])): add(f"tail{i}", "skin", 0.25 if i == 0 else 0.1, limb(a[:3], b[:3], a[3], b[3]))
for s in (-1, 1): add("tail4", "warm", 0.05, limb((s * 0.15, 0.68, -5.12), (0, 0.95, -5.75), 0.24, 0.03, ((0, 1, 0.45), 0.36)))
# a comb of soft plates down the neck and along the tail; the back is free for two riders
def plate(bone, y, z, h, ay, az):
    l = np.hypot(ay, az); add(bone, "warm", 0.035, limb((0, y, z), (0, y + ay / l * h, z + az / l * h), 0.6 * h, 0.13 * h, ((1, 0, 0), 0.45)))
for q in [("head", 3.84, 2.55, 0.3, 1, -0.4), ("head", 3.72, 2.12, 0.32, 0.8, -0.7), ("neck2", 3.12, 1.86, 0.32, 0.35, -1), ("neck1", 2.62, 1.62, 0.34, 0.6, -0.9), ("neck0", 2.27, 1.12, 0.33, 0.95, -0.6),
          ("body", 1.93, -1.3, 0.32, 1, -0.6), ("tail0", 1.52, -1.85, 0.32, 1, -0.6), ("tail1", 1.2, -2.55, 0.3, 1, -0.5), ("tail2", 0.94, -3.2, 0.26, 1, -0.4), ("tail3", 0.76, -3.85, 0.22, 1, -0.3)]: plate(*q)
# the belly is its own soft volume, up to the chin
add("body", "belly", 0.05, ball((0, 1.12, 0.45), (0.78, 0.8, 1.28)))
add("body", "belly", 0.05, ball((0, 1.0, -0.6), (0.78, 0.76, 1.0)))
for i, (a, b) in enumerate(zip(NECK, NECK[1:])):
    q = lambda c: (0, c[1] - 0.13 * c[3] / 0.5, c[2] + 0.12 * c[3] / 0.5)
    add(f"neck{i}", "belly", 0.05, limb(q(a), q(b), a[3] * 0.84, b[3] * 0.84))

R = np.random.default_rng(4)
SPOTS = [(np.sin(a) * np.cos(b) * 1.05, 1.2 + np.cos(a) * np.cos(b) * 0.92, 0.0 - np.sin(b) * 1.7, R.uniform(0.07, 0.17)) for a, b in zip(R.permutation(np.linspace(-1.35, 1.35, 46)), np.linspace(-1.15, 1.2, 46))]
SPOTS += [(s * x, y, z, r) for s in (-1, 1) for x, y, z, r in ((0.5, 3.72, 2.3, 0.08), (0.62, 3.58, 2.55, 0.05), (0.3, 3.6, 2.0, 0.1), (0.7, 3.15, 2.2, 0.07), (0.44, 2.45, 1.75, 0.1), (0.5, 2.1, 1.35, 0.13), (0.42, 1.2, -2.0, 0.12), (0.36, 0.95, -2.7, 0.09), (0.26, 0.75, -3.4, 0.07))]
# along the belly and up the throat
along = lambda p: p[..., 2] * 0.75 + np.maximum(0, p[..., 1] - 0.9) * 0.85
class Dragon(Sculpt):
    borders = [("skin", "deep", "belly"), "ear", "horn", "cream", "warm"]
    def carve(self, p, d):
        for s in (-1, 1): d = -smin(-d, ball((s * 0.2, 3.1, 3.395), (0.04, 0.05, 0.05))(p), 0.03)
        return d
    def colour(self, p, near):
        skin, deep, belly = near("skin"), near("deep"), near("belly")
        body = np.minimum(np.minimum(skin, deep), belly)
        x, y, z = p.T
        c = mix(np.broadcast_to(DEEP, p.shape), VIOLET, sm(0.3, 2.4, y + np.maximum(0, -z - 1.5) * 0.4))
        c = mix(c, DEEP, 1 - sm(-0.03, 0.09, deep - skin))
        for s in SPOTS: c = mix(c, LIGHT, 0.7 * (1 - sm(s[3] * 0.8, s[3] * 1.12, np.linalg.norm(p - A(*s[:3]), axis=1))))
        c = mix(c, LIGHT, 0.75 * (1 - sm(0.86, 1.06, np.sqrt((x / 0.56) ** 2 + ((y - 2.86) / 0.33) ** 2))) * sm(2.9, 3.05, z))
        b = (1 - sm(-0.012, 0.012, belly - np.minimum(skin, deep))) * (1 - sm(2.72, 2.8, y))
        fold = np.maximum(0, np.cos(along(p) * 2 * np.pi / 0.3)) ** 8
        c = mix(c, CREAM, b); c = mix(c, SAND, b * fold * 0.75)
        for s in (-1, 1):
            c = mix(c, PINK, 0.85 * (1 - sm(0.08, 0.16, np.linalg.norm((p - A(s * 0.64, 2.95, 2.88)) / A(1, 0.75, 1), axis=1))))
            c = mix(c, INK, 1 - sm(0.8, 1.25, np.linalg.norm((p - A(s * 0.2, 3.1, 3.395)) / A(0.047, 0.057, 0.08), axis=1)))
        # ears: warm inside, violet rim
        ear = near("ear"); rim = np.zeros(len(p))
        for s in (-1, 1):
            N = A(s * 0.147, 0.442, 0.885); a, q = A(s * 0.74, 3.3, 2.26), A(s * 1.24, 3.46, 2.02)
            t = np.clip(((p - a) @ (q - a)) / ((q - a) @ (q - a)), 0, 1); w = p - a - t[:, None] * (q - a); w = w - (w @ N)[:, None] * N
            r = np.linalg.norm(w, axis=1) / (0.135 * np.sin(np.pi * (0.2 + 0.72 * t)) + 0.012)
            rim = np.maximum(rim, (1 - sm(0.9, 1.0, r)) * (np.sign(x) == s) * sm(0, 0.02, (p - A(s * 0.98, 3.42, 2.15)) @ N))
        c = mix(c, rgb("#ffa662"), rim * (ear < body + 0.02))
        t = sm(3.75, 4.2, y)[:, None]; band = 1 - 0.13 * (np.sin((y * 0.7 - z) * 62) > 0.3)[:, None]
        c = np.where((near("horn") < np.minimum(body, ear))[:, None], (SAND * (1 - t) + CREAM * t) * band, c)
        c = np.where((near("cream") < body)[:, None], CREAM, c)
        t = sm(0, 0.26, body)[:, None]
        return np.where((near("warm") < body)[:, None], HOT * (1 - t) + GOLD * t, c)

    def hide(self, p, near):
        """Scales on the back and the sides; the belly, the paws and the face are smooth."""
        skin, rest = near("skin"), np.minimum(near("deep"), near("belly")); x, y, z = p.T
        face = (z > 2.5 + 0.9 * np.maximum(0, y - 3.35)) & (y > 2.5)
        h = np.where((skin < rest) & ~face, SCALES, 0)
        body = np.minimum(skin, rest)
        h[near("horn") < np.minimum(body, near("ear"))] = HORN
        h[(near("warm") < body) | (near("ear") < body - 0.005) | (near("cream") < body)] = 0
        return h

M = Dragon("dragon", BONES, 11500, step=0.028, low=(-1.5, -0.08, -5.95), high=(1.5, 4.55, 3.75), reach=0.12, unit=2.9)
for v in VOL: M.add(*v)
M.info["lidOpen"] = 146
M.info["spine"] = [[round(float(q), 3) for q in p] for p in [(3.05, 3.3, 0.45), (3.25, 2.6, 0.7)] + [(y, z, r) for _, y, z, r in NECK[2::-1]] + [(1.3, 0.6, 0.95), (1.2, -0.3, 1.1)] + [(y, z, r) for _, y, z, r in TAIL]]
M.info["round"] = 26

def eyes():
    pupil, white, ringc = rgb("#271a4d"), rgb("#fffaf2"), rgb("#7a3a2a")
    iris = lambda y: rgb("#e8792b") * (0.5 + y / 2) + rgb("#ffd45e") * (0.5 - y / 2)
    looks = [(0.06, pupil), (13, pupil), (25, pupil), (25, iris), (38, iris), (38, ringc), (41, ringc), (41, white), (55, white), (75, white), (95, white), (120, rgb("#d9cfe8"))]
    for s in (-1, 1): M.eye(s, (s * 0.4, 3.3, 2.93), 0.25, (s * 0.1, 0.12, 1), looks, VIOLET * 0.93, 146, line=0.016)

def wings():
    for s, n in ((-1, "L"), (1, "R")):
        S = lambda *q: A(s * q[0], q[1], q[2])
        root, elbow, wrist = S(0.6, 1.9, 0.5), S(1.7, 2.5, 0.25), S(2.7, 2.75, 0.95)
        tips = [S(5.5, 2.5, 0.35), S(5.0, 2.25, -1.15), S(3.4, 2.05, -2.0)]
        heel = S(0.8, 1.75, -1.15)
        t11 = np.linspace(0, 1, 11)[:, None]
        rays = [wrist + (q - wrist) * t11 + A(0, 1, 0.12) * up * (4 * t11 * (1 - t11)) for q, up in zip(tips, (0.32, 0.26, 0.16))]
        def weights(**k):
            m = max(len(np.atleast_1d(x)) for x in k.values()); w = np.zeros((m, len(BONES)), np.float32)
            for b, x in k.items(): w[:, M.ID[b if b == "body" else b + n]] = x
            return w
        warm = lambda i, t: (rgb("#ff9a58") * (1 - sm(0.5, 1, i)[..., None]) + rgb("#ffd08a") * sm(0.5, 1, i)[..., None]) * (1 - 0.14 * (1 - sm(0, 0.16, np.minimum(t, 1 - t)))[..., None])
        grid = lambda cols: np.meshgrid(np.linspace(0, 1, 11), np.linspace(0, 1, cols), indexing="ij")
        for q in (0, 1):  # skin between two fingers, with a hanging edge
            a, b = rays[q], rays[q + 1]; i, t = grid(11); h = 4 * t * (1 - t)
            G = a[:, None] * (1 - t[..., None]) + b[:, None] * t[..., None]
            G = wrist + (G - wrist) * (1 - 0.2 * h * i ** 2)[..., None]
            G[..., 1] -= 0.2 * h * np.sin(i * np.pi * 0.8)
            T = t.ravel(); M.sheet(G, warm(i, t), SOFT + WING, weights(**{f"f{q}": 1 - T, f"f{q + 1}": T}), 0.012)
        inner = np.concatenate([wrist + (elbow - wrist) * np.linspace(0, 1, 6)[:, None], elbow + (root - elbow) * np.linspace(0, 1, 6)[1:, None]])
        i, t = grid(11); h = 4 * t * (1 - t); low = tips[2] + (heel - tips[2]) * t11
        low = low + (inner - low) * 0.22 * (4 * t11 * (1 - t11))
        G = inner[None] + (low - inner)[None] * i[..., None]; G[..., 1] -= 0.18 * h * np.sin(i * np.pi * 0.85)
        G[:, 0] = rays[2]
        for j in (1, 2, 3): G[:, j] = G[:, j] * j / 4 + (rays[2] + (G[:, 4] - rays[2]) * j / 4) * (1 - j / 4)
        i, t = i.ravel(), t.ravel(); arm = sm(0.4, 0.62, t); out = i * (1 - t)
        f3 = np.maximum((1 - sm(0, 0.45, t)) , out * 0.9) * sm(0, 0.12, i + 0.12 * (t == 0)); inb = i * sm(0.45, 1, t); rest = np.clip(1 - f3 - inb, 0, 1)
        M.sheet(G, warm(i.reshape(11, 11), t.reshape(11, 11)), SOFT + WING, weights(f2=f3, body=inb * 0.85, wing=rest * arm + inb * 0.15, fore=rest * (1 - arm)), 0.012)
        up = (0.2, 1, 0.3)
        a = np.concatenate([(root + S(-0.2, -0.12, 0)) + (elbow - root - S(-0.2, -0.12, 0)) * np.linspace(0, 1, 7)[:, None], elbow + (wrist - elbow) * np.linspace(0, 1, 7)[1:, None]])
        v, m, f = tube(a, np.linspace(0.2, 0.11, len(a)), 12, up); x = np.repeat(np.linspace(0, 1, len(a)), 12); x = np.r_[x, 0, 1]
        M.emit(v, m, VIOLET * 0.93, SOFT, weights(fore=sm(0.42, 0.58, x), wing=1 - sm(0.42, 0.58, x)), f)
        for j, r in enumerate(rays): v, m, f = tube(r, np.linspace(0.085, 0.025, 11), 9, up); M.emit(v, m, DEEP * 1.08, SOFT, weights(**{f"f{j}": np.ones(len(v))}), f)
        for p, r, b in ((elbow, 0.165, "fore"), (wrist, 0.13, "fore")):
            v, m, col, f = dome(p, r, [(np.radians(a), VIOLET * 0.93) for a in (0.1, 30, 60, 90, 120, 150, 179.9)], (0, 0, 1), 14); M.emit(v, m, col, SOFT, weights(**{b: np.ones(len(v))}), f)
        v, m, f = tube(np.stack([wrist, wrist + S(0.02, 0.14, 0.14), wrist + S(-0.06, 0.24, 0.32)]), [0.08, 0.055, 0.012], 8, (1, 0, 0)); M.emit(v, m, CREAM, SOFT, weights(fore=np.ones(len(v))), f)

if __name__ == "__main__":
    M.body(); eyes(); M.grin(0.36, 2.72, 0.75, 0.024, 0.3, z0=3.7); wings(); M.save()
