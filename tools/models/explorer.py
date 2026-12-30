"""Sculpts the explorer. How to run it: see clay.py."""
from clay import *

SKIN, ROSE, BLUSH = rgb("#f6c7a2"), rgb("#ef9f80"), rgb("#f58f86")
HAIR, CURL = rgb("#5b3420"), rgb("#8a5433")
COAT, SHADE, FUR = rgb("#2fa293"), rgb("#1f7c74"), rgb("#fbeccb")
BROWN, STRAP, PACK, FLAP = rgb("#8a5a34"), rgb("#7a4b2e"), rgb("#b87740"), rgb("#96602f")
SCARF, STRIPE, MAP = rgb("#ffa63d"), rgb("#ff7f5c"), rgb("#f0dcaa")
TROUSER, BOOT, SOLE = rgb("#514a80"), rgb("#8a5a3a"), rgb("#4d3326")
GOLD, FELT, FEATHER = rgb("#ffc93c"), rgb("#a06a36"), rgb("#ff7f6b")

BONES = [("body", None, (0, 0.5, 0)), ("chest", "body", (0, 0.7, 0)), ("head", "chest", (0, 1.1, 0)), ("mouth", "head", (0, 1.262, 0.38)), ("scarf", "chest", (0.12, 1.02, 0.22)), ("feather", "head", (0.29, 1.7, -0.08)), ("cape0", "chest", (0, 1.14, -0.36)), ("cape1", "cape0", (0, 0.78, -0.52))]
for n, s in (("L", -1), ("R", 1)):
    BONES += [("arm" + n, "chest", (s * 0.235, 0.98, 0)), ("fore" + n, "arm" + n, (s * 0.33, 0.77, 0.02)), ("leg" + n, "body", (s * 0.13, 0.46, 0)), ("foot" + n, "leg" + n, (s * 0.14, 0.24, 0)), ("lid" + n, "head", (s * 0.135, 1.385, 0.235))]

VOL = []
def add(bone, group, k, f): VOL.append((bone, group, k, f))
# coat: a bell with a fur hem
add("body", "coat", 0.05, limb((0, 0.6, 0), (0, 0.72, 0), 0.3, 0.25))
add("chest", "coat", 0.06, limb((0, 0.72, 0), (0, 0.98, 0), 0.245, 0.165))
add("body", "fur", 0.02, ring((0, 0.43, 0), (0, 1, 0), 0.315, 0.052))
add("body", "belt", 0.008, ring((0, 0.655, 0), (0, 1, 0), 0.262, 0.028, 1.7))
add("chest", "coat", 0.02, ball((0, 0.8, 0.02), (0.215, 0.16, 0.235)))
add("chest", "scarf", 0.012, ring((0, 1.055, 0.005), (0, 1, 0.12), 0.15, 0.078, 0.9))
add("chest", "scarf", 0.02, ring((0, 1.0, 0.03), (0.12, 1, 0.3), 0.165, 0.055))
add("scarf", "scarf", 0.03, ball((0.12, 0.985, 0.23), 0.06))
for a, b, x in (((0.12, 0.97, 0.245), (0.15, 0.74, 0.3), 0), ((0.13, 0.97, 0.24), (0.2, 0.81, 0.27), 1)): add("scarf", "scarf", 0.012, limb(a, b, 0.05, 0.07, ((0.25, 0.25, 1), 0.34)))
# what he carries
add("chest", "pack", 0.015, block((0, 0.84, -0.325), (0.215, 0.215, 0.12), 0.08))
add("chest", "flap", 0.008, block((0, 0.985, -0.33), (0.23, 0.085, 0.14), 0.06, (-0.12, 0, 0)))
add("chest", "flap", 0.008, block((0, 0.76, -0.44), (0.13, 0.085, 0.045), 0.035))
add("chest", "map", 0.004, limb((-0.25, 1.115, -0.33), (0.25, 1.115, -0.33), 0.062, 0.062))
for x in (-0.13, 0.13): add("chest", "belt", 0.004, ring((x, 1.1, -0.33), (1, 0, 0), 0.066, 0.016, 1.6))
for s in (-1, 1):
    n = "L" if s < 0 else "R"
    add("chest", "belt", 0.004, ring((s * 0.145, 0.88, -0.12), (1, 0, s * 0.12), 0.2, 0.02, 1.7))
    # arms with fur cuffs, mittened hands
    add("arm" + n, "coat", 0.045, limb((s * 0.2, 0.975, 0), (s * 0.33, 0.77, 0.02), 0.088, 0.088))
    add("fore" + n, "coat", 0.04, limb((s * 0.33, 0.77, 0.02), (s * 0.345, 0.63, 0.06), 0.088, 0.095))
    add("fore" + n, "fur", 0.01, ring((s * 0.348, 0.605, 0.066), (s * 0.05, -1, 0.25), 0.068, 0.036))
    add("fore" + n, "skin", 0.02, ball((s * 0.35, 0.535, 0.085), (0.066, 0.078, 0.08)))
    add("fore" + n, "skin", 0.03, limb((s * 0.31, 0.55, 0.12), (s * 0.285, 0.515, 0.16), 0.031, 0.026))
    for j in (-1, 0, 1): add("fore" + n, "skin", 0.02, limb((s * 0.352, 0.5, 0.09 + j * 0.042), (s * 0.335, 0.462, 0.1 + j * 0.04), 0.03, 0.026))
    # trousers and boots
    add("leg" + n, "trouser", 0.03, limb((s * 0.125, 0.46, 0), (s * 0.14, 0.27, 0), 0.11, 0.095))
    add("foot" + n, "boot", 0.02, limb((s * 0.14, 0.26, 0), (s * 0.145, 0.12, 0), 0.1, 0.1))
    add("foot" + n, "cuff", 0.008, ring((s * 0.14, 0.27, 0), (0, 1, 0), 0.09, 0.034, 1.3))
    add("foot" + n, "boot", 0.05, ball((s * 0.155, 0.095, 0.085), (0.112, 0.092, 0.165)))
    add("foot" + n, "sole", 0.004, block((s * 0.153, 0.028, 0.05), (0.118, 0.028, 0.2), 0.026))
    # head
    add("head", "skin", 0.05, ball((s * 0.17, 1.285, 0.13), (0.17, 0.15, 0.17)))
    add("head", "skin", 0.025, ball((s * 0.355, 1.345, -0.02), (0.05, 0.085, 0.065)))
    add("head", "skin", 0.03, limb((s * 0.06, 1.505, 0.29), (s * 0.21, 1.5, 0.245), 0.04, 0.035))
