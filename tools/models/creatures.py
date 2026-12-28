"""Sculpts the living things that are made at the forge: python creatures.py frog
(or rabbit, cat, crocodile, baby). Their skin is white here, and the game dyes it, because
a riddle can ask for a red frog. They stand still. How to run it: see clay.py."""
import sys
from clay import *

DYE = 16  # added to the kind of a point that takes the colour
WHITE, CREAM, PINK, DARK = rgb("#f6f3f6"), rgb("#fff1d0"), rgb("#ffaebb"), rgb("#2c1f55")
SKIN, BLUE, PALE = rgb("#f6c7a2"), rgb("#8cc8ff"), rgb("#e8f5ff")
COLOURS = {"dye": WHITE, "shade": WHITE * 0.72, "cream": CREAM, "pink": PINK, "dark": DARK, "skin": SKIN, "blue": BLUE, "pale": PALE, "hair": rgb("#a8693c"), "light": rgb("#d8f0b0")}

class Creature(Sculpt):
    paints = []  # (group, centre, radii): soft spots painted on
    inside = []  # (centre, normal, radius): the pink of an ear
    cuts = []
    def label(self, p):
        l = super().label(p)
        for c, n, r in self.inside:
            q = p - A(*c); n = A(*n) / np.linalg.norm(n); h = q @ n; f = q - h[:, None] * n
            l[(l == self.borders.index("dye")) & (np.linalg.norm(f / A(*r), axis=1) < 1) & (h > 0) & (h < 0.2)] = 99
        return l
    def carve(self, p, d):
        for f, k in self.cuts: d = -smin(-d, f(p), k)
        return d
    def colour(self, p, near):
        l = self.label(p); c = np.stack([COLOURS[b] for b in self.borders] + [PINK])[np.minimum(l, len(self.borders))]
        for g, at, r in self.paints: c = mix(c, COLOURS[g], 0.75 * (1 - sm(0.55, 1, np.linalg.norm((p - A(*at)) / A(*r), axis=1))))
        return c * (0.88 + 0.12 * sm(0, 0.6, p[:, 1]))[:, None]
    def kind(self, p, near):
        l = self.label(p); k = np.full(len(p), SOFT)
        for g in ("dye", "shade"):
            if g in self.borders: k[l == self.borders.index(g)] += DYE
        for g, at, r in self.paints: k[np.linalg.norm((p - A(*at)) / A(*r), axis=1) < 0.8] = SOFT
        return k

def make(name, base, borders, low, high, tris, step=0.017):
    M = Creature(name, [("body", None, (0, 0, 0))], tris, step=step, low=low, high=high, reach=0.05, unit=1.4)
    M.borders = borders; M.info["base"] = base
    return M, lambda group, k, f: M.add("body", group, k, f)
look = lambda iris: [(0.06, DARK), (20, DARK), (32, DARK), (32, iris), (46, iris), (46, iris * 0.6), (50, iris * 0.6), (50, rgb("#fffaf2")), (75, rgb("#fffaf2")), (100, rgb("#fffaf2")), (125, rgb("#d9cfe8"))]
def smile(M, half, y, curve, r, z0, colour=DARK, x0=0):
    x = np.linspace(-half, half, 21); p = M.front(x + x0, y + curve * x * x, z0); n = M.slope(p)
    v, m, f = tube(p + n * 0.003, r * np.sqrt(np.clip(1.08 - (x / half) ** 2, 0.1, 1)), 6); M.emit(v, m, colour, SOFT, M.one("body", len(v)), f)
def lash(M, s, c, r):  # a dark line over an eye
    t = np.linspace(-1.15, 1.15, 13); p = A(*c) + np.stack([np.sin(t) * r * 1.03, np.cos(t) * r * 1.03, np.full(13, r * 0.18)], 1)
    v, m, f = tube(p, 0.013 * np.cos(t * 0.95) + 0.006, 6); M.emit(v, m, DARK, SOFT, M.one("body", len(v)), f)

