"""Every food, lying at the origin, as large as `FOODS` in content.ts says."""

from kit import *

# ---------------------------------------------------------------- textures


def paint(n, *layers):
    """A square picture: `layers` are (distance, colour, softness), painted where the distance is under 0."""
    base = np.zeros((n, n, 3), np.float32)
    for d, color, soft in layers:
        k = np.clip(0.5 - d / soft, 0, 1)[..., None]
        base = base * (1 - k) + np.array([int(color[i : i + 2], 16) / 255 for i in (1, 3, 5)]) * k
    return base.astype(np.float32)


def plane(n):
    y, x = np.mgrid[0:n, 0:n] / n * 2 - 1
    return x.astype(np.float32), y.astype(np.float32)


def flat_uv(o, half):
    """The picture lies on it as seen from above, `half` units to each side."""
    uv = o.data.uv_layers.new()
    for l in o.data.loops:
        v = o.data.vertices[l.vertex_index].co
        uv.data[l.index].uv = (v.x / half / 2 + 0.5, v.y / half / 2 + 0.5)
    return o


# ---------------------------------------------------------------- bits


def rice(name="rice", color="#fffaf0", rough=0.38):
    m = Mat(name, color, rough, subsurface_weight=0.35, subsurface_scale=0.04)
    m.bump(m.noise(26, 3), 0.15, 0.004)
    return m


def bits(kind):
    """Makes one bit of `kind`: a function of a number, the size of its grain and how flat it lies."""
    if kind == "com":
        m = rice()
        return lambda i: ball(m, size=(0.1, 0.043, 0.042), rough=0.18, seed=i, fine=3), 0.066, 0.62
    if kind == "xoi":
        m = rice("gac", "#ff6a14", 0.24)
        return lambda i: ball(m, size=(0.088, 0.052, 0.05), rough=0.18, seed=i, fine=3), 0.066, 0.66
    if kind == "trung":
        m = Mat("egg", "#fff3dc", 0.25, subsurface_weight=0.7, subsurface_scale=0.05)
        return lambda i: ball(m, size=(0.075, 0.046, 0.046), rough=0.04, seed=i, fine=3), 0.058, 0.7
    if kind == "duong":
        m = clear_mat("sugar", "#ffffff", 0.12, 1.5, 0.1)
        white = Mat("sugar2", "#ffffff", 0.2, subsurface_weight=0.6, subsurface_scale=0.05)

        def make(i):
            r = random.Random(i)
            return box([m, white][i % 5 > 0], 0.088 * r.uniform(0.8, 1.2), 0.088, 0.088 * r.uniform(0.8, 1.1), round_=0.012, steps=2)

        return make, 0.066, 0.72
    if kind == "vun":
        m = Mat("crumb", rough=0.85)
        m.set("Base Color", m.ramp(m.noise(11, 5, 0.6), (0.35, "#b8712c"), (0.52, "#eec583"), (0.7, "#fff0cf")))
        m.bump(m.cells(26), 0.7, 0.02)
        return lambda i: ball(m, size=(0.085, 0.072, 0.062), rough=0.6, seed=i * 3 + 1, freq=1.0, fine=4), 0.076, 0.72
    if kind == "snack":
        m = Mat("puff", rough=0.6)
        m.set("Base Color", m.ramp(m.noise(9, 5, 0.6), (0.3, "#ee7a0c"), (0.5, "#ffb42a"), (0.7, "#ffe08a")))
        m.bump(m.cells(30), 0.5, 0.015)
        return lambda i: ball(m, size=(0.092, 0.07, 0.066), rough=0.6, seed=i + 9, freq=1.3, fine=4), 0.08, 0.72
    if kind == "dua":
        m = Mat("seed", rough=0.16, coat_weight=0.6)
        m.set("Base Color", m.ramp(m.noise(5, 2), (0.4, "#35070a"), (0.62, "#9c1a18")))

        def drop(v):
            k = 1 - 0.55 * max(0, v.x) ** 1.5
            return v.x, v.y * k, v.z * (0.55 + 0.45 * k)

        return lambda i: ball(m, size=(0.105, 0.066, 0.028), shape=drop, fine=4), 0.075, 0.42
    if kind == "vung":
        m = Mat("sesame", "#f4dfae", 0.4, subsurface_weight=0.2, subsurface_scale=0.03)
        dark = Mat("sesame2", "#2b2119", 0.35)

        def drop(v):
            k = 1 - 0.5 * max(0, v.x) ** 1.4
            return v.x, v.y * k, v.z * k

        return lambda i: ball(dark if i == 4 else m, size=(0.075, 0.046, 0.03), shape=drop, fine=3), 0.055, 0.5
    if kind == "ngo":
        m = Mat("corn", rough=0.22, subsurface_weight=0.35, subsurface_scale=0.05, coat_weight=0.4)
        x = m.node("ShaderNodeSeparateXYZ", 0, Vector=m.where())
        m.set("Base Color", m.ramp(m.math("ADD", m.math("MULTIPLY", x, 5.0), 0.5), (0.1, "#fff0c4"), (0.32, "#ffc01e"), (0.9, "#f79a08")))

        def wedge(v):
            k = 0.62 + 0.38 * v.x if v.x < 0 else 1 - 0.12 * v.x
            q = (abs(v.y) ** 3 + abs(v.z) ** 3 + 1e-6) ** (1 / 3)
            f = math.hypot(v.y, v.z) / q if q else 1
            return v.x, v.y * k * f, v.z * k * f

        return lambda i: ball(m, size=(0.092, 0.075, 0.05), shape=wedge, rough=0.06, seed=i, fine=4), 0.078, 0.6
    raise KeyError(kind)


BITS = ("com", "duong", "vun", "dua", "snack", "ngo", "trung", "vung", "xoi")
#: How many bits the pictures of a heap show.
STAGES = (1, 3, 6, 11, 18, 28, 42)


def heap(kind, stage):
    make, grain, flat = bits(kind)
    n = STAGES[stage]
    if n == 1:
        return make(1)
    return pile(make, n, grain * math.sqrt(n) * 0.7, grain, seed=stage + 3, flat=flat * 0.95)


# ---------------------------------------------------------------- small foods carried whole


def lac():
    m = Mat("shell", rough=0.75)
    m.set("Base Color", m.ramp(m.noise(6, 5, 0.6), (0.3, "#a86a2e"), (0.6, "#e0ab66"), (0.8, "#f3cf94")))
    m.bump(m.ramp(m.cells(16, "DISTANCE_TO_EDGE", at=m.moved(m.where(), (0.6, 1, 1))), (0.0, 1.0), (0.1, 0.3), (0.25, 0.0)), 0.55, 0.012)

    def waist(v):
        k = 0.8 + 0.2 * math.cos(v.x * 5.6 + 0.5) + 0.05 * v.x
        return v.x, v.y * k + 0.12 * v.x * v.x, v.z * k

    ball(m, (0, 0, 0.1), (0.25, 0.135, 0.12), shape=waist, rough=0.03, freq=4, fine=5)
    tube(m, [(0.24, 0.015, 0.11), (0.28, 0.025, 0.115)], 0.018, 8)