add("head", "skin", 0.05, ball((0, 1.38, 0.01), (0.355, 0.335, 0.325)))
add("head", "skin", 0.05, ball((0, 1.17, 0.17), (0.11, 0.07, 0.11)))
add("head", "skin", 0.03, ball((0, 1.325, 0.352), (0.045, 0.038, 0.042)))
# hair: a cap and thick locks
add("head", "hair", 0.03, ball((0, 1.42, -0.065), (0.375, 0.345, 0.325)))
def lock(x, *q):
    for a, b in zip(q, q[1:]): add("head", "hair", 0.022, limb((x * a[0], a[1], a[2]), (x * b[0], b[1], b[2]), a[3], b[3]))
for s in (-1, 1):
    lock(s, (0.33, 1.52, 0.06, 0.08), (0.365, 1.4, 0.08, 0.055), (0.35, 1.3, 0.105, 0.016))
    lock(s, (0.3, 1.33, -0.17, 0.1), (0.33, 1.2, -0.17, 0.07), (0.38, 1.13, -0.16, 0.018))
    lock(s, (0.14, 1.27, -0.3, 0.11), (0.17, 1.14, -0.3, 0.075), (0.23, 1.075, -0.31, 0.018))
lock(1, (0, 1.24, -0.32, 0.1), (0.02, 1.12, -0.32, 0.07), (-0.03, 1.05, -0.35, 0.018))
lock(1, (-0.04, 1.67, 0.18, 0.075), (-0.16, 1.655, 0.28, 0.072), (-0.265, 1.545, 0.262, 0.018))
lock(1, (0.0, 1.675, 0.18, 0.075), (-0.03, 1.665, 0.315, 0.066), (-0.12, 1.575, 0.348, 0.016))
lock(1, (0.06, 1.67, 0.18, 0.075), (0.13, 1.665, 0.3, 0.072), (0.07, 1.572, 0.35, 0.016))
lock(1, (0.12, 1.65, 0.16, 0.075), (0.235, 1.63, 0.235, 0.068), (0.275, 1.52, 0.255, 0.016))

