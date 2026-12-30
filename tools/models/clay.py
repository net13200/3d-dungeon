"""What every sculpted character shares.

  python3 -m venv v && v/bin/pip install bpy scikit-image scipy   (Python 3.13)
  v/bin/python tools/models/nitzotz.py      (or dragon, explorer, mouse, guardian)

A body is one smooth surface, melted together from simple volumes (a signed distance
field). Blender makes it light enough for a phone; the shading, colours and bone weights
are then read back from the volumes themselves. Units and axes are the game's: metres,
y up, looking to +z. The result, models/<name>.bin.txt, is read by js/models.js.
"""
import json, os
import numpy as np
from skimage.measure import marching_cubes

CLAY, METAL, WOOD, STONE, SOFT, PAINT = 0, 1, 2, 3, 4, 8
# what covers a SOFT point, added to its kind; js/hide.js draws it. (16 is the dye of the mouse.)
SCALES, WING, HORN, CLOTH, LEATHER = 32, 64, 96, 128, 160
A = lambda *v: np.array(v, np.float32)
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
linear = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda c, col, t: c * (1 - np.asarray(t)[:, None]) + col * np.asarray(t)[:, None]
INK = rgb("#3d2b73")

# ---------- volumes ----------
def ball(c, r):
    c, r = A(*c), A(*(r if hasattr(r, "__len__") else (r,) * 3))
    def f(p):
        q = p - c
        k0 = np.linalg.norm(q / r, axis=-1)
        k1 = np.linalg.norm(q / (r * r), axis=-1)
        return np.where(k1 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))
    return f
def limb(a, b, ra, rb, flat=None):
    """A round cone from a to b; flat: (axis, factor) makes it thin along that axis."""
    a, b = A(*a), A(*b)
    ax = b - a
    L2 = float(ax @ ax)
    def f(p):
        q = p - a
        t = np.clip((q @ ax) / L2, 0, 1)
        d = q - t[..., None] * ax
        if flat is not None:
            n, k = flat
            n = A(*n) / np.linalg.norm(n)
            d = d + (d @ n)[..., None] * n * (1 / k - 1)
        return np.linalg.norm(d, axis=-1) - (ra + (rb - ra) * t)
    return f

def ring(c, axis, R, r, flat=1):
    """A torus round an axis; flat > 1 makes the band taller along the axis."""
    c, n = A(*c), A(*axis) / np.linalg.norm(axis)
    def f(p):
        q = p - c; h = q @ n; o = np.linalg.norm(q - h[..., None] * n, axis=-1) - R
        return np.hypot(o, h / flat) - r
    return f
def block(c, half, r, turn=(0, 0, 0)):
    """A box with round edges, turned round x, y, z."""
    c, b = A(*c), A(*half) - r
    x, y, z = turn; X = np.array([[1, 0, 0], [0, np.cos(x), -np.sin(x)], [0, np.sin(x), np.cos(x)]]); Y = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]]); Z = np.array([[np.cos(z), -np.sin(z), 0], [np.sin(z), np.cos(z), 0], [0, 0, 1]])
    M = (X @ Y @ Z).astype(np.float32)
    def f(p):
        q = np.abs((p - c) @ M) - b
        return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
    return f


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25