def leg(m, *pts, r=0.008):
    return tube(m, bezier(*pts, steps=6), lambda t: r * (1.25 - 0.75 * t), 8)


def ruoi():
    dark = Mat("fly", rough=0.28, metallic=0.55)
    dark.set("Base Color", dark.ramp(dark.noise(8, 2), (0.4, "#12312f"), (0.6, "#28584a")))
    dark.bump(dark.noise(60, 2), 0.3, 0.01)
    eye = Mat("eye", "#8e1410", 0.18, coat_weight=1.0)
    eye.bump(eye.cells(70), 0.4, 0.004)
    hair = Mat("hair", "#17130f", 0.5)
    ball(dark, (-0.09, 0, 0.09), (0.12, 0.085, 0.075), rough=0.05)
    ball(dark, (0.04, 0, 0.1), (0.08, 0.072, 0.07))
    ball(hair, (0.125, 0, 0.09), (0.035, 0.05, 0.045))
    for s in (-1, 1):
        ball(eye, (0.135, 0.038 * s, 0.1), (0.036, 0.033, 0.042))
        for k, x in enumerate((0.09, 0.03, -0.03)):
            leg(hair, (x, 0.05 * s, 0.07), (x + 0.03 - 0.04 * k, 0.13 * s, 0.1), (x + 0.05 - 0.07 * k, 0.2 * s, 0.005))
        wing = Mat("wing", "#dfe9ea", 0.1, transmission_weight=0.6, alpha=0.5)
        veins = wing.cells(9, "DISTANCE_TO_EDGE")
        wing.set("Base Color", wing.ramp(veins, (0.0, "#4a3d30"), (0.06, "#d9e4e2")))
        wing.set("Alpha", wing.ramp(veins, (0.0, 0.9), (0.06, 0.42)))
        ball(wing, (-0.1, 0.085 * s, 0.155), (0.155, 0.058, 0.004), turn=(0, 0.06, -0.42 * s))


def tep():
    m = Mat("shrimp", rough=0.35, subsurface_weight=0.3, subsurface_scale=0.05, coat_weight=0.3)
    m.set("Base Color", m.ramp(m.noise(7, 4), (0.3, "#d8431a"), (0.55, "#f98a4e"), (0.78, "#ffd0a4")))
    m.bump(m.noise(30, 3), 0.3, 0.01)
    n = 8
    at = []
    for i in range(n):
        a = -0.5 + i * 0.36
        at.append((math.cos(a) * 0.2, math.sin(a) * 0.2 - 0.06, a))
    for i, (x, y, a) in enumerate(at):
        k = 1 - i * 0.085
        ball(m, (x, y, 0.075 * k), (0.082 * k, 0.062, 0.082 * k), turn=(0, 0, a))
    x, y, a = at[-1]
    for s in (-0.5, 0, 0.5):
        ball(m, (x - 0.07, y - 0.02 + s * 0.05, 0.03), (0.075, 0.022, 0.008), turn=(0, 0, 2.9 + s * 1.1))
    ball(m, (0.165, -0.2, 0.075), (0.09, 0.055, 0.065), turn=(0, 0, -1.2))
    ball(Mat("bead", "#0a0706", 0.1), (0.21, -0.235, 0.115), 0.017)
    hair = Mat("feeler", "#c94a20", 0.4)
    for s in (0, 1):
        leg(hair, (0.17, -0.27, 0.07), (0.1, -0.32 - s * 0.03, 0.05), (-0.08, -0.3 - s * 0.04, 0.01), (-0.24, -0.2 - s * 0.06, 0.008), r=0.0055)
    for i in range(1, 6):
        x, y, a = at[i]
        leg(hair, (x * 0.8, (y + 0.06) * 0.8 - 0.06, 0.05), (x * 0.45, (y + 0.06) * 0.45 - 0.06, 0.01), r=0.008)


def bun():
    m = Mat("noodle", "#fbf6ea", 0.22, subsurface_weight=0.6, subsurface_scale=0.06, coat_weight=0.5)
    r = random.Random(4)
    for i in range(6):
        a = r.uniform(-0.35, 0.35)
        pts = []
        for k in range(6):
            t = k / 5 * 2 - 1
            w = math.sin(t * 2.6 + i * 1.3) * 0.1
            pts.append((t * 0.29 * math.cos(a) - w * math.sin(a), t * 0.29 * math.sin(a) + w * 0.9 + (i - 2.5) * 0.024, 0.026 + 0.03 * (i % 3) * (1 - t * t)))
        tube(m, bezier(*pts, steps=12), 0.024, 14)


def lapxuong():
    n = 512
    x, y = plane(n)
    r = random.Random(8)
    layers = [(x * 0 - 1, "#a31d17", 0.02)]
    for _ in range(26):
        a, d, k = r.random() * TAU, math.sqrt(r.random()) * 0.78, r.uniform(0.05, 0.15)
        w = np.hypot((x - math.cos(a) * d) * r.uniform(0.7, 1.3), y - math.sin(a) * d) - k
        w += 0.022 * np.sin(x * 21 + a * 9 + y * 13) + 0.016 * np.cos(y * 27 - x * 11 + a)
        layers.append((w, r.choice(("#f7cdb8", "#eeb09a", "#fbe3d3")), 0.03))
    layers.append((-(np.hypot(x, y) - 0.9), "#6d0f0c", 0.05))
    m = Mat("sausage", rough=0.18, subsurface_weight=0.3, subsurface_scale=0.06, coat_weight=0.7)
    m.set("Base Color", m.picture(image_of("sausage", paint(n, *layers))))
    m.bump(m.noise(22, 4), 0.35, 0.012)
    o = slab(m, blob_line(0.25, 0.06, 3), 0.075, round_=0.02, turn=(0.05, 0.04, 0))
    flat_uv(o, 0.25)


def spider(size=1.0, step=0, curled=False):
    m = Mat("spider", rough=0.55, sheen_weight=0.4)
    m.set("Base Color", m.ramp(m.noise(6, 4), (0.35, "#2a1a10"), (0.65, "#6e4a2c")))
    m.bump(m.noise(70, 2), 0.7, 0.012)
    back = Mat("back", rough=0.5, sheen_weight=0.5)
    s = back.node("ShaderNodeSeparateXYZ", 0, Vector=back.where())
    bands = back.math("SINE", back.math("ADD", back.math("MULTIPLY", s, 62), back.math("MULTIPLY", back.noise(9, 3), 5)))
    back.set("Base Color", back.ramp(bands, (0.2, "#3a2314"), (0.7, "#a0764a"), (0.95, "#e8cd9a")))
    back.bump(back.noise(80, 2), 0.7, 0.012)
    ball(back, (-0.13, 0, 0.13), (0.16, 0.125, 0.12), rough=0.03)
    ball(m, (0.055, 0, 0.1), (0.092, 0.078, 0.06))
    ball(m, (0.125, 0, 0.1), (0.045, 0.05, 0.04))
    eye = Mat("beads", "#050403", 0.05, coat_weight=1.0)
    for k, (y, z, r) in enumerate(((0.016, 0.135, 0.014), (0.036, 0.13, 0.011), (0.045, 0.115, 0.008))):
        for q in (-1, 1):
            ball(eye, (0.15 - k * 0.008, y * q, z), r, fine=2)
    for q in (-1, 1):
        ball(m, (0.17, 0.02 * q, 0.07), (0.028, 0.014, 0.026))
        for k in range(4):
            a = (0.62, 1.2, 1.85, 2.5)[k]
            swing = math.sin(step / 4 * TAU + (k % 2) * math.pi + (q > 0) * math.pi) * 0.13
            a += swing
            far = 0.34 if curled else (0.56, 0.5, 0.49, 0.6)[k]
            up = 0.2 if curled else 0.24
            x0, y0 = 0.055 + 0.05 * math.cos(a), 0.06 * math.sin(a) * q
            c, d = math.cos(a), math.sin(a) * q
            leg(m, (x0, y0, 0.1), (x0 + c * far * 0.38, y0 + d * far * 0.38, up), (x0 + c * far * 0.72, y0 + d * far * 0.72, 0.13), (x0 + c * far, y0 + d * far, 0.008), r=0.017)
    if size != 1.0:
        group(list(bpy.context.scene.objects), size=size)