def frog():
    M, add = make("frog", "#58b85a", ["dye", "light", "shade"], (-0.95, -0.03, -0.7), (0.95, 1.3, 0.85), 2300)
    add("dye", 0.14, ball((0, 0.42, -0.08), (0.52, 0.38, 0.5))); add("dye", 0.14, ball((0, 0.66, 0.12), (0.5, 0.32, 0.42)))
    add("light", 0.04, ball((0, 0.4, 0.16), (0.42, 0.36, 0.36)))
    for s in (-1, 1):
        add("dye", 0.08, ball((s * 0.29, 0.95, 0.14), (0.2, 0.2, 0.19)))
        add("dye", 0.08, limb((s * 0.5, 0.3, -0.25), (s * 0.62, 0.36, 0.08), 0.24, 0.17)); add("shade", 0.03, ball((s * 0.66, 0.06, 0.2), (0.14, 0.06, 0.24)))
        add("dye", 0.06, limb((s * 0.36, 0.38, 0.3), (s * 0.4, 0.08, 0.42), 0.1, 0.075))
        for j in (-1, 0, 1):
            add("shade", 0.025, limb((s * 0.4, 0.05, 0.44), (s * 0.4 + j * 0.11, 0.045, 0.58 - abs(j) * 0.03), 0.045, 0.05)); add("shade", 0.025, limb((s * 0.67, 0.05, 0.3), (s * 0.7 + j * 0.12, 0.045, 0.5 - abs(j) * 0.04), 0.045, 0.05))
    M.paints = [("shade", (x, y, z), (r, r, r)) for x, y, z, r in ((0.2, 0.82, -0.3, 0.12), (-0.16, 0.76, -0.42, 0.15), (0.02, 0.98, -0.1, 0.09), (0.42, 0.62, -0.32, 0.11), (-0.44, 0.66, -0.2, 0.1))]
    M.cuts = [(ball((s * 0.07, 0.79, 0.53), (0.018, 0.022, 0.03)), 0.015) for s in (-1, 1)]
    M.body()
    for s in (-1, 1): M.eye(s, (s * 0.29, 0.98, 0.21), 0.165, (s * 0.12, 0.15, 1), look(rgb("#ffcf4a")), None, bone="body", seg=20); lash(M, s, (s * 0.29, 0.98, 0.21), 0.165)
    smile(M, 0.32, 0.56, 0.75, 0.016, 0.8)
    return M

def rabbit():
    M, add = make("rabbit", "#efe8f6", ["dye", "cream", "pink"], (-0.6, -0.03, -0.62), (0.6, 2.0, 0.62), 2500)
    add("dye", 0.14, ball((0, 0.42, -0.06), (0.4, 0.42, 0.42))); add("dye", 0.12, ball((0, 0.68, 0.04), (0.27, 0.3, 0.26)))
    add("cream", 0.04, ball((0, 0.42, 0.13), (0.27, 0.33, 0.27)))
    add("dye", 0.08, ball((0, 1.05, 0.08), (0.36, 0.32, 0.33))); add("cream", 0.06, ball((0, 0.12 + 0.18, -0.5), (0.13, 0.13, 0.12)))
    add("pink", 0.01, ball((0, 1.03, 0.425), (0.045, 0.034, 0.03)))
    for s in (-1, 1):
        add("dye", 0.05, ball((s * 0.08, 0.95, 0.35), (0.11, 0.09, 0.1)))
        N = (s * 0.25, 0.1, 1)
        add("dye", 0.05, limb((s * 0.15, 1.3, 0.02), (s * 0.23, 1.62, -0.02), 0.085, 0.13, (N, 0.42))); add("dye", 0.03, limb((s * 0.23, 1.62, -0.02), (s * 0.29, 1.86, -0.05), 0.13, 0.05, (N, 0.42)))
        add("dye", 0.08, ball((s * 0.3, 0.24, 0.0), (0.2, 0.24, 0.27))); add("dye", 0.05, ball((s * 0.24, 0.075, 0.28), (0.12, 0.075, 0.23)))
        add("dye", 0.05, limb((s * 0.24, 0.66, 0.16), (s * 0.12, 0.5, 0.36), 0.085, 0.07))
    M.inside = [((s * 0.225, 1.6, -0.02), (s * 0.25, 0.1, 1), (0.075, 0.23, 0.2)) for s in (-1, 1)]
    M.paints = [("pink", (s * 0.23, 0.95, 0.3), (0.1, 0.075, 0.12)) for s in (-1, 1)]
    M.body()
    for s in (-1, 1): M.eye(s, (s * 0.15, 1.12, 0.29), 0.1, (s * 0.22, 0.1, 1), look(rgb("#a8693c")), None, bone="body", seg=20); lash(M, s, (s * 0.15, 1.12, 0.29), 0.1)
    for s in (-1, 1): smile(M, 0.055, 0.945, 9, 0.011, 0.62, x0=s * 0.052)
    v, m, f = tube([(0, 0.955, 0.43), (0, 0.93, 0.435), (0, 0.9, 0.42)], [0.03, 0.032, 0.026], 8, (0.2, 0.1, 1)); M.emit(v, m, rgb("#fffdf6"), PAINT, M.one("body", len(v)), f)
    return M