class Sculpt:
    def __init__(self, name, bones, tris, step=0.0085, low=(-0.64, -0.03, -0.95), high=(0.64, 1.53, 0.56), reach=0.028, unit=1.0, symmetric=True):
        step *= float(os.environ.get("ROUGH", 1))
        self.name, self.bones, self.tris = name, bones, int(os.environ.get("TRIS", tris))
        self.step, self.low, self.high, self.reach, self.unit, self.symmetric = step, A(*low), A(*high), reach, unit, symmetric
        self.ID = {b[0]: i for i, b in enumerate(bones)}
        self.V = []  # bone, colour group, blend width, volume
        self.P = []  # vertices, normals, colours, kind, weights, faces
        self.info = {}
    def close(self, p, r, colour, bone, kind=METAL, axis=(0, 0, 1)):
        """A small knob."""
        v, m, col, f = dome(p, r, [(np.radians(a), colour) for a in (0.1, 40, 80, 110)], axis, 12); self.emit(v, m, col, kind, self.one(bone, len(v)), f)
    def add(self, bone, group, k, f): self.V.append((self.ID[bone], group, k, f))
    # A character says how it is cut and how it is painted.
    def carve(self, p, d): return d
    def colour(self, p, near): raise NotImplementedError
    def kind(self, p, near): return np.full(len(p), SOFT)
    def hide(self, p, near): return np.zeros(len(p), int)

    # Names of colour groups that meet in a sharp line, or None for soft borders.
    borders = None
    def label(self, p):
        """Which of these groups a point belongs to: the nearest."""
        return np.stack([np.min([f(p) for _, g, _, f in self.V if g in ([b] if isinstance(b, str) else b)], 0) for b in self.borders], 1).argmin(1)
    def cut(self, v, f):
        """Cuts the triangles where two colours meet, so the line is as sharp as the shape.
        Returns points, the places their colours are read at, and triangles."""
        l = self.label(v); own = dict(); V, Q, F = [*v], [*v], []
        ed = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0); ed = ed[l[ed[:, 0]] != l[ed[:, 1]]]
        a, b = v[ed[:, 0]], v[ed[:, 1]]; lo, hi = np.zeros(len(ed)), np.ones(len(ed))
        for _ in range(9):
            m = (lo + hi) / 2; here = self.label((a + (b - a) * m[:, None]).astype(np.float32)) == l[ed[:, 0]]
            lo, hi = np.where(here, m, lo), np.where(here, hi, m)
        m = np.clip((lo + hi) / 2, 0.06, 0.94)[:, None]; x = self.onto((a + (b - a) * m).astype(np.float32), 3)
        for (i, j), p, t in zip(ed, x, m[:, 0]):
            e = 0.05
            own[i, j] = len(V); V += [p, p]; Q += [p + (v[i] - p) * e / max(t, e), p + (v[j] - p) * e / max(1 - t, e)]
        side = lambda i, j: own[i, j] if i < j else own[j, i] + 1  # the crossing, in the colour of i
        for t in f:
            for _ in range(3):
                if l[t[1]] == l[t[2]]: break
                t = np.roll(t, 1)
            i, j, k = t
            if l[i] == l[j] == l[k]: F.append(t); continue
            if l[j] == l[k]: F += [(i, side(i, j), side(i, k)), (side(j, i), j, k), (side(j, i), k, side(k, i))]; continue
            # three colours: each keeps its corner
            z = len(V); mid = (v[i] + v[j] + v[k]) / 3
            for h in (i, j, k): V.append(mid); Q.append(mid + (v[h] - mid) * 0.1)
            for w, (h, g, e) in enumerate(((i, j, k), (j, k, i), (k, i, j))): F += [(h, side(h, g), z + w), (h, z + w, side(h, e))]
        return np.asarray(V, np.float32), np.asarray(Q, np.float32), np.asarray(F)
    def field(self, p):
        d = None
        for _, _, k, f in self.V:
            q = f(p)
            d = q if d is None else smin(d, q, k)
        return self.carve(p, d)
    def rise(self, p, e=0.0015):
        e = e * self.unit
        return np.stack([self.field(p + e * np.eye(3, dtype=np.float32)[i]) - self.field(p - e * np.eye(3, dtype=np.float32)[i]) for i in range(3)], -1) / (2 * e)
    def slope(self, p, e=0.0015):
        g = self.rise(p, e)
        return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)
    def onto(self, p, n=6):
        for _ in range(n):
            g = self.rise(p)
            q = self.field(p)[:, None] * g / np.maximum((g * g).sum(-1, keepdims=True), 0.05)
            l = np.linalg.norm(q, axis=1, keepdims=True)
            p = p - (q * np.minimum(1, 0.01 * self.unit / np.maximum(l, 1e-9))).astype(np.float32)
        return p
    def paint(self, p):
        """Colour, kind and bone weights of points on the body."""
        ds = np.stack([f(p) for *_, f in self.V], -1)
        g = [x[1] for x in self.V]
        near = lambda *names: ds[:, [i for i, q in enumerate(g) if q in names]].min(1)
        c = self.colour(p, near)
        # every volume pulls the skin around it
        k = np.exp(-np.maximum(ds - ds.min(1, keepdims=True), 0) / self.reach)
        W = np.zeros((len(p), len(self.bones)), np.float32)
        for i, q in enumerate(self.V): W[:, q[0]] = np.maximum(W[:, q[0]], k[:, i])
        return np.clip(c, 0, 1), self.kind(p, near) + self.hide(p, near), W
    def shade(self, p, n, strength=0.95, floor=0.42):
        """Soft darkness where shapes meet."""
        o = np.zeros(len(p))
        for i, h in enumerate((0.015, 0.035, 0.07, 0.12)):
            h *= self.unit
            o += np.clip(h - self.field(p + n * h), 0, None) / h * (0.36, 0.3, 0.2, 0.14)[i]
        return np.clip(1 - o * strength, floor, 1)
    def body(self):
        ax = [np.arange(self.low[i], self.high[i], self.step, np.float32) for i in range(3)]
        d = np.concatenate([self.field(np.stack(np.meshgrid(x, ax[1], ax[2], indexing="ij"), -1)) for x in np.array_split(ax[0], 12)])
        v, f, _, _ = marching_cubes(d, 0, spacing=(self.step,) * 3)
        v = (v + self.low).astype(np.float32)
        # what must stay fine: borders between colours, and small shapes
        c, _, _ = self.paint(v)
        e = np.abs(c[f] - c[np.roll(f, 1, 1)]).sum(-1).max(1)
        if self.borders is not None: l = self.label(v); e[np.ptp(l[f], 1) > 0] = 0  # these are cut exactly below
        keep = np.zeros(len(v)); np.maximum.at(keep, f.ravel(), np.repeat(np.clip(e * 4.5, 0, 1), 3))
        v, f = lighter(v, f, keep, self.tris, self.symmetric)
        v = self.onto(v)
        n = self.slope(v)
        fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
        if (np.einsum("ij,ij->i", fn, n[f[:, 0]]) > 0).mean() < 0.5: f = f[:, ::-1]
        q = v
        if self.borders is not None: v, q, f = self.cut(v, f); n = self.slope(v)
        c, k, W = self.paint(q)
        c = c * self.shade(v, n)[:, None] ** np.array([0.9, 1.1, 0.75])
        self.P.append((v, n, c, k, W, f)); print("body", len(v), "points", len(f), "triangles")
    def one(self, bone, n): W = np.zeros((n, len(self.bones)), np.float32); W[:, self.ID[bone]] = 1; return W
    def emit(self, v, n, c, kind, W, f):
        v, n = np.asarray(v, np.float32), np.asarray(n, np.float32)
        self.P.append((v, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9), np.broadcast_to(np.asarray(c, np.float32), v.shape).copy(), np.full(len(v), kind), W, np.asarray(f, np.int64)))
    def front(self, x, y, z0=0.56):
        """The point of the face in front of (x, y)."""
        p = np.stack([x, y, np.full(len(x), z0)], 1).astype(np.float32)
        for _ in range(60): p[:, 2] -= np.clip(self.field(p), -0.01 * self.unit, 0.03 * self.unit) * 0.8
        return p
    def eye(self, side, c, r, look, looks, lid, open_=150, bone="head", seg=32, line=0.0065):
        """A painted ball, two sparkles, and a lid that turns round it. looks: [(degrees, colour)]."""
        c = A(*c); n = "L" if side < 0 else "R"
        v, m, col, f = dome(c, r, [(np.radians(a), q) for a, q in looks], look, seg)
        self.emit(v, m, col, PAINT, self.one(bone, len(v)), f)
        w3 = rgb("#ffffff")
        for ox, oy, q in ((-0.25, 0.36, 0.19), (0.235, -0.265, 0.086)):
            t = A(look[0] + ox, look[1] + oy, 1); t = t / np.linalg.norm(t)
            v, m, col, f = dome(c + t * r * (1 - q * 0.8), q * r, [(0.001, w3), (0.785, w3), (1.66, w3)], t, 14)
            self.emit(v, m, col, PAINT, self.one(bone, len(v)), f)
        if lid is None: return
        v, m, col, f = dome((0, 0, 0), r * 1.055, [(np.radians(a), lid) for a in (0.1, 18, 36, 54, 70, 84, 92)], (0, 0, 1), 28)
        w = np.linspace(0, 2 * np.pi, 41)
        e, en, ef = tube(np.stack([np.cos(w) * r * 1.062, np.sin(w) * r * 1.062, np.full(41, -0.002)], 1), line, 6)
        a = -np.radians(open_); R = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
        self.emit(c + v @ R.T, m @ R.T, col, SOFT, self.one("lid" + n, len(v)), f)
        self.emit(c + e @ R.T, en @ R.T, INK, SOFT, self.one("lid" + n, len(e)), ef)
    def grin(self, half, y0, curve, r, depth, tongue_at=0.72, z0=0.56, colour=INK, fill="#6b1f45"):
        """A smile, and an open mouth under it that the bone "mouth" opens."""
        u = self.unit
        x = np.linspace(-half, half, 25); y = y0 + curve * x * x
        p = self.front(x, y, z0); n = self.slope(p)
        v, m, f = tube(p + n * 0.002 * u, r * np.sqrt(np.clip(1.08 - (x / half) ** 2, 0.1, 1)), 7); self.emit(v, m, colour, SOFT, self.one("head", len(v)), f)
        X, Y = np.meshgrid(np.linspace(-1, 1, 19), np.linspace(0, 1, 8)); q = X.ravel() * half * 0.78; t = Y.ravel()
        yy = y0 + 0.003 * u + curve * q * q - t * depth * np.sqrt(np.clip(1 - X.ravel() ** 2, 0, 1))
        p = self.front(q, yy, z0); n = self.slope(p); p = p + n * 0.005 * u
        g = sm(0.0, 0.12, 1 - ((q / (half * 0.44)) ** 2 + ((yy - y0 + depth * 0.85) / (depth * 0.42)) ** 2))[:, None]
        i = lambda a, b: a * 19 + b
        f = [k for a in range(7) for b in range(18) for k in ((i(a, b), i(a + 1, b), i(a + 1, b + 1)), (i(a, b), i(a + 1, b + 1), i(a, b + 1)))]
        self.emit(p, n, rgb(fill) * (1 - g) + rgb("#ff7d95") * g, PAINT, self.one("mouth", len(p)), f)
    def sheet(self, G, colour, kind, W, thick, back=0.95):
        """Thin cloth or skin over a grid of points [rows, columns, 3]."""
        a, b = G.shape[:2]
        N = np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1)); l = np.linalg.norm(N, axis=-1, keepdims=True)
        N = np.where(l > 1e-7, N / np.maximum(l, 1e-7), 0); mid = N.reshape(-1, 3).sum(0); N = np.where(l > 1e-7, N, mid / np.linalg.norm(mid))
        v, N = G.reshape(-1, 3), N.reshape(-1, 3); c = np.broadcast_to(colour, (a, b, 3)).reshape(-1, 3)
        i = lambda x, y: x * b + y
        f = [t for x in range(a - 1) for y in range(b - 1) for t in ((i(x, y), i(x + 1, y), i(x + 1, y + 1)), (i(x, y), i(x + 1, y + 1), i(x, y + 1)))]
        self.emit(v + N * thick, N, c, kind, W, f); self.emit(v - N * thick, -N, c * back, kind, W, [(p, r, q) for p, q, r in f])
    def save(self):
        base = 0; cols = [[] for _ in range(6)]
        for v, n, c, k, W, f in self.P:
            for l, x in zip(cols, (v, n, c, k, W, f + base)): l.append(x)
            base += len(v)
        v, n, c, k, W, f = (np.concatenate(x) for x in cols)
        f = f[np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1) > 1e-8]
        W = np.pad(W, ((0, 0), (0, max(0, 4 - W.shape[1]))))  # always four bones to a point
        top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w[w < 0.03] = 0; w /= w.sum(1, keepdims=True)
        q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
        lo, hi = v.min(0), v.max(0)
        assert len(v) < 65536
        head = json.dumps({"points": len(v), "corners": f.size, "low": [round(float(x), 5) for x in lo], "size": [round(float(x), 5) for x in hi - lo], "bones": [[b[0], self.ID[b[1]] if b[1] else -1, *[round(x, 4) for x in b[2]]] for b in self.bones], **self.info}, separators=(",", ":")).encode()
        head += b" " * (-(len(head) + 4) % 4)
        data = [np.round((v - lo) / (hi - lo) * 65535).astype("<u2"), f.astype("<u2"), np.round(n * 127).astype("i1"), np.round(linear(np.clip(c, 0, 1)) ** 0.5 * 255).astype("u1"), k.astype("u1"), top.astype("u1"), q.astype("u1")]
        OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "models", self.name + ".bin.txt")
        with open(OUT, "wb") as o:
            o.write(np.uint32(len(head)).tobytes()); o.write(head)
            for d in data:  # as steps, component by component; js/unpack.js says why
                d = d.reshape(len(d), -1); d = np.diff(d, axis=0, prepend=np.zeros((1, d.shape[1]), d.dtype)).astype(d.dtype).T
                for q in d: o.write(q.tobytes() if q.itemsize == 1 else q.copy().view("u1").reshape(-1, 2).T.tobytes())
        # checks
        a = v[f[:, 0]]; area = np.linalg.norm(np.cross(v[f[:, 1]] - a, v[f[:, 2]] - a), axis=1)
        side = np.einsum("ij,ij->i", np.cross(v[f[:, 1]] - a, v[f[:, 2]] - a), n[f].sum(1))
        print("whole", len(v), "points", len(f), "triangles", os.path.getsize(OUT) // 1024, "KB; flat:", int((area < 1e-9).sum()), "inside out:", int((side < -1e-9).sum()), "low point", round(float(lo[1]), 3))

def lighter(v, f, keep, tris, symmetric=True):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m = bpy.data.meshes.new("body"); m.from_pydata(v.tolist(), [], f.tolist())
    o = bpy.data.objects.new("body", m); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    g = o.vertex_groups.new(name="keep")
    lvl = np.round(1 - keep * 0.92, 2)
    for x in np.unique(lvl): g.add(np.where(lvl == x)[0].tolist(), float(x), "REPLACE")
    q = o.modifiers.new("lighter", "DECIMATE"); q.ratio = tris / len(f); q.vertex_group = "keep"; q.vertex_group_factor = 1.0; q.use_symmetry = symmetric; q.symmetry_axis = "X"
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
    vv = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get("co", vv)
    ff = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get("vertices", ff)
    return vv.reshape(-1, 3), ff.reshape(-1, 3)


# ---------- parts ----------
def turn_to(d):
    d = d / np.linalg.norm(d); x = np.cross((0, 1, 0), d); x /= np.linalg.norm(x); return np.stack([x, np.cross(d, x), d], 1)
def dome(center, r, rings, axis, seg=28):
    """Part of a ball round an axis. rings: (angle, colour), colours change sharply between two equal angles."""
    M = turn_to(np.asarray(axis, float)); v, c = [], []
    for a, col in rings:
        t = np.linspace(0, 2 * np.pi, seg, endpoint=False)
        d = np.stack([np.sin(a) * np.cos(t), np.sin(a) * np.sin(t), np.full(seg, np.cos(a))], 1)
        v.append(d); c.append(np.stack([col(x) if callable(col) else col for x in np.sin(t)]))
    d = np.concatenate(v) @ M.T
    f = [q for i in range(len(rings) - 1) for j in range(seg) for q in ((i * seg + j, (i + 1) * seg + j, (i + 1) * seg + (j + 1) % seg), (i * seg + j, (i + 1) * seg + (j + 1) % seg, i * seg + (j + 1) % seg))]
    f = [t for t in f if rings[t[0] // seg][0] != rings[t[1] // seg][0] or rings[t[0] // seg][0] != rings[t[2] // seg][0]]
    return np.asarray(center) + d * r, d, np.concatenate(c), f
def tube(path, r, seg=7, normal_hint=(0, 0, 1)):
    path = np.asarray(path, float); r = np.broadcast_to(r, len(path)); tan = np.gradient(path, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    v, n = [], []
    for p, t, q in zip(path, tan, r):
        a = np.cross(t, normal_hint); a /= np.linalg.norm(a); b = np.cross(t, a)
        w = np.linspace(0, 2 * np.pi, seg, endpoint=False)[:, None]; d = np.cos(w) * a + np.sin(w) * b
        v.append(p + d * q); n.append(d)
    m = len(path)
    f = [q for i in range(m - 1) for j in range(seg) for q in ((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg), (i * seg + j, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j))]
    v += [path[:1], path[-1:]]; n += [-tan[:1], tan[-1:]]
    f += [(m * seg, (j + 1) % seg, j) for j in range(seg)] + [(m * seg + 1, (m - 1) * seg + j, (m - 1) * seg + (j + 1) % seg) for j in range(seg)]
    return np.concatenate(v), np.concatenate(n), f

def lathe(points, seg=28, bend=None):
    """Turned round y: points (radius, height, colour). Equal neighbours make a sharp edge."""
    r, y = np.array([[p[0], p[1]] for p in points], float).T; m = len(points)
    dr, dy = np.zeros(m), np.zeros(m)
    for i in range(m):  # normals, not across sharp edges
        for a, b in ((i - 1, i), (i, i + 1)):
            if a >= 0 and b < m and np.hypot(r[b] - r[a], y[b] - y[a]) > 1e-7: l = np.hypot(r[b] - r[a], y[b] - y[a]); dr[i] += (r[b] - r[a]) / l; dy[i] += (y[b] - y[a]) / l
    t = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    v = np.stack([np.outer(r, np.sin(t)), np.repeat(y[:, None], seg, 1), np.outer(r, np.cos(t))], -1).reshape(-1, 3)
    n = np.stack([np.outer(dy, np.sin(t)), np.repeat(-dr[:, None], seg, 1), np.outer(dy, np.cos(t))], -1).reshape(-1, 3)
    c = np.repeat(np.stack([p[2] for p in points]), seg, 0)
    f = []
    for i in range(m - 1):
        if np.hypot(r[i + 1] - r[i], y[i + 1] - y[i]) < 1e-7: continue
        for j in range(seg):
            a, b, d, e = i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + j, (i + 1) * seg + (j + 1) % seg
            if r[i] > 1e-6: f.append((a, b, e))
            if r[i + 1] > 1e-6: f.append((a, e, d))
    if bend is not None: v = bend(v)
    return v, n, c, f