def keo():
    n = 512
    x, y = plane(n)
    layers = [(x * 0 - 1, "#fdf6e4", 0.02)]
    layers.append((np.abs(y) - 0.42, "#1f9a4e", 0.02))
    layers.append((np.abs(np.abs(y) - 0.52) - 0.02, "#1f9a4e", 0.02))
    for k in range(-2, 3):
        a, b = x - k * 0.34, y
        rr, t = np.hypot(a, b), np.arctan2(b, a)
        layers.append((rr - 0.11 - 0.05 * np.cos(t * 6), "#fdf6e4", 0.02))
        layers.append((rr - 0.045, "#e8472e", 0.02))
    m = Mat("wrapper", rough=0.22, coat_weight=0.8)
    m.set("Base Color", m.picture(image_of("wrapper", paint(n, *layers))))
    m.bump(m.noise(9, 5, 0.6, warp=1.5), 0.35, 0.03)

    def square(v):
        q = (abs(v.y) ** 5 + abs(v.z) ** 5 + 1e-9) ** 0.2
        f = math.hypot(v.y, v.z) / q if q else 1
        return max(-0.86, min(0.86, v.x * 1.12)), v.y * f, v.z * f

    o = ball(m, (0, 0, 0.08), (0.17, 0.095, 0.08), shape=square, fine=5)
    flat_uv(o, 0.15)
    for s in (-1, 1):
        verts, faces = [], []
        rows, cols = 9, 40
        for i in range(rows):
            t = i / (rows - 1)
            for k in range(cols):
                a = k / cols * TAU
                spread = 0.022 + 0.085 * t**0.8
                fold = 1 + 0.4 * t * math.sin(a * 9 + s)
                verts.append((s * (0.14 + 0.14 * t), math.cos(a) * spread * fold, 0.07 + math.sin(a) * spread * 0.45 * fold))
        for i in range(rows - 1):
            for k in range(cols):
                faces.append((i * cols + k, i * cols + (k + 1) % cols, (i + 1) * cols + (k + 1) % cols, (i + 1) * cols + k))
        flat_uv(link("twist", mesh_of("twist", verts, faces), m), 0.15)


def quy():
    m = Mat("biscuit", rough=0.72)
    edge = m.node("ShaderNodeNewGeometry", "Pointiness")
    tint = m.ramp(m.noise(5, 5, 0.6), (0.3, "#d99344"), (0.65, "#f4c67c"))
    m.set("Base Color", m.mix(m.ramp(edge, (0.47, 0.0), (0.56, 0.75)), tint, "#a65c1c"))
    m.bump(m.noise(45, 4), 0.35, 0.01)
    line = []
    w, h, teeth = 0.36, 0.25, 0.026
    for i in range(160):
        a = i / 160 * TAU
        c, s = math.cos(a), math.sin(a)
        k = 1 / (abs(c) ** 8 + abs(s) ** 8) ** 0.125
        k *= 1 + teeth * math.cos(i / 160 * 34 * TAU) * 1.2
        line.append((c * k * w, s * k * h))
    o = slab(m, line, 0.08, round_=0.007, steps=2)
    holes = Mat("hole", "#7a4212", 0.9)
    for i in range(5):
        for j in range(3):
            lathe(holes, [(0, 0.0805), (0.012, 0.0805), (0.0145, 0.083), (0.017, 0.0805)], ((i - 2) * 0.13, (j - 1) * 0.13, 0), steps=16)
    salt = Mat("salt", "#ffffff", 0.2, subsurface_weight=0.5, subsurface_scale=0.02)
    r = random.Random(2)
    for _ in range(16):
        box(salt, 0.012, 0.012, 0.01, (r.uniform(-0.3, 0.3), r.uniform(-0.2, 0.2), 0.08), (0, 0, r.random() * 3), 0.002, 1)
    return o


def skin(name="gecko"):
    m = Mat(name, rough=0.42, subsurface_weight=0.25, subsurface_scale=0.06, coat_weight=0.25)
    tone = m.ramp(m.noise(4, 5, 0.6), (0.3, "#8d7456"), (0.55, "#c9b08a"), (0.75, "#ead9b8"))
    spots = m.ramp(m.cells(5.5, at=m.moved(m.where(), (1.6, 0.8, 1))), (0.12, 0.85), (0.3, 0.0))
    m.set("Base Color", m.mix(spots, tone, "#5d4530"))
    m.bump(m.cells(48), 0.55, 0.012)
    return m


def duoi():
    m = skin("tail")
    pts = bezier((-0.3, -0.1, 0.05), (-0.12, 0.05, 0.055), (0.08, 0.02, 0.045), (0.2, -0.09, 0.03), (0.31, -0.04, 0.015))
    tube(m, pts, lambda t: 0.058 * (1 - t) ** 0.75 + 0.006, 24)
    ball(Mat("meat", "#c4463a", 0.3), (-0.305, -0.105, 0.05), (0.014, 0.05, 0.045), turn=(0, 0, 0.7))


def sau():
    m = Mat("worm", rough=0.32, subsurface_weight=0.5, subsurface_scale=0.06)
    y = m.node("ShaderNodeSeparateXYZ", 1, Vector=m.where())
    m.set("Base Color", m.ramp(m.math("ABSOLUTE", y), (0.0, "#e9f59a"), (0.022, "#86c62c"), (0.07, "#4f9a1a")))
    n = 11
    for i in range(n):
        t = i / (n - 1)
        x = (t - 0.5) * 0.56
        q = math.sin(t * 7) * 0.05
        r = 0.07 * (0.72 + 0.28 * math.sin(math.pi * min(1, t * 1.1)))
        ball(m, (x, q, r * 0.92), (0.042, r, r), rough=0.03, seed=i)
        dot = Mat("dot", "#23420c", 0.4)
        if 0 < i < n - 1:
            for s in (-1, 1):
                ball(dot, (x, q + s * r * 0.62, r * 1.62), 0.008, fine=2)
                ball(m, (x, q + s * r * 0.95, 0.016), (0.014, 0.022, 0.018), fine=2)
    head = Mat("head", "#d8792a", 0.3, coat_weight=0.4)
    x, q = 0.315, math.sin(7) * 0.05
    ball(head, (x, q, 0.06), (0.05, 0.056, 0.055))
    for s in (-1, 1):
        ball(Mat("bead", "#120a05", 0.1), (x + 0.03, q + s * 0.03, 0.09), 0.013, fine=2)


