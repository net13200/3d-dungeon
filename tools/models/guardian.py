"""Sculpts the stone dragon that weighs the treasure in the vault. How to run it: see clay.py."""
from clay import *

ROCK, DARK, PALE, HORN, MOSS = rgb("#a79dc6"), rgb("#7f75a4"), rgb("#c4bbdd"), rgb("#e2d6bd"), rgb("#7fae7c")
BONES = [("body", None, (0, 0, 0))]
VOL = []
def add(group, k, f): VOL.append(("body", group, k, f))
add("rock", 0.25, ball((0, 0.45, -0.8), (1.75, 0.9, 0.75)))
add("rock", 0.18, ball((0, 1.28, -0.02), (1.08, 0.86, 0.88)))
add("rock", 0.2, ball((0, 0.9, 0.66), (0.8, 0.48, 0.66)))
for s in (-1, 1):
    add("rock", 0.2, ball((s * 0.6, 0.85, 0.35), (0.42, 0.42, 0.45)))
    add("rock", 0.08, ball((s * 0.27, 1.16, 1.14), 0.13))
    add("rock", 0.07, ball((s * 0.45, 1.46, 0.62), (0.25, 0.24, 0.22)))
    add("rock", 0.08, limb((s * 0.18, 1.74, 0.62), (s * 0.72, 1.76, 0.46), 0.1, 0.085))
    h = [(s * 0.62, 1.98, -0.1, 0.2), (s * 0.82, 2.3, -0.2, 0.155), (s * 0.92, 2.58, -0.42, 0.1), (s * 0.88, 2.72, -0.68, 0.04)]
    for a, b in zip(h, h[1:]): add("horn", 0.03, limb(a[:3], b[:3], a[3], b[3]))
    N = (s * 0.2, 0.3, 0.9)
    add("rock", 0.06, limb((s * 0.98, 1.5, -0.1), (s * 1.38, 1.62, -0.2), 0.15, 0.22, (N, 0.35))); add("rock", 0.06, limb((s * 1.38, 1.62, -0.2), (s * 1.78, 1.6, -0.4), 0.22, 0.04, (N, 0.35)))
    add("rock", 0.2, limb((s * 1.45, 0.45, -0.3), (s * 1.6, 0.25, 0.35), 0.38, 0.3))
    for j in (-1, 0, 1):
        add("rock", 0.05, ball((s * 1.62 + j * 0.2, 0.18, 0.62 - abs(j) * 0.06), (0.14, 0.17, 0.2)))
        add("horn", 0.015, limb((s * 1.62 + j * 0.21, 0.13, 0.76 - abs(j) * 0.06), (s * 1.62 + j * 0.22, 0.06, 0.92 - abs(j) * 0.06), 0.06, 0.02))
    # folded wings lie along the back
    for j in range(3): add("rock", 0.05, limb((s * 0.75, 1.3, -0.95), (s * (1.5 + j * 0.16), 0.95 - j * 0.3, -1.0 + j * 0.16), 0.13, 0.05))
for y, z, h in ((2.12, 0.3, 0.3), (2.14, -0.12, 0.36), (1.95, -0.55, 0.36), (1.55, -0.92, 0.34)): add("dark", 0.03, limb((0, y, z), (0, y + h * 0.85, z - h * 0.55), 0.17, 0.035, ((1, 0, 0), 0.5)))

class Guardian(Sculpt):
    borders = ["rock", "horn", "dark"]
    def carve(self, p, d):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        for s in (-1, 1): d = -smin(-d, ball((s * 0.28, 1.2, 1.27), (0.06, 0.07, 0.08))(p), 0.03)
        # a smile, chiselled from cheek to cheek
        line = np.abs(y - (0.76 + 0.32 * x * x)); d = d + 0.05 * (1 - sm(0.012, 0.045, line)) * sm(0.55, 0.75, z) * (1 - sm(0.52, 0.62, np.abs(x)))
        # worn and chipped
        d = d + 0.012 * np.sin(x * 5.1 + 1) * np.sin(y * 6.3 + z * 2) * np.sin(z * 5.7 + 2)
        return d
    def colour(self, p, near):
        x, y, z = p.T; g = self.label(p)
        c = np.stack([ROCK, HORN, DARK])[g] * (0.93 + 0.07 * np.sin(x * 7 + y * 3) * np.sin(z * 6 - y * 4))[:, None]
        r = g == 0
        c[r] = mix(c, DARK, 0.6 * (1 - sm(0.0, 0.8, y)))[r]
        c[r] = mix(c, PALE, 0.7 * (1 - sm(0.8, 1.1, np.sqrt((x / 0.85) ** 2 + ((y - 0.95) / 0.5) ** 2))) * sm(0.6, 0.9, z))[r]
        for s in (-1, 1): c = mix(c, rgb("#4e4474"), 1 - sm(0.8, 1.3, np.linalg.norm((p - A(s * 0.28, 1.2, 1.27)) / A(0.07, 0.08, 0.12), axis=1)))
        return c
    def kind(self, p, near): return np.full(len(p), STONE)

M = Guardian("guardian", BONES, 7000, step=0.0185, low=(-2.25, -0.03, -1.7), high=(2.25, 2.95, 1.5), reach=0.1, unit=2)
for v in VOL: M.add(*v)
if __name__ == "__main__":
    M.body()
    # moss, lying on what looks up
    v, n, c, *_ = M.P[0]; up = sm(0.62, 0.86, n[:, 1]) * sm(0.15, 0.5, np.sin(v[:, 0] * 3.3 + 0.8) * np.sin(v[:, 2] * 4.1 + 0.4) + 0.25 * np.sin(v[:, 0] * 11 + v[:, 2] * 9)) * sm(0.3, 0.6, v[:, 1])
    c[:] = mix(c, MOSS, up * 0.75)
    # where the game draws the eyes: closed, and laughing
    t = np.linspace(0, np.pi, 13)
    for name, k in (("asleep", -1), ("happy", 1)):
        M.info[name] = [[[round(float(q), 3) for q in p] for p in (lambda q: q + M.slope(q) * 0.02)(M.front(s * 0.45 + 0.17 * np.cos(t), 1.46 + k * (0.13 * np.sin(t) - 0.05), 1.4))] for s in (-1, 1)]
    M.save()