FLAT = {"coat": COAT, "fur": FUR, "belt": STRAP, "scarf": SCARF, "pack": PACK, "flap": FLAP, "map": MAP, "trouser": TROUSER, "boot": BOOT, "cuff": rgb("#b98454"), "sole": SOLE, "hair": HAIR, "skin": SKIN}
class Explorer(Sculpt):
    borders = list(FLAT)
    def stripe(self, p):
        x, y, z = p.T
        return np.where(y < 0.945, np.sin(y * 62 + 0.4), np.sin(np.arctan2(x, z) * 7 + y * 14)) - 0.45
    def label(self, p):
        l = super().label(p); l[(l == self.borders.index("scarf")) & (self.stripe(p) > 0)] = 99
        return l
    def carve(self, p, d):
        # wool: small bumps on the fur, soft folds down the coat
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        a = np.arctan2(x, z)
        d = d + 0.007 * np.cos(a * 9) * sm(0.66, 0.46, y) * sm(0.4, 0.47, y) * (np.hypot(x, z) > 0.18)
        return d
    def colour(self, p, near):
        x, y, z = p.T; a = np.arctan2(x, z)
        names = list(FLAT); d = np.stack([near(k) for k in names], 1); g = d.argmin(1)
        c = np.stack([FLAT[k] for k in names])[g]; at = lambda k: g == names.index(k)
        coat = at("coat"); c[coat] = mix(np.broadcast_to(SHADE, p.shape), COAT, sm(0.42, 0.75, y))[coat]
        fur = at("fur"); c[fur] = (FUR * (1 - 0.07 * (np.sin(a * 26 + y * 40) > 0.2)[:, None]))[fur]
        c[at("scarf") & (self.stripe(p) > 0)] = STRIPE
        hair = at("hair"); c[hair] = mix(np.broadcast_to(HAIR, p.shape), CURL, 0.75 * sm(0.2, 1, np.sin(a * 17 + y * 9)) * sm(1.2, 1.6, y))[hair]
        skin = at("skin")
        for s in (-1, 1):
            c = np.where(skin[:, None], mix(c, BLUSH, 0.7 * (1 - sm(0.02, 0.075, np.linalg.norm((p - A(s * 0.215, 1.268, 0.265)) / A(1, 0.75, 1), axis=1)))), c)
            c = np.where(skin[:, None], mix(c, ROSE, 0.6 * (1 - sm(0.02, 0.045, np.linalg.norm(p - A(s * 0.385, 1.345, 0.02), axis=1)))), c)
        c = np.where(skin[:, None], mix(c, ROSE, 0.45 * (1 - sm(0.02, 0.05, np.linalg.norm(p - A(0, 1.318, 0.385), axis=1)))), c)
        roll = at("map") & (np.abs(x) > 0.235); r = np.hypot(y - 1.115, z + 0.33); c[roll & (np.sin(r * 200) > 0.2)] = rgb("#c9a566")
        return c
    def hide(self, p, near):
        g = np.stack([near(k) for k in FLAT], 1).argmin(1)
        made = {"coat": CLOTH, "scarf": CLOTH, "trouser": CLOTH, "belt": LEATHER, "pack": LEATHER, "flap": LEATHER, "boot": LEATHER, "cuff": LEATHER, "sole": LEATHER}
        return np.array([made.get(k, 0) for k in FLAT])[g]

M = Explorer("explorer", BONES, 7000, step=0.0092, low=(-0.5, -0.03, -0.54), high=(0.5, 1.85, 0.46), reach=0.03, symmetric=False)
for v in VOL: M.add(*v)
M.info["lidOpen"] = 142

def face():
    pupil, white = rgb("#1f1638"), rgb("#fffaf2")
    iris = lambda y: rgb("#6b3d22") * (0.5 + y / 2) + rgb("#c98242") * (0.5 - y / 2)
    looks = [(0.06, pupil), (15, pupil), (28, pupil), (28, iris), (43, iris), (43, rgb("#4a2a1a")), (47, rgb("#4a2a1a")), (47, white), (60, white), (80, white), (100, white)]
    for s in (-1, 1):
        M.eye(s, (s * 0.135, 1.385, 0.235), 0.108, (s * 0.06, 0.1, 1), looks, SKIN * 0.94, 142, seg=28, line=0.006)
        t = np.linspace(0, 1, 9); x = s * (0.055 + 0.17 * t); y = 1.522 + 0.05 * np.sin(np.pi * (0.25 + 0.65 * t)) - 0.02
        q = M.front(x, y); n = M.slope(q); v, m, f = tube(q + n * 0.004, 0.016 * np.sin(np.pi * (0.18 + 0.7 * t)), 7); M.emit(v, m, HAIR, SOFT, M.one("head", len(v)), f)
    M.grin(0.085, 1.243, 3.2, 0.0075, 0.07, colour=rgb("#a3533f"), fill="#7a2338")