def chauchau():
    m = Mat("hopper", rough=0.35, subsurface_weight=0.25, subsurface_scale=0.04, coat_weight=0.3)
    m.set("Base Color", m.ramp(m.noise(6, 4), (0.3, "#4d9a22"), (0.6, "#8fd13c"), (0.8, "#c9ef7e")))
    wing = Mat("cover", rough=0.4)
    wing.set("Base Color", wing.ramp(wing.cells(11, "DISTANCE_TO_EDGE", at=wing.moved(wing.where(), (0.5, 2.2, 1))), (0.0, "#3f7a1b"), (0.09, "#79b739")))
    ball(m, (-0.1, 0, 0.075), (0.21, 0.052, 0.055))
    ball(m, (0.12, 0, 0.09), (0.085, 0.06, 0.066))
    ball(m, (0.225, 0, 0.09), (0.05, 0.048, 0.058))
    for s in (-1, 1):
        ball(Mat("bead", "#2b1608", 0.08, coat_weight=1.0), (0.24, 0.04 * s, 0.11), (0.02, 0.014, 0.024))
        ball(wing, (-0.11, 0.03 * s, 0.115), (0.23, 0.034, 0.02), turn=(0.5 * -s, 0, 0.05 * s))
        tube(m, bezier((0.02, 0.05 * s, 0.09), (-0.12, 0.15 * s, 0.17), (-0.2, 0.2 * s, 0.19)), lambda t: 0.03 * (1.1 - t * 0.75), 12)
        leg(m, (-0.2, 0.2 * s, 0.19), (-0.12, 0.225 * s, 0.09), (-0.03, 0.25 * s, 0.01), r=0.013)
        leg(m, (0.12, 0.05 * s, 0.07), (0.15, 0.13 * s, 0.09), (0.2, 0.18 * s, 0.008), r=0.011)
        leg(m, (0.05, 0.05 * s, 0.07), (0.04, 0.13 * s, 0.09), (0.03, 0.18 * s, 0.008), r=0.011)
        leg(m, (0.26, 0.02 * s, 0.12), (0.33, 0.07 * s, 0.14), (0.4, 0.14 * s, 0.1), r=0.006)


def nhan():
    m = Mat("longan", rough=0.7)
    m.set("Base Color", m.ramp(m.noise(5, 6, 0.65), (0.3, "#8a5a28"), (0.55, "#c28c4a"), (0.8, "#e2b878")))
    m.bump(m.cells(16), 0.35, 0.02)
    flesh = Mat("flesh", "#f4f1e6", 0.08, subsurface_weight=1.0, subsurface_scale=0.12, coat_weight=1.0)
    ball(flesh, (0, 0, 0.22), 0.205)
    # Half its shell is off: the rim is torn.
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=5, radius=0.222)
    gone = [v for v in bm.verts if v.co.x * 0.75 + v.co.z * 0.55 - v.co.y * 0.4 > 0.075 + 0.05 * noise.noise(v.co * 14)]
    bmesh.ops.delete(bm, geom=gone, context="VERTS")
    me = bpy.data.meshes.new("shell")
    bm.to_mesh(me)
    bm.free()
    o = link("shell", me, m, (0, 0, 0.222))
    thick = o.modifiers.new("thick", "SOLIDIFY")
    thick.thickness = 0.014
    stem = Mat("stem", "#5f4224", 0.8)
    tube(stem, bezier((-0.18, 0.09, 0.3), (-0.25, 0.14, 0.31), (-0.3, 0.13, 0.27)), 0.015, 8)


def trungcut():
    m = Mat("quail", rough=0.42)
    big = m.ramp(m.noise(7, 5, 0.6, warp=0.6), (0.54, 0.0), (0.58, 1.0))
    small = m.ramp(m.noise(24, 3), (0.62, 0.0), (0.66, 1.0))
    color = m.mix(small, "#f3e6cc", "#6b4a2c")
    m.set("Base Color", m.mix(big, color, "#3c2716"))
    m.bump(m.noise(40, 2), 0.08, 0.005)
    ball(m, (0, 0, 0.205), (0.275, 0.21, 0.205), shape=lambda v: (v.x, v.y * (1 - 0.13 * v.x), v.z * (1 - 0.13 * v.x)), fine=5)


def cachua():
    n = 768
    x, y = plane(n)
    rr, t = np.hypot(x, y), np.arctan2(y, x)
    layers = [(x * 0 - 1, "#cf1f12", 0.02), (rr - 0.88, "#ef5638", 0.05)]
    k = 5
    for i in range(k):
        a = i / k * TAU + 0.2
        u = x * math.cos(a) + y * math.sin(a)
        v = -x * math.sin(a) + y * math.cos(a)
        d = np.hypot((u - 0.52) / 0.29, v / (0.1 + 0.42 * np.clip(u, 0.1, 1))) - 1
        layers.append((d * 0.2, "#c42a10", 0.06))
        layers.append((d * 0.2 + 0.05, "#e8641e", 0.08))
        for j in range(8):
            r = random.Random(i * 9 + j)
            uu, vv = u - (0.38 + 0.36 * r.random()), v - (r.random() - 0.5) * 0.44 * (0.5 + 0.5 * r.random())
            layers.append((np.hypot(uu / 1.7, vv) - 0.028, "#f8dc8a", 0.012))
    layers.append((rr - 0.16, "#f59a78", 0.12))
    m = Mat("tomato", rough=0.12, subsurface_weight=0.4, subsurface_scale=0.08, coat_weight=0.9)
    image = image_of("tomato", paint(n, *layers))
    m.set("Base Color", m.picture(image))
    grey = paint(n, *[(d, "#ffffff" if c in ("#cf1f12", "#ef5638", "#f59a78", "#f8dc8a") else "#404040", s) for d, c, s in layers])
    m.bump(m.picture(image_of("tomato-h", grey, False)), 0.5, 0.02)
    flat_uv(slab(m, blob_line(0.31, 0.05, 5, 96), 0.07, round_=0.02), 0.31)


def toi():
    m = Mat("garlic", rough=0.35, subsurface_weight=0.5, subsurface_scale=0.06, coat_weight=0.4)
    x = m.node("ShaderNodeSeparateXYZ", 0, Vector=m.where())
    lines = m.noise(4, 4, at=m.moved(m.where(), (0.7, 9, 9)))
    tone = m.ramp(lines, (0.35, "#e7c9c4"), (0.6, "#fff8ea"))
    m.set("Base Color", m.mix(m.ramp(m.math("ADD", m.math("MULTIPLY", x, 2.2), 0.5), (0.75, 0.0), (1.0, 0.9)), tone, "#b98a5a"))
    m.bump(lines, 0.3, 0.02)

    def clove(v):
        k = 1 - 0.62 * max(0, v.x) ** 1.6 - 0.12 * max(0, -v.x) ** 2
        return v.x, v.y * k - 0.35 * v.x * v.x + 0.12, max(-0.85, v.z * k)

    ball(m, (0, 0, 0.085), (0.23, 0.12, 0.1), shape=clove, fine=5)