def cat():
    M, add = make("cat", "#7a6f95", ["dye", "cream", "pink", "shade"], (-0.6, -0.03, -0.75), (0.95, 1.65, 0.62), 2600)
    add("dye", 0.14, ball((0, 0.36, -0.12), (0.36, 0.37, 0.38))); add("dye", 0.12, ball((0, 0.62, 0.04), (0.25, 0.32, 0.24)))
    add("cream", 0.04, ball((0, 0.62, 0.13), (0.16, 0.22, 0.19)))
    add("dye", 0.08, ball((0, 1.06, 0.1), (0.4, 0.32, 0.32)))
    add("pink", 0.01, ball((0, 1.02, 0.44), (0.04, 0.03, 0.03)))
    for s in (-1, 1):
        add("cream", 0.04, ball((s * 0.075, 0.95, 0.37), (0.105, 0.08, 0.085)))
        add("dye", 0.05, limb((s * 0.23, 1.26, 0.05), (s * 0.33, 1.52, 0.02), 0.16, 0.025, ((s * 0.25, 0, 1), 0.5)))
        add("dye", 0.07, limb((s * 0.15, 0.55, 0.16), (s * 0.15, 0.16, 0.27), 0.11, 0.09)); add("cream", 0.03, ball((s * 0.15, 0.07, 0.33), (0.1, 0.07, 0.13)))
        add("dye", 0.08, ball((s * 0.3, 0.2, 0.0), (0.16, 0.2, 0.26))); add("cream", 0.03, ball((s * 0.35, 0.06, 0.24), (0.085, 0.06, 0.12)))
    T = [(0.12, 0.12, -0.42, 0.09), (0.45, 0.1, -0.42, 0.085), (0.68, 0.24, -0.3, 0.08), (0.74, 0.5, -0.24, 0.078), (0.66, 0.74, -0.26, 0.075), (0.72, 0.92, -0.28, 0.05)]
    for i, (a, b) in enumerate(zip(T, T[1:])): add("shade" if i == 4 else "dye", 0.03, limb(a[:3], b[:3], a[3], b[3]))
    M.symmetric = False
    M.inside = [((s * 0.27, 1.36, 0.04), (s * 0.25, 0, 1), (0.075, 0.11, 0.2)) for s in (-1, 1)]
    M.paints = [("shade", (x, y, z), r) for x, y, z, r in ((0, 1.4, 0.12, (0.035, 0.2, 0.25)), (0.12, 1.38, 0.1, (0.035, 0.18, 0.2)), (-0.12, 1.38, 0.1, (0.035, 0.18, 0.2)), (0, 0.72, -0.4, (0.4, 0.05, 0.3)), (0, 0.52, -0.5, (0.4, 0.05, 0.3)), (0, 0.32, -0.5, (0.4, 0.05, 0.3)))]
    M.body()
    for s in (-1, 1):
        M.eye(s, (s * 0.17, 1.12, 0.32), 0.105, (s * 0.2, 0.1, 1), look(rgb("#ffd35c")), None, bone="body", seg=20); lash(M, s, (s * 0.17, 1.12, 0.32), 0.105)
        smile(M, 0.055, 0.94, 9, 0.011, 0.62, x0=s * 0.052)
        for j in (-1, 0, 1): a = A(s * 0.14, 0.96 + j * 0.02, 0.4); v, m, f = tube([a, a + A(s * 0.17, 0.02 + j * 0.03, -0.02), a + A(s * 0.31, j * 0.07, -0.08)], [0.007, 0.006, 0.002], 4, (0, 0.3, 1)); M.emit(v, m, rgb("#fffaf2"), SOFT, M.one("body", len(v)), f)
    return M