def things():
    # buckle and buttons
    c, n = (0, 0.655, 0.292), (0, 0, 1)
    sq = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]]) * A(0.055, 0.048)
    for a, b in zip(sq, np.roll(sq, -1, 0)):
        v, m, f = tube([(a[0], c[1] + a[1], c[2]), (b[0], c[1] + b[1], c[2])], 0.013, 7, (0.3, 0.2, 1)); M.emit(v, m, GOLD, METAL, M.one("body", len(v)), f)
    for y in (0.75, 0.84): M.close(M.front(A(0), A(y))[0], 0.02, GOLD, "chest")
    M.close((0, 0.905, -0.47), 0.026, GOLD, "chest", axis=(0, 0, -1))
    # the hat sits far back, so his face is seen from above; its brim waves a little
    dark, band = FELT * 0.8, rgb("#ffb547")
    def hat(v):
        x, y, z = v.T.copy(); a = np.arctan2(x, z); r = np.hypot(x, z)
        y = y + sm(0.27, 0.5, r) * (0.035 * np.cos(2 * a) * -1 + 0.03 * np.sin(a * 3 + 0.7) + 0.02)
        y = y - 0.075 * np.exp(-((x / 0.05) ** 2)) * sm(1.7, 1.8, y) * sm(0.24, 0.1, np.abs(z - 0.02)) # the dent
        pinch = 1 - 0.14 * sm(1.66, 1.82, y) * sm(0, 0.2, z); x = x * pinch
        v = np.stack([x, y - 1.5, z], 1); t = -0.42; R = np.array([[1, 0, 0], [0, np.cos(t), -np.sin(t)], [0, np.sin(t), np.cos(t)]])
        return v @ R.T + A(0, 1.55, -0.07)
    P = [(0.0, 1.52, dark), (0.3, 1.52, dark), (0.42, 1.525, dark), (0.51, 1.545, dark), (0.528, 1.56, FELT), (0.515, 1.575, FELT), (0.42, 1.562, FELT), (0.32, 1.565, FELT), (0.3, 1.578, FELT), (0.3, 1.578, band), (0.313, 1.585, band), (0.311, 1.65, band), (0.3, 1.658, band), (0.294, 1.658, FELT), (0.288, 1.72, FELT), (0.27, 1.79, FELT), (0.235, 1.828, FELT), (0.18, 1.84, FELT), (0.09, 1.838, FELT), (0.0, 1.836, FELT)]
    v, _, col, f = lathe(P, 34, hat)
    f = np.asarray(f); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros_like(v)
    for k in range(3): np.add.at(n, f[:, k], fn)
    if n[12 * 34 + 5] @ (v[12 * 34 + 5] - A(0, v[12 * 34 + 5, 1], -0.1)) < 0: f, n = f[:, ::-1], -n
    n[np.linalg.norm(n, axis=1) < 1e-12] = (0, 1, 0)
    M.emit(v, n, col, SOFT + LEATHER, M.one("head", len(v)), f)
    # a feather
    a, b, q = A(0.3, 1.66, -0.1), A(0.37, 1.86, -0.17), A(0.33, 2.03, -0.33)
    t = np.linspace(0, 1, 9)[:, None]; mid = a * (1 - t) ** 2 + b * 2 * t * (1 - t) + q * t ** 2; side = A(0.15, 0.55, 0.8) / 0.98
    w = 0.062 * np.sin(np.pi * np.clip(0.06 + t ** 0.8 * 0.94, 0, 1)) + 0.003
    G = np.stack([mid + side * w * u + A(-1, 0.1, 0) * 0.25 * w * (1 - u * u) for u in (-1, -0.5, 0, 0.5, 1)], 1)
    col = np.broadcast_to(FEATHER, (9, 5, 3)).copy(); col[:, 2] = rgb("#ffd9a8"); col[6:] = col[6:] * 0.5 + rgb("#ffd35c") * 0.5
    M.sheet(G, col, SOFT, M.one("feather", 45), 0.004)

def cape():
    """The climber's prize. The game shrinks it to nothing until it is his."""
    i, u = np.meshgrid(np.linspace(0, 1, 14), np.linspace(-1, 1, 21), indexing="ij")
    fold = np.cos(u * 10.5) * sm(0.1, 1, i)
    x = u * (0.22 + 0.23 * i ** 0.8) * (1 + 0.03 * fold)
    y = 1.175 - 0.86 * i + 0.03 * fold * i
    z = -0.36 - 0.15 * sm(0, 0.14, i) - 0.08 * i + 0.13 * np.abs(u) ** 2.4 + 0.035 * fold
    hem = i > 0.9; col = mix(np.broadcast_to(rgb("#a82a50"), (14 * 21, 3)), rgb("#dd4468"), 0.5 + 0.5 * fold.ravel()); col[hem.ravel()] = GOLD
    w = np.zeros((14 * 21, len(BONES)), np.float32); t = sm(0.25, 0.75, i).ravel(); w[:, M.ID["cape1"]] = t; w[:, M.ID["cape0"]] = 1 - t
    M.sheet(np.stack([x, y, z], -1).astype(np.float32), col.reshape(14, 21, 3), SOFT + CLOTH, w, 0.006)

if __name__ == "__main__":
    M.body(); face(); things(); cape(); M.save()