def mut():
    m = Mat("candied", "#f3f0d8", 0.35, subsurface_weight=0.8, subsurface_scale=0.09)
    m.bump(m.noise(14, 4), 0.4, 0.02)
    sugar = Mat("sugar", "#ffffff", 0.25, subsurface_weight=0.6, subsurface_scale=0.02)
    for k, (y, turn) in enumerate(((0.065, 0.14), (-0.075, -0.1))):
        box(m, 0.46, 0.115, 0.1, (0, y, 0), (0, 0, turn), 0.03, 4)
        r = random.Random(k)
        for _ in range(90):
            u, v = r.uniform(-0.21, 0.21), r.uniform(-0.045, 0.045)
            box(sugar, 0.013, 0.013, 0.011, (u * math.cos(turn) - v * math.sin(turn), y + u * math.sin(turn) + v * math.cos(turn), 0.098), (r.random(), r.random(), r.random() * 3), 0.002, 1)


def fried(name="crust", dark="#8a3f0c", light="#f0a840"):
    m = Mat(name, rough=0.36, subsurface_weight=0.15, subsurface_scale=0.04, coat_weight=0.35)
    k = m.noise(6, 7, 0.65)
    m.set("Base Color", m.ramp(k, (0.28, dark), (0.5, "#cf7a1f"), (0.7, light)))
    m.bump(m.cells(24), 0.5, 0.02)
    m.bump(m.noise(18, 6, 0.7), 0.6, 0.03)
    return m


def roll_of_nem(m, at=(0, 0, 0), turn=0.0, long=0.33, r=0.088):
    def shape(v):
        q = max(-1.0, min(1.0, v.x * 1.18))
        edge = math.sqrt(max(0, 1 - abs(q) ** 7))
        n = math.hypot(v.y, v.z) or 1
        return q, v.y / n * edge, v.z / n * edge

    o = ball(m, (*at[:2], at[2] + r * 0.95), (long, r, r * 0.95), (0, 0, turn), rough=0.0, fine=5, shape=shape)
    seam = tube(m, bezier((-long * 0.8, r * 0.45, r * 0.86), (0, r * 0.2, r * 1.0), (long * 0.8, r * 0.5, r * 0.84)), 0.008, 8)
    seam.parent = o
    return o


def nem():
    roll_of_nem(fried("roll"), turn=0.12)


# ---------------------------------------------------------------- the landmark foods


def chay():
    base = fried("crisp", "#9a5210", "#f6c45c")
    slab(base, blob_line(0.5, 0.2, 7, 90, 1.4), 0.07, round_=0.03)
    grains = []
    for i, tone in enumerate(("#f2bd58", "#e39a34", "#ffd98a", "#c97a22")):
        g = rice("crisp" + str(i), tone, 0.3)
        grains.append(ball(g, size=(0.066, 0.03, 0.029), rough=0.16, seed=i, fine=3))
    r = random.Random(5)
    line = blob_line(0.5, 0.2, 7, 90, 1.4)
    for i in range(520):
        a = r.random() * TAU
        edge = Vector(line[int(a / TAU * 90) % 90]).length
        d = math.sqrt(r.random()) * edge * 0.97
        copy(grains[i % 4], (math.cos(a) * d, math.sin(a) * d, 0.075 + r.random() * 0.03), (r.uniform(-0.4, 0.4), r.uniform(-0.4, 0.4), r.random() * 6))
    onion = Mat("onion", "#4c9a24", 0.3, subsurface_weight=0.3, subsurface_scale=0.03)
    for i in range(20):
        a, d = r.random() * TAU, math.sqrt(r.random()) * 0.38
        lathe(onion, [(0.02, 0), (0.028, 0), (0.028, 0.02), (0.02, 0.02), (0.02, 0)], (math.cos(a) * d, math.sin(a) * d, 0.12), (r.uniform(-0.5, 0.5), r.uniform(-0.5, 0.5), 0), steps=16)
    floss = Mat("floss", "#c4701e", 0.7)
    for i in range(60):
        a, d = r.random() * TAU, math.sqrt(r.random()) * 0.3
        x, y, t = math.cos(a) * d, math.sin(a) * d, r.random() * TAU
        tube(floss, bezier((x, y, 0.12), (x + math.cos(t) * 0.05, y + math.sin(t) * 0.05, 0.15), (x + math.cos(t + 0.5) * 0.1, y + math.sin(t + 0.5) * 0.1, 0.12), steps=5), 0.005, 6)
    for g in grains:
        bpy.data.objects.remove(g)


def dui():
    m = fried("leg", "#7d3208", "#f0a33a")

    def shape(v):
        t = (v.x + 1) / 2
        k = 1 - 0.62 * max(0, min(1, (t - 0.3) / 0.62)) ** 1.25
        bump = 1 + 0.07 * noise.noise(v * 3.2) + 0.03 * noise.noise(v * 9)
        return v.x, (v.y * k + 0.1 * math.sin(t * 3)) * bump, v.z * k * bump

    ball(m, (-0.16, 0, 0.21), (0.46, 0.27, 0.22), fine=6, shape=shape)
    bone = Mat("bone", "#f7eeda", 0.35, subsurface_weight=0.4, subsurface_scale=0.05)
    tube(bone, [(0.18, 0.03, 0.2), (0.5, 0.01, 0.12)], lambda t: 0.045, 20)
    for s in (-1, 1):
        ball(bone, (0.53, 0.01 + 0.04 * s, 0.115), (0.055, 0.05, 0.052), rough=0.08, seed=s)