def crocodile():
    # looks to +x, like the old one; sculpted along z and turned at the end
    M, add = make("crocodile", "#4fa35a", ["dye", "light", "shade", "pale", "pink"], (-0.6, -0.03, -1.6), (0.6, 1.1, 1.5), 3000, step=0.02)
    add("dye", 0.14, ball((0, 0.4, -0.2), (0.38, 0.28, 0.58))); add("light", 0.03, ball((0, 0.33, -0.15), (0.32, 0.26, 0.55)))
    T = [(0, 0.38, -0.6, 0.23), (0, 0.32, -0.95, 0.15), (0.0, 0.28, -1.25, 0.09), (0, 0.3, -1.5, 0.035)]
    for a, b in zip(T, T[1:]): add("dye", 0.08, limb(a[:3], b[:3], a[3], b[3]))
    add("dye", 0.12, ball((0, 0.52, 0.42), (0.32, 0.25, 0.32)))
    add("dye", 0.08, block((0, 0.58, 0.95), (0.2, 0.085, 0.42), 0.085, (-0.09, 0, 0))); add("dye", 0.06, block((0, 0.35, 0.88), (0.18, 0.065, 0.42), 0.06, (0.12, 0, 0)))
    add("pink", 0.02, ball((0, 0.43, 0.86), (0.13, 0.05, 0.34)))
    for s in (-1, 1):
        add("dye", 0.05, ball((s * 0.17, 0.77, 0.42), (0.13, 0.13, 0.13))); add("dye", 0.05, ball((s * 0.08, 0.7, 1.31), 0.065))
        for z in (0.12, -0.5): add("dye", 0.07, limb((s * 0.3, 0.32, z), (s * 0.42, 0.1, z + 0.06), 0.14, 0.09)); add("shade", 0.03, ball((s * 0.45, 0.055, z + 0.13), (0.12, 0.055, 0.15)))
        for z in (0.72, 0.9, 1.08, 1.24): add("pale", 0.006, limb((s * 0.165, 0.5 - (z - 0.7) * -0.05, z), (s * 0.165, 0.43 - (z - 0.7) * -0.05, z), 0.035, 0.008))
        for z in (0.81, 0.99, 1.16): add("pale", 0.006, limb((s * 0.15, 0.39 - (z - 0.7) * 0.09, z), (s * 0.15, 0.465 - (z - 0.7) * 0.06, z), 0.033, 0.008))
    for i, z in enumerate((0.1, -0.12, -0.34, -0.56, -0.78, -0.98, -1.16)):
        y = 0.66 - max(0, -z - 0.3) * 0.36; add("shade", 0.02, limb((0, y - 0.04, z), (0, y + 0.1 - i * 0.008, z - 0.07), 0.075, 0.018, ((1, 0, 0), 0.6)))
    M.body()
    for s in (-1, 1): M.eye(s, (s * 0.175, 0.8, 0.48), 0.11, (s * 0.35, 0.15, 1), look(rgb("#ffcf4a")), None, bone="body", seg=20); lash(M, s, (s * 0.175, 0.8, 0.48), 0.11)
    for i, (v, n, *r) in enumerate(M.P): M.P[i] = (np.stack([v[:, 2], v[:, 1], -v[:, 0]], 1), np.stack([n[:, 2], n[:, 1], -n[:, 0]], 1), *r)
    return M

def baby():
    M, add = make("baby", "#ffffff", ["skin", "blue", "pale", "hair"], (-0.62, -0.03, -0.5), (0.62, 1.6, 0.72), 2500)
    add("blue", 0.12, ball((0, 0.36, -0.02), (0.36, 0.34, 0.34))); add("blue", 0.1, ball((0, 0.58, 0.0), (0.26, 0.22, 0.24)))
    add("pale", 0.02, ball((0, 0.55, 0.13), (0.17, 0.14, 0.14)))
    add("skin", 0.06, ball((0, 1.05, 0.06), (0.4, 0.37, 0.36))); add("skin", 0.03, ball((0, 0.99, 0.43), (0.04, 0.035, 0.035)))
    for a, b in (((0, 1.38, 0.08, 0.06), (0.06, 1.5, 0.12, 0.045)), ((0.06, 1.5, 0.12, 0.045), (0.0, 1.55, 0.18, 0.03)), ((0.0, 1.55, 0.18, 0.03), (-0.045, 1.49, 0.19, 0.012))): add("hair", 0.012, limb(a[:3], b[:3], a[3], b[3]))
    for s in (-1, 1):
        add("skin", 0.07, ball((s * 0.18, 0.93, 0.18), (0.19, 0.16, 0.2))); add("skin", 0.03, ball((s * 0.4, 1.03, 0.02), (0.055, 0.085, 0.065)))
        add("blue", 0.05, limb((s * 0.22, 0.62, 0.02), (s * 0.42, 0.52, 0.16), 0.1, 0.085)); add("skin", 0.015, ball((s * 0.47, 0.5, 0.22), 0.08))
        add("blue", 0.06, limb((s * 0.2, 0.16, 0.08), (s * 0.27, 0.13, 0.36), 0.15, 0.12)); add("pale", 0.03, ball((s * 0.28, 0.16, 0.48), (0.105, 0.14, 0.09)))
    M.paints = []
    M.body()
    v, n, c, *_ = M.P[0]
    for s in (-1, 1): c[:] = mix(c, rgb("#f58f86"), 0.6 * (1 - sm(0.03, 0.1, np.linalg.norm(v - A(s * 0.25, 0.93, 0.32), axis=1))))
    for s in (-1, 1): M.eye(s, (s * 0.155, 1.08, 0.31), 0.105, (s * 0.1, 0.1, 1), look(rgb("#6fa8ea")), None, bone="body", seg=20); lash(M, s, (s * 0.155, 1.08, 0.31), 0.105)
    smile(M, 0.085, 0.875, 4.5, 0.012, 0.7, rgb("#b5533f"))
    return M

{"frog": frog, "rabbit": rabbit, "cat": cat, "crocodile": crocodile, "baby": baby}[sys.argv[1]]().save()
