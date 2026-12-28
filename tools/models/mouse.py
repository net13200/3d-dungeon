"""Sculpts the mouse that moves in when a room is won. Its fur is white here, and the game
dyes it in the colour of the room. How to run it: see clay.py."""
from clay import *

FUR, CREAM, PINK, NOSE = rgb("#f2eef2"), rgb("#fff1d8"), rgb("#ffb3bd"), rgb("#ff7f95")
DYE = 16  # added to the kind of a point that takes the colour
BONES = [("body", None, (0, 0.18, -0.05)), ("head", "body", (0, 0.31, 0.06)), ("tail0", "body", (0, 0.1, -0.27)), ("tail1", "tail0", (0, 0.07, -0.43)), ("tail2", "tail1", (0, 0.13, -0.58))]
for n, s in (("L", -1), ("R", 1)): BONES += [("ear" + n, "head", (s * 0.11, 0.46, 0.07)), ("hand" + n, "body", (s * 0.12, 0.19, 0.12)), ("foot" + n, "body", (s * 0.11, 0.06, 0.02)), ("lid" + n, "head", (s * 0.085, 0.385, 0.215))]

VOL = []
def add(bone, group, k, f): VOL.append((bone, group, k, f))
add("body", "fur", 0.06, ball((0, 0.2, -0.08), (0.205, 0.185, 0.225)))
add("body", "fur", 0.06, ball((0, 0.23, 0.05), (0.15, 0.15, 0.13)))
add("head", "fur", 0.05, ball((0, 0.37, 0.1), (0.185, 0.165, 0.17)))
add("head", "fur", 0.05, limb((0, 0.335, 0.2), (0, 0.325, 0.315), 0.085, 0.045))
add("head", "nose", 0.008, ball((0, 0.343, 0.352), (0.034, 0.028, 0.026)))
add("body", "cream", 0.03, ball((0, 0.17, 0.045), (0.125, 0.13, 0.145)))
for s in (-1, 1):
    n = "L" if s < 0 else "R"
    add("head", "fur", 0.03, ball((s * 0.07, 0.315, 0.24), (0.06, 0.05, 0.06)))
    N = (s * 0.18, 0.12, 1)
    add("ear" + n, "fur", 0.025, limb((s * 0.12, 0.47, 0.06), (s * 0.18, 0.56, 0.05), 0.06, 0.125, (N, 0.2)))
    add("hand" + n, "fur", 0.02, limb((s * 0.13, 0.2, 0.12), (s * 0.09, 0.155, 0.215), 0.04, 0.028))
    add("hand" + n, "pink", 0.008, ball((s * 0.085, 0.15, 0.225), 0.028))
    add("foot" + n, "fur", 0.04, ball((s * 0.13, 0.1, -0.02), (0.085, 0.1, 0.115)))
    add("foot" + n, "pink", 0.01, ball((s * 0.12, 0.025, 0.09), (0.05, 0.026, 0.085)))
T = [(0, 0.1, -0.26, 0.036), (0, 0.055, -0.38, 0.03), (0, 0.06, -0.49, 0.025), (0, 0.13, -0.59, 0.021), (0, 0.235, -0.63, 0.017), (0, 0.32, -0.59, 0.013)]
for i, (a, b) in enumerate(zip(T, T[1:])): add(f"tail{min(2, i // 2 + (i > 2))}", "pink", 0.012, limb(a[:3], b[:3], a[3], b[3]))

COLOURS = {"fur": FUR, "nose": NOSE, "cream": CREAM, "pink": PINK, "ear": PINK}
class Mouse(Sculpt):
    borders = ["fur", "nose", "cream", "pink"]
    def label(self, p):
        l = super().label(p); x, y, z = p.T
        for s in (-1, 1):  # the pink inside of the ears
            r = np.hypot(x - s * 0.176, (y - 0.553)) ; l[(l == 0) & (r < 0.088) & (y > 0.487) & ((p - A(s * 0.176, 0.553, 0.05)) @ A(s * 0.18, 0.12, 1) > 0)] = 4
        return l
    def colour(self, p, near):
        l = self.label(p); c = np.stack([COLOURS[k] for k in (*self.borders, "ear")])[l]
        return np.where((l == 0)[:, None], c * (0.86 + 0.14 * sm(0, 0.35, p[:, 1]))[:, None], c)
    def kind(self, p, near): return np.where(self.label(p) == 0, SOFT + DYE, SOFT)

M = Mouse("mouse", BONES, 3200, step=0.0062, low=(-0.36, -0.02, -0.68), high=(0.36, 0.72, 0.42), reach=0.02, unit=0.6)
for v in VOL: M.add(*v)
M.info["lidOpen"] = 168
if __name__ == "__main__":
    M.body()
    ink, brown = rgb("#1f1638"), rgb("#4a2c3a")
    before = len(M.P)
    for s in (-1, 1):
        M.eye(s, (s * 0.085, 0.39, 0.222), 0.054, (s * 0.25, 0.3, 1), [(0.06, ink), (45, ink), (75, brown), (110, brown)], FUR * 0.95, 168, seg=18, line=0.0035)
        for j in (-1, 0, 1):
            a = A(s * 0.06, 0.325 + j * 0.008, 0.3); v, m, f = tube([a, a + A(s * 0.09, 0.012 + j * 0.02, 0.0), a + A(s * 0.17, j * 0.045, -0.03)], [0.0035, 0.003, 0.001], 4, (0, 0.3, 1)); M.emit(v, m, rgb("#fffaf2"), SOFT, M.one("head", len(v)), f)
    lids = [q for q in M.P[before:] if np.allclose(q[2][0], FUR * 0.95)]
    for q in lids: q[3][:] = SOFT + DYE
    M.save()