def kem():
    cone = Mat("cone", rough=0.62)
    n = 1024
    x, y = plane(n)
    a, b = (x + y) * 9, (x - y) * 9
    ridge = np.maximum(np.abs((a % 2) - 1), np.abs((b % 2) - 1))
    line = image_of("waffle", np.clip((ridge - 0.72) / 0.2, 0, 1).astype(np.float32), False)
    grid = cone.picture(line)
    cone.set("Base Color", cone.mix(grid, cone.ramp(cone.noise(5, 4), (0.3, "#c47a2c"), (0.7, "#e6a24c")), "#f4c072"))
    cone.bump(grid, 0.9, 0.03)
    verts, faces = [], []
    rows, cols = 40, 72
    for i in range(rows):
        t = i / (rows - 1)
        r = 0.02 + 0.235 * t
        for k in range(cols):
            q = k / cols * TAU
            verts.append((0.8 - t * 0.85, math.cos(q) * r, 0.24 + math.sin(q) * r))
    for i in range(rows - 1):
        for k in range(cols):
            faces.append((i * cols + k, i * cols + (k + 1) % cols, (i + 1) * cols + (k + 1) % cols, (i + 1) * cols + k))
    flat_uv(link("cone", tidy(mesh_of("cone", verts, faces)), cone), 0.42)
    ice = Mat("ice", rough=0.3, subsurface_weight=0.5, subsurface_scale=0.08, coat_weight=0.5)
    ice.set("Base Color", ice.ramp(ice.noise(5, 5, 0.6), (0.35, "#f57a9c"), (0.65, "#ffc0cf")))
    ice.bump(ice.noise(11, 7, 0.7), 0.7, 0.04)
    ball(ice, (-0.2, 0, 0.26), (0.31, 0.3, 0.27), rough=0.12, freq=2.4, fine=6)
    r = random.Random(3)
    drops(ice, [(-0.02 + 0.06 * math.cos(i * 2.1), math.cos(i / 9 * TAU) * 0.235, 0.24 + math.sin(i / 9 * TAU) * 0.2, 0.12) for i in range(9)])
    # It has begun to melt.
    drops(ice, [(-0.42, 0.06, 0, 0.26), (-0.3, -0.16, 0, 0.24), (-0.5, -0.12, 0, 0.16), (-0.16, 0.24, 0, 0.16)], size=(1, 1, 0.3))
    tones = [Mat("strew" + c, c, 0.3, coat_weight=0.5) for c in ("#3aa7d8", "#ffd23c", "#ffffff", "#57b947", "#7a3fb0")]
    for i in range(46):
        a, b = r.random() * TAU, r.uniform(0.15, 1.35)
        d = Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)))
        p = Vector((-0.2, 0, 0.26)) + Vector((d.x * 0.32, d.y * 0.31, d.z * 0.29))
        t = d.orthogonal().normalized()
        t.rotate(Matrix.Rotation(r.random() * 6, 3, d))
        tube(tones[i % 5], [p - t * 0.02, p + t * 0.02], 0.0085, 8)


def leaf(m, at, turn, long, wide, lift=0.05, tilt=(0, 0)):
    verts, faces = [], []
    rows, cols = 24, 9
    for i in range(rows):
        t = i / (rows - 1)
        w = wide * math.sin(math.pi * t**0.8) ** 0.8 + 0.002
        for k in range(cols):
            u = k / (cols - 1) * 2 - 1
            z = lift * math.sin(math.pi * t) + abs(u) * w * 0.35 + 0.004 * math.sin(t * 40 + abs(u) * 5) * abs(u)
            verts.append((t * long, u * w, z))
    for i in range(rows - 1):
        for k in range(cols - 1):
            q = i * cols + k
            faces.append((q, q + 1, q + cols + 1, q + cols))
    o = link("leaf", mesh_of("leaf", verts, faces), m, at, (*tilt, turn))
    o.modifiers.new("thick", "SOLIDIFY").thickness = 0.008
    return o


def green(name="leaf", dark="#1f5a17", light="#5da52e"):
    m = Mat(name, rough=0.35, subsurface_weight=0.15, subsurface_scale=0.03, coat_weight=0.25)
    x = m.node("ShaderNodeSeparateXYZ", 0, Vector=m.where())
    y = m.node("ShaderNodeSeparateXYZ", 1, Vector=m.where())
    side = m.math("SUBTRACT", x, m.math("ABSOLUTE", y))
    veins = m.math("SINE", m.math("MULTIPLY", side, 130))
    mid = m.ramp(m.math("ABSOLUTE", y), (0.004, 1.0), (0.012, 0.0))
    tone = m.ramp(m.noise(5, 3), (0.3, dark), (0.7, light))
    m.set("Base Color", m.mix(m.math("MAXIMUM", m.ramp(veins, (0.9, 0.0), (1.0, 0.35)), mid), tone, "#b9d98a"))
    m.bump(veins, 0.25, 0.008)
    return m


def xoai():
    m = Mat("mango", rough=0.3, subsurface_weight=0.2, subsurface_scale=0.08, coat_weight=0.45)
    x = m.node("ShaderNodeSeparateXYZ", 0, Vector=m.where())
    k = m.math("ADD", m.math("MULTIPLY", x, 0.75), m.math("MULTIPLY", m.noise(1.6, 5, 0.6), 0.9))
    tone = m.ramp(k, (0.12, "#ffd02a"), (0.45, "#ffa81a"), (0.68, "#f2641c"), (0.92, "#c22a1c"))
    dots = m.ramp(m.cells(17), (0.08, 0.75), (0.15, 0.0))
    m.set("Base Color", m.mix(dots, tone, "#ffe9a0"))
    m.bump(m.noise(60, 2), 0.06, 0.005)

    def shape(v):
        return v.x, v.y * (1 + 0.1 * v.x) + 0.13 * v.x * v.x - 0.06, v.z * (1 + 0.05 * v.x)

    ball(m, (0, 0, 0.36), (0.7, 0.46, 0.4), fine=6, shape=shape)
    stem = Mat("stem", "#5e4a26", 0.8)
    tube(stem, bezier((0.66, 0.05, 0.42), (0.76, 0.06, 0.46), (0.84, 0.1, 0.44)), 0.022, 10)
    leaf(green(), (0.76, 0.08, 0.44), 0.35, 0.46, 0.1, tilt=(0.1, 0.25))


def banhmi():
    m = Mat("loaf", rough=0.5, coat_weight=0.2)
    up = m.node("ShaderNodeSeparateXYZ", 2, Vector=m.where("Normal"))
    k = m.math("ADD", m.math("MULTIPLY", m.noise(2.6, 6, 0.65), 0.7), m.math("MULTIPLY", up, 0.3))
    crust = m.ramp(k, (0.25, "#8f430d"), (0.5, "#cd7a22"), (0.72, "#eeb050"))
    white = m.node("ShaderNodeAttribute", "Fac", {"attribute_name": "cut"})
    m.set("Base Color", m.mix(white, crust, "#fbe3b0"))
    m.bump(m.noise(26, 6, 0.7), 0.5, 0.02)
    m.bump(m.cells(9, "DISTANCE_TO_EDGE", at=m.moved(m.where(), (1, 1, 1))), 0.12, 0.01)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=7, radius=1)
    cuts = [(-0.52, 0.1), (-0.17, 0.0), (0.18, 0.0), (0.52, -0.08)]
    kinds = []
    for v in bm.verts:
        x, y, z = v.co
        w = (1 - abs(x) ** 2.6) ** 0.5 if abs(x) < 1 else 0
        n = math.hypot(y, z) or 1
        px, py, pz = x, y / n * w, z / n * w
        best = 9
        for cx, cy in cuts:
            u, q = px - cx, py - cy
            along, off = u * 0.93 + q * 0.12, q * 0.34 - u * 0.95
            if z > 0 and abs(q) < 0.62:
                best = min(best, abs(off + 0.35 * u * 0 ) + max(0, abs(q) - 0.5))
        dip = max(0, 1 - best / 0.075)
        lip = max(0, 1 - abs(best - 0.1) / 0.05)
        kinds.append(min(1, dip * 1.5))
        k = 1 - 0.1 * dip + 0.05 * lip + 0.02 * noise.noise(Vector((px * 5, py * 4, pz * 4)))
        v.co = Vector((px * 0.93, py * 0.3 * k + 0.02 * math.sin(px * 3), pz * 0.25 * k))
    me = bpy.data.meshes.new("loaf")
    bm.to_mesh(me)
    bm.free()
    me.attributes.new("cut", "FLOAT", "POINT").data.foreach_set("value", kinds)
    link("loaf", me, m, (0, 0, 0.23))


# ---------------------------------------------------------------- the feast


def china():
    """White porcelain; `blue` paints its rim."""
    return Mat("china", "#f6f3ea", 0.12, coat_weight=1.0, subsurface_weight=0.15, subsurface_scale=0.05)


def plate(r=0.57):
    n = 1024
    x, y = plane(n)
    rr, t = np.hypot(x, y), np.arctan2(y, x)
    layers = [(x * 0 - 1, "#f8f5ec", 0.01)]
    layers.append((np.abs(rr - 0.955) - 0.018, "#1f4fa0", 0.008))
    layers.append((np.abs(rr - 0.74) - 0.006, "#1f4fa0", 0.006))
    k = 18
    a = (t / TAU * k) % 1 - 0.5
    u, v = a * TAU / k * rr, rr - 0.85
    layers.append((np.hypot(u / 1.5, v) - 0.036, "#3a6cc0", 0.01))
    layers.append((np.hypot(u / 1.5, v) - 0.014, "#f8f5ec", 0.008))
    b = (t / TAU * k + 0.5) % 1 - 0.5
    u = b * TAU / k * rr
    layers.append((np.abs(v - 0.035 * np.cos(u * 26)) - 0.008 + np.abs(u) * 0.05, "#3a6cc0", 0.008))
    m = china()
    m.set("Base Color", m.picture(image_of("plate", paint(n, *layers))))
    o = lathe(m, [(0, 0.03), (r * 0.62, 0.03), (r * 0.74, 0.05), (r * 0.98, 0.13), (r, 0.125), (r * 0.98, 0.11), (r * 0.7, 0.02), (r * 0.6, 0.0), (0, 0.0)], steps=128)
    flat_uv(o, r)
    return o


def dianem():
    plate()
    m = fried("roll")
    for i, (x, y, a, z) in enumerate(((-0.17, 0.12, 0.2, 0.05), (0.0, 0.0, 0.1, 0.05), (0.1, -0.16, 0.25, 0.05), (-0.18, -0.12, 0.1, 0.05), (0.18, 0.16, 0.15, 0.05), (-0.03, 0.06, 0.75, 0.2), (0.05, -0.1, -0.35, 0.2))):
        roll_of_nem(m, (x, y, z), a, 0.2, 0.075)
    herbs = green("herb", "#2c7a1c", "#7cc23a")
    for i in range(9):
        a = i * 0.7 + 2.3
        leaf(herbs, (0.36 * math.cos(a * 0.35 - 1.2), 0.36 * math.sin(a * 0.35 - 1.2), 0.1), a, 0.15, 0.045)


def diaxoi():
    plate()
    make, grain, _ = bits("xoi")
    kinds = [make(i) for i in range(5)]
    r = random.Random(1)
    base = Mat("gac", "#d8480c", 0.35)
    ball(base, (0, 0, 0.03), (0.36, 0.36, 0.2), rough=0.06, freq=3)
    for i in range(620):
        a, b = r.random() * TAU, math.asin(math.sqrt(r.random()))
        d = Vector((math.cos(a) * math.cos(b) * 0.37, math.sin(a) * math.cos(b) * 0.37, 0.03 + math.sin(b) * 0.21))
        copy(kinds[i % 5], d, (r.uniform(-0.8, 0.8), r.uniform(-0.8, 0.8), r.random() * 6), 0.62)
    for k in kinds:
        bpy.data.objects.remove(k)
    seed = Mat("gacseed", "#1c0a06", 0.2, coat_weight=0.6)
    for i in range(5):
        a = i / 5 * TAU
        ball(seed, (math.cos(a) * 0.17, math.sin(a) * 0.17, 0.215), (0.05, 0.036, 0.02), (0, 0, a), rough=0.2, freq=3, seed=i)


def gio():
    plate()
    m = Mat("ham", rough=0.3, subsurface_weight=0.45, subsurface_scale=0.07, coat_weight=0.3)
    m.set("Base Color", m.ramp(m.noise(9, 4), (0.35, "#e8b99a"), (0.65, "#f6d8c0")))
    m.bump(m.cells(30), 0.25, 0.01)
    rind = Mat("rind", "#8fae55", 0.45)
    for i in range(8):
        a = i / 8 * TAU
        p = (math.cos(a) * 0.23, math.sin(a) * 0.23, 0.05 + 0.012 * (i % 2))
        t = (0.13 * math.sin(a), -0.13 * math.cos(a), a)
        slab(m, blob_line(0.145, 0.02, i), 0.045, p, t, 0.008)
        slab(rind, blob_line(0.152, 0.02, i), 0.035, (p[0], p[1], p[2] + 0.004), t, 0.004)
    slab(m, blob_line(0.145, 0.02, 9), 0.045, (0, 0, 0.12), round_=0.008)
    slab(rind, blob_line(0.152, 0.02, 9), 0.035, (0, 0, 0.124), round_=0.004)
    herbs = green("herb", "#2c7a1c", "#7cc23a")
    for i in range(5):
        leaf(herbs, (0, 0, 0.17), i * 1.26, 0.11, 0.035)
    chili = Mat("chili", "#d8200f", 0.15, coat_weight=1.0)
    ball(chili, (0, 0, 0.19), 0.028)


def banhchung():
    m = Mat("dong", rough=0.5)
    y = m.node("ShaderNodeSeparateXYZ", 1, Vector=m.where())
    lines = m.math("SINE", m.math("ADD", m.math("MULTIPLY", y, 190), m.math("MULTIPLY", m.noise(3, 3), 8)))
    m.set("Base Color", m.mix(m.ramp(lines, (0.3, 0.0), (1.0, 0.4)), m.ramp(m.noise(3, 5, 0.6), (0.3, "#24501a"), (0.55, "#4a8428"), (0.78, "#8aac48")), "#9dbb5a"))
    m.bump(lines, 0.35, 0.008)
    m.bump(m.noise(3, 4), 0.4, 0.04)
    box(m, 1.0, 1.0, 0.34, round_=0.07, steps=5)
    # Folded leaves on top.
    slab(m, [(-0.47, -0.485), (0.2, -0.485), (0.06, 0.485), (-0.47, 0.485)], 0.012, (0, 0, 0.336), (0, 0, math.pi), 0.004, 1)
    slab(m, [(-0.47, -0.485), (0.16, -0.485), (0.02, 0.485), (-0.47, 0.485)], 0.014, (0, 0, 0.345), (0, 0, 0.0), 0.004, 1)
    string = Mat("string", rough=0.6)
    string.set("Base Color", string.ramp(string.noise(9, 3), (0.3, "#cdb377"), (0.7, "#f3e3b0")))
    for k in (-0.2, 0.2):
        for turn in (0, math.pi / 2):
            c, s = math.cos(turn), math.sin(turn)
            lift = 0.012 if turn else 0
            tube(string, [(c * a - s * k, s * a + c * k, z + (lift if z > 0.3 else 0)) for a, z in ((-0.515, 0.03), (-0.515, 0.27), (-0.45, 0.355), (0.45, 0.355), (0.515, 0.27), (0.515, 0.03))], 0.019, 10)
    for x, y in ((-0.2, -0.2), (0.2, 0.2), (-0.2, 0.2), (0.2, -0.2)):
        ball(string, (x, y, 0.385), (0.036, 0.036, 0.02))


def ga():
    m = Mat("chicken", rough=0.22, subsurface_weight=0.35, subsurface_scale=0.08, coat_weight=0.6)
    m.set("Base Color", m.ramp(m.noise(3.2, 5, 0.6), (0.3, "#e69a1c"), (0.52, "#f9c545"), (0.78, "#ffe39a")))
    m.bump(m.cells(34), 0.35, 0.014)
    m.bump(m.noise(6, 4), 0.35, 0.03)
    parts = [(-0.12, 0, 0.2, 0.5), (0.14, 0, 0.22, 0.44), (-0.3, 0, 0.16, 0.36)]
    for s in (-1, 1):
        # Thighs folded along the body, and wings.
        thigh = lambda v: (v.x, v.y * (1 - 0.35 * max(0, -v.x)), v.z * (1 - 0.35 * max(0, -v.x)))
        ball(m, (-0.27, 0.235 * s, 0.16), (0.235, 0.125, 0.135), (0, 0, -0.35 * s), shape=thigh)
        ball(m, (0.2, 0.27 * s, 0.17), (0.13, 0.065, 0.075), (0, 0, 0.5 * s))
        ball(m, (0.13, 0.31 * s, 0.13), (0.15, 0.05, 0.06), (0, 0, -0.35 * s))
    parts += [(0.42, 0.02, 0.2, 0.22), (0.53, 0.06, 0.2, 0.17), (0.62, 0.12, 0.21, 0.15), (0.69, 0.18, 0.23, 0.16)]
    drops(m, parts, fine=0.025)
    foot = Mat("foot", "#f0b02c", 0.35)
    for s in (-1, 1):
        tube(foot, bezier((-0.42, 0.17 * s, 0.14), (-0.56, 0.13 * s, 0.11), (-0.68, 0.14 * s, 0.05)), 0.028, 10)
        for k in (-0.5, 0, 0.5):
            leg(foot, (-0.67, 0.14 * s, 0.05), (-0.75, 0.14 * s + k * 0.09, 0.05), (-0.82, 0.14 * s + k * 0.16, 0.015), r=0.018)
    comb = Mat("comb", "#c81d14", 0.3, subsurface_weight=0.3, subsurface_scale=0.04)
    for k in range(4):
        ball(comb, (0.66 + k * 0.028, 0.2 + k * 0.012, 0.335 + 0.012 * math.sin(k * 1.2)), (0.024, 0.014, 0.04), (0, 0, 0.4))
    beak = Mat("beak", "#e8952a", 0.4)
    ball(beak, (0.8, 0.225, 0.24), (0.065, 0.028, 0.024), (0, 0, 0.42))
    for s in (-1, 1):
        ball(Mat("shut", "#5a3a10", 0.4), (0.735 - 0.02 * s, 0.205 + 0.062 * s, 0.29), (0.016, 0.006, 0.006), (0, 0, 0.42), fine=2)
    rose((0.87, 0.25, 0.24), 0.085)
    leaf(green("rose-leaf"), (0.84, 0.23, 0.2), -0.9, 0.17, 0.045)


def rose(at, r):
    m = Mat("rose", "#c10f1f", 0.45, sheen_weight=0.5, subsurface_weight=0.2, subsurface_scale=0.03)
    for i in range(15):
        a = i * 2.39996
        k = (i / 14) ** 0.8
        d = r * 0.72 * k
        ball(m, (at[0] + math.cos(a) * d, at[1] + math.sin(a) * d, at[2] + 0.035 * (1 - k)), (r * (0.16 + 0.36 * k), r * 0.13, r * (0.55 - 0.12 * k)), (0.35 * k, 0, a + math.pi / 2), fine=3)


def mam():
    m = Mat("brass", rough=0.26, metallic=1.0)
    n = 2048
    x, y = plane(n)
    rr, t = np.hypot(x, y), np.arctan2(y, x)
    h = np.ones((n, n), np.float32) * 0.5

    def cut(d, wide, deep):
        nonlocal h
        h = h - deep * np.clip(1 - np.abs(d) / wide, 0, 1)

    for r in (0.13, 0.155, 0.36, 0.38, 0.7, 0.72, 0.845):
        cut(rr - r, 0.006, 0.4)
    star = 0.22 + 0.09 * np.abs(((t / TAU * 14) % 1) - 0.5) * 2
    cut(rr - star, 0.008, 0.4)
    for k, r0, w in ((24, 0.78, 0.045), (36, 0.545, 0.13)):
        a = ((t / TAU * k) % 1 - 0.5) * TAU / k * rr
        d = np.hypot(a / (0.6 * w if k == 36 else 1.15 * w), (rr - r0) / w) - 1
        cut(d * w, 0.006, 0.35)
        cut((np.hypot(a / (0.3 * w if k == 36 else 0.6 * w), (rr - r0) / (w * 0.55)) - 1) * w, 0.005, 0.3)
    # Birds in a ring, as on a bronze drum, told by three strokes each.
    k = 12
    a = ((t / TAU * k + 0.5) % 1 - 0.5) * TAU / k * rr
    v = rr - 0.45
    cut(np.abs(v - 0.02 * np.cos(a * 34)) + np.clip(np.abs(a) - 0.085, 0, 1), 0.006, 0.0)
    pic = m.picture(image_of("engraving", np.clip(h, 0, 1), False))
    tone = m.ramp(m.noise(2.2, 6, 0.65), (0.3, "#b9812a"), (0.6, "#e8b95a"), (0.8, "#f8d98c"))
    m.set("Base Color", m.mix(m.ramp(pic, (0.1, 0.75), (0.48, 0.0)), tone, "#4a2c0c"))
    m.set("Roughness", m.ramp(m.noise(4, 7, 0.7), (0.3, 0.2), (0.7, 0.42)))
    m.bump(pic, 0.8, 0.03)
    m.bump(m.cells(7), 0.05, 0.02)
    r = 2.3
    o = lathe(m, [(0, 0.03), (r * 0.86, 0.03), (r * 0.885, 0.045), (r * 0.965, 0.24), (r * 0.985, 0.26), (r, 0.245), (r * 0.99, 0.21), (r * 0.9, 0.0), (0, 0.0)], steps=256)
    flat_uv(o, r)


WHOLES = {
    "lac": lac, "ruoi": ruoi, "tep": tep, "bun": bun, "lapxuong": lapxuong, "keo": keo, "quy": quy,
    "nhen": lambda: spider(0.62, curled=True), "duoi": duoi, "sau": sau, "chauchau": chauchau, "nhan": nhan,
    "trungcut": trungcut, "cachua": cachua, "toi": toi, "mut": mut, "nem": nem, "chay": chay, "dui": dui,
    "kem": kem, "xoai": xoai, "banhmi": banhmi, "dianem": dianem, "diaxoi": diaxoi, "gio": gio,
    "banhchung": banhchung, "ga": ga, "mam": mam,
}  # fmt: skip
