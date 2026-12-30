"""The colony, its enemies, what comes down on them, and the heap over the nest. Heads point along +x."""

from foods import leg, skin, spider
from kit import *

#: Steps of a gait; one more lies on its back.
STEPS = 8

HUES = {
    # Of the abdomen, of the head and chest, of the legs.
    "tho": (("#3a1508", "#8a3d16", "#d07a32"), ("#5e2410", "#b2582a"), "#3d190b"),
    "linh": (("#0f0a0c", "#2d1c1d", "#6a4a44"), ("#8e1608", "#e04a1e"), "#1d1010"),
    "lua": (("#7a0e04", "#d8300e", "#ff7a34"), ("#a81a06", "#f25a20"), "#7c1406"),
    "chua": (("#5a2608", "#b0641c", "#f0b04a"), ("#7a3410", "#cc7a30"), "#4a200c"),
}


def shell(name, tones, bands=0.0):
    m = Mat(name, rough=0.24, coat_weight=0.7, subsurface_weight=0.15, subsurface_scale=0.05)
    m.set("Coat Roughness", 0.12)
    up = m.node("ShaderNodeSeparateXYZ", 2, Vector=m.node("ShaderNodeNewGeometry", "Normal"))
    if len(tones) == 3:
        m.set("Base Color", m.ramp(up, (0.05, tones[0]), (0.72, tones[1]), (1.0, tones[2])))
    else:
        m.set("Base Color", m.ramp(up, (0.05, tones[0]), (0.9, tones[1])))
    if bands:
        x = m.node("ShaderNodeSeparateXYZ", 0, Vector=m.where())
        w = m.math("SINE", m.math("MULTIPLY", x, bands))
        dark = m.b.inputs["Base Color"].links[0].from_socket
        m.set("Base Color", m.mix(m.ramp(w, (0.72, 0.0), (0.97, 0.8)), dark, tones[0]))
        m.bump(w, 0.35, 0.03)
    m.bump(m.noise(30, 2), 0.05, 0.01)
    return m


def ant(caste, step=0, still=False):
    """An ant one unit long. `step` runs to STEPS; STEPS itself is flat on its back."""
    back, front, limbs = HUES[caste]
    down = step == STEPS
    beat = step / STEPS * TAU
    queen = caste == "chua"
    big = 1.42 if caste == "linh" else 1.0
    rear = shell("rear", back, 0)
    head = shell("head", front)
    limb = Mat("limb", limbs, 0.35, coat_weight=0.3)
    # Abdomen in overlapping plates.
    n = 5
    length, wide = (0.33, 0.185) if queen else (0.215, 0.15)
    mid = -0.42 if queen else -0.29
    tail = lambda v: (v.x, v.y * (1 - 0.22 * max(0, -v.x) ** 2), v.z)
    ball(rear, (mid, 0, 0.17), (length, wide, wide * 0.95), fine=5, shape=tail)
    for i in range(1, n):
        t = i / n * 2 - 1
        r = math.sqrt(1 - t * t)
        ring = [(mid + t * length, math.cos(a) * r * wide * 1.004, 0.17 + math.sin(a) * r * wide * 0.955) for a in (k / 40 * TAU for k in range(40))]
        tube(Mat("seam", back[0], 0.3), ring, 0.0075, 8, close=True)
    ball(head, (-0.055, 0, 0.15), (0.04, 0.04, 0.05))
    ball(head, (0.055, 0, 0.165), (0.115, 0.078, 0.082))
    ball(head, (0.29, 0, 0.17), (0.125 * (1 + (big - 1) * 0.55), 0.118 * big, 0.1 * (1 + (big - 1) * 0.4)), fine=5,
         shape=lambda v: (v.x, v.y * (1 - 0.22 * v.x) , v.z))  # fmt: skip
    eye = Mat("eye", "#080403", 0.05, coat_weight=1.0)
    for s in (-1, 1):
        ball(eye, (0.325, 0.086 * s * big, 0.215 + 0.02 * (big - 1)), (0.034, 0.024, 0.03), fine=3)
        jaw = 0.036 if caste in ("linh", "lua") else 0.024
        tip = 0.39 + 0.05 * (big - 1)
        tube(limb, bezier((tip, 0.05 * s * big, 0.14), (tip + 0.07 * big, 0.06 * s * big, 0.13), (tip + 0.1 * big, 0.012 * s, 0.125), steps=8), lambda t, j=jaw: j * (1 - 0.8 * t), 10)
        wave = 0 if down else math.sin(beat + s) * 0.03
        tube(limb, bezier((0.37, 0.045 * s, 0.24), (0.43, 0.14 * s + wave * 0.5, 0.29), (0.5, 0.16 * s + wave, 0.27), (0.62, 0.15 * s + wave * 2, 0.23), steps=6), 0.0155, 8)
        for k in range(3):
            swing = 0 if down else math.sin(beat + ((k + (s > 0)) % 2) * math.pi)
            lift = 0 if down else max(0, math.cos(beat + ((k + (s > 0)) % 2) * math.pi)) * 0.05
            x = 0.13 - k * 0.08
            reach = (0.24, 0.02, -0.26)[k]
            out = (0.36, 0.4, 0.37)[k] * (0.55 if down else 1)
            knee = (x + reach * 0.5 + swing * 0.045, 0.21 * s * (0.8 if down else 1), 0.27 + lift)
            foot = (x + reach * 1.15 + swing * 0.1, out * s, 0.02 + lift)
            tube(limb, [(x, 0.05 * s, 0.13), knee], lambda t: 0.027 - 0.006 * t, 10)
            ball(limb, knee, 0.022, fine=2)
            tube(limb, [knee, foot], lambda t: 0.021 - 0.011 * t, 10)
    if queen:
        gold = Mat("gold", "#ffc22e", 0.18, metallic=1.0)
        crown((0.27, 0, 0.27), 0.085, gold)


def crown(at, r, gold):
    verts, faces = [], []
    n = 60
    for i in range(n):
        a = i / n * TAU
        peak = 0.55 + 0.75 * abs(((i / n * 5) % 1) - 0.5) * 2
        for z, k in ((0, 1.0), (peak * r, 1.22)):
            verts.append((math.cos(a) * r * k, math.sin(a) * r * k, z))
    for i in range(n):
        j = (i + 1) % n
        faces.append((i * 2, j * 2, j * 2 + 1, i * 2 + 1))
    o = link("crown", mesh_of("crown", verts, faces), gold, at, (0, 0.12, 0), soft=False)
    o.modifiers.new("thick", "SOLIDIFY").thickness = 0.012
    ruby = Mat("ruby", "#e01f3a", 0.05, coat_weight=1.0)
    for i in range(5):
        a = i / 5 * TAU
        ball(gold, (at[0] + math.cos(a) * r * 1.26, at[1] + math.sin(a) * r * 1.26, at[2] + r * 1.33), r * 0.17, fine=3)
        a += TAU / 10
        ball(ruby, (at[0] + math.cos(a) * r * 1.06, at[1] + math.sin(a) * r * 1.06, at[2] + r * 0.25), r * 0.15, fine=3)


def web():
    """Threads 1.1 around."""
    m = Mat("silk", "#ffffff", 0.4, emission_strength=0.0)
    r = random.Random(6)
    spokes = []
    for i in range(13):
        a = (i + r.uniform(-0.25, 0.25)) / 13 * TAU
        spokes.append((a, r.uniform(0.95, 1.12)))
        tube(m, [(0, 0, 0.03), (math.cos(a) * spokes[-1][1], math.sin(a) * spokes[-1][1], 0.01)], 0.0055, 6)
    for k in range(1, 9):
        for i in range(13):
            (a, la), (b, lb) = spokes[i], spokes[(i + 1) % 13]
            d = k / 8.6 * 0.95
            p, q = Vector((math.cos(a), math.sin(a), 0.02)) * la * d, Vector((math.cos(b), math.sin(b), 0.02)) * lb * d
            mid = (p + q) / 2 * 0.93
            tube(m, bezier(p, mid, q, steps=5), 0.004, 5)
    dew = clear_mat("dew", ior=1.4)
    for _ in range(26):
        a, l = r.choice(spokes)
        d = r.uniform(0.2, 0.95) * l
        ball(dew, (math.cos(a) * d, math.sin(a) * d, 0.03), r.uniform(0.012, 0.026), fine=3)


def gecko(step=0, steps=4):
    m = skin("gecko")
    beat = step / steps * TAU
    bend = lambda x: 0.07 * math.sin(x * 4.2 + beat)
    # Body and tail in one line of rings.
    line, sizes = [], []
    for i in range(60):
        x = 0.52 - i / 59 * 1.62
        line.append((x, bend(x) * (0.4 if x > 0.1 else 1 + max(0, -x - 0.3) * 1.6), 0.1))
        if x > 0.42:
            k = 0.075
        elif x > -0.42:
            k = 0.08 + 0.06 * math.sin((0.42 - x) / 0.84 * math.pi)
        else:
            k = 0.08 * (1 - (-x - 0.42) / 0.7) ** 0.7 + 0.004
        sizes.append(k)
    body = tube(m, line, lambda t: sizes[min(59, round(t * 59))], 28)
    for v in body.data.vertices:
        v.co.z = 0.1 + (v.co.z - 0.1) * 0.72
    ball(m, (0.62, bend(0.62) * 0.4, 0.11), (0.17, 0.115, 0.08), fine=5, shape=lambda v: (v.x, v.y * (1 - 0.42 * max(0, v.x) ** 1.5), v.z * (1 - 0.35 * max(0, v.x))))
    gold = Mat("iris", rough=0.05, coat_weight=1.0)
    x = gold.node("ShaderNodeSeparateXYZ", 1, Vector=gold.where())
    gold.set("Base Color", gold.ramp(gold.math("ABSOLUTE", x), (0.05, "#050302"), (0.12, "#e8a820")))
    for s in (-1, 1):
        ball(gold, (0.645, bend(0.62) * 0.4 + 0.082 * s, 0.165), (0.042, 0.036, 0.036))
        for k, x0 in enumerate((0.3, -0.34)):
            swing = math.sin(beat + (k + (s > 0)) * math.pi) * 0.11
            y0 = bend(x0) * 0.8
            knee = (x0 + (0.05 if k == 0 else -0.06) + swing * 0.5, y0 + 0.24 * s, 0.1)
            foot = (x0 + (0.18 if k == 0 else 0.06) + swing, y0 + 0.37 * s, 0.025)
            tube(m, bezier((x0, y0 + 0.06 * s, 0.09), knee, foot), lambda t: 0.05 - 0.02 * t, 14)
            for f in range(5):
                a = (f - 2) * 0.5 + 0.45 * s
                tip = (foot[0] + math.cos(a) * 0.085, foot[1] + math.sin(a) * 0.085, 0.015)
                tube(m, [foot, tip], 0.012, 8)
                ball(m, tip, (0.021, 0.021, 0.01), fine=2)


def chick(step=0, steps=4):
    def fuzz(name, *tones):
        m = Mat(name, rough=0.8, sheen_weight=0.5, subsurface_weight=0.25, subsurface_scale=0.06)
        m.set("Base Color", m.ramp(m.noise(5, 6, 0.66), (0.3, tones[0]), (0.52, tones[1]), (0.75, tones[2])))
        # Down lies backwards in short strokes.
        m.bump(m.noise(16, 5, 0.7, at=m.moved(m.where(), (0.45, 1.6, 1.6))), 0.9, 0.035)
        return m

    down = fuzz("down", "#f7b518", "#ffd83e", "#fff2a6")
    wing = fuzz("wing", "#e58f0c", "#f9bb28", "#ffe07a")
    orange = Mat("orange", "#f07a14", 0.35, coat_weight=0.4)
    beat = step / steps * TAU
    peck = step == steps
    for s in (-1, 1):
        swing = 0 if peck else math.sin(beat + (s > 0) * math.pi) * 0.2
        foot = (0.05 + swing, 0.2 * s, 0.02)
        tube(orange, [(-0.02, 0.12 * s, 0.2), foot], 0.024, 10)
        for k in (-0.6, 0, 0.6):
            tube(orange, [foot, (foot[0] + 0.15 * math.cos(k), foot[1] + 0.15 * math.sin(k), 0.012)], lambda t: 0.024 - 0.012 * t, 8)
    ball(down, (-0.1, 0, 0.32), (0.31, 0.235, 0.24), rough=0.07, freq=4, fine=6, shape=lambda v: (v.x, v.y * (1 - 0.3 * max(0, -v.x)), v.z))
    hx, hz = (0.3, 0.42) if peck else (0.2, 0.52)
    ball(down, (hx, 0, hz), (0.17, 0.168, 0.16), rough=0.06, freq=4, fine=6)
    for k in (-0.5, 0, 0.5):
        ball(wing, (-0.43, 0.075 * k, 0.36), (0.12, 0.035, 0.03), (0, 0, -k * 0.7), rough=0.1)
    for s in (-1, 1):
        flap = 0.55 if peck else 0.16
        for k in range(3):
            ball(wing, (-0.13 - k * 0.06, (0.235 + k * 0.004) * s, 0.42 - k * 0.035), (0.17 - k * 0.02, 0.05, 0.08), (0, 0, (flap + k * 0.1) * s), rough=0.08, seed=k, fine=5)
    for k in (-1, 0, 1):
        tube(down, bezier((hx - 0.02, 0.012 * k, hz + 0.14), (hx - 0.07, 0.03 * k, hz + 0.2), (hx - 0.13, 0.06 * k, hz + 0.2), steps=5), lambda t: 0.012 * (1 - t) + 0.002, 6)
    ball(orange, (hx + 0.2, 0, hz), (0.11, 0.058, 0.045), shape=lambda v: (v.x, v.y * (1 - 0.65 * max(0, v.x)), v.z * (1 - 0.5 * max(0, v.x))))
    for s in (-1, 1):
        ball(Mat("bead", "#070403", 0.05, coat_weight=1.0), (hx + 0.075, 0.115 * s, hz + 0.09), 0.036)
        ball(Mat("blush", "#ff8a5a", 0.8), (hx + 0.02, 0.15 * s, hz + 0.04), (0.035, 0.02, 0.03))


def sandal():
    """A plastic house sandal about 2.6 long."""
    sole = Mat("foam", "#2f86d8", 0.55)
    sole.bump(sole.cells(9), 0.12, 0.02)
    top = Mat("top", rough=0.5)
    top.set("Base Color", "#ffd84a")
    waves = top.math("SINE", top.math("MULTIPLY", top.node("ShaderNodeSeparateXYZ", 0, Vector=top.where()), 60))
    top.bump(waves, 0.35, 0.02)

    def outline(k):
        pts = []
        for i in range(90):
            a = i / 90 * TAU
            x, y = math.cos(a) * 1.3, math.sin(a)
            w = 0.5 - 0.1 * math.cos((x + 0.35) * 2.3) + 0.06 * x + (0.05 * math.sin(x * 2) if y > 0 else 0)
            pts.append((x - (1 - k) * 0.06 * math.cos(a), y * w * k))
        return pts

    slab(sole, outline(1), 0.13, round_=0.05, steps=4)
    slab(top, outline(0.93), 0.05, (0, 0, 0.13), round_=0.02)
    strap = Mat("strap", "#2f86d8", 0.28, coat_weight=0.4)
    for s in (-1, 1):
        tube(strap, bezier((0.86, 0, 0.17), (0.62, 0.16 * s, 0.38), (0.15, 0.38 * s, 0.36), (-0.22, 0.47 * s, 0.14)), lambda t: 0.062 + 0.02 * math.sin(t * math.pi), 14)
    ball(strap, (0.87, 0, 0.2), (0.075, 0.075, 0.06))


def tumbler():
    """A heavy glass upside up, 1.15 around."""
    m = clear_mat("glass", "#e6f4f0", 0.02, 1.45, 0.1)
    lathe(m, [(0, 0.0), (0.92, 0.0), (0.98, 0.05), (1.12, 1.7), (1.1, 1.74), (1.04, 1.7), (0.9, 0.3), (0, 0.26)], steps=128)
    tea = clear_mat("tea", "#e0912a", 0.01, 1.33)
    lathe(tea, [(0, 0.27), (0.895, 0.31), (0.97, 1.05), (0, 1.05)], steps=96)
    ice = clear_mat("ice", "#f4fbff", 0.08, 1.31)
    for i, (x, y) in enumerate(((0.3, 0.25), (-0.35, 0.1), (0.1, -0.42))):
        box(ice, 0.46, 0.46, 0.42, (x, y, 0.82), (0.3 * i, 0.2, i), 0.06, 4)


def honey():
    m = Mat("honey", "#ffb70f", 0.04, coat_weight=1.0, emission_color="#ff9a00", emission_strength=0.25)
    drops(m, [(0, 0, 0, 0.4), (0.2, 0.08, 0, 0.27), (-0.2, 0.1, 0, 0.26), (0.05, -0.2, 0, 0.25), (-0.13, -0.16, 0, 0.18), (0.36, -0.1, 0, 0.12)], size=(1, 1, 0.5), fine=0.02)


def mound():
    """Grains of earth heaped around the hole, 0.75 around."""
    r = random.Random(12)
    tones = []
    for i, c in enumerate(("#8c5226", "#a86a34", "#c48a4c", "#6a3a1a", "#d8a566")):
        m = Mat("earth" + str(i), c, 0.9)
        m.bump(m.noise(14, 4), 0.6, 0.03)
        tones.append(ball(m, size=0.045, rough=0.6, seed=i, freq=1.4, fine=3))
    base = Mat("base", "#7a461f", 0.95)
    base.bump(base.noise(18, 6), 0.8, 0.03)

    def height(d):
        return 0.34 * math.exp(-((d - 0.24) ** 2) / (0.026 if d < 0.24 else 0.075)) if d < 0.72 else 0

    lathe(base, [(d / 40 * 0.66, height(d / 40 * 0.66) - 0.04 - 0.1 * max(0, d / 40 - 0.8)) for d in range(41)], wave=lambda a, i: 1 + 0.05 * math.sin(a * 5 + 1) + 0.03 * math.sin(a * 9))
    lathe(Mat("dark", "#120602", 1.0), [(0, 0.045), (0.1, 0.05), (0.15, 0.11)])
    for i in range(1500):
        a, d = r.random() * TAU, r.uniform(0.13, 0.72) ** 1.0
        if d > 0.55 and r.random() < (d - 0.55) * 4:
            continue
        copy(tones[r.randrange(5)], (math.cos(a) * d, math.sin(a) * d, height(d) - 0.005), (r.random() * 6, r.random() * 6, 0), r.uniform(0.5, 1.15))
    for i in range(130):
        a, d = r.random() * TAU, r.uniform(0.66, 0.98)
        copy(tones[r.randrange(5)], (math.cos(a) * d, math.sin(a) * d, 0.012), (r.random() * 6, r.random() * 6, 0), r.uniform(0.25, 0.65))
    for o in tones:
        bpy.data.objects.remove(o)


THINGS = {
    **{f"{c}{i}": (lambda c=c, i=i: ant(c, i)) for c in ("tho", "linh", "lua") for i in range(STEPS + 1)},
    "chua": lambda: ant("chua", 1),
    **{f"nhen{i}": (lambda i=i: spider(1.0, i)) for i in range(4)},
    **{f"thachsung{i}": (lambda i=i: gecko(i)) for i in range(4)},
    **{f"gacon{i}": (lambda i=i: chick(i)) for i in range(5)},
    "web": web, "dep": sandal, "coc": tumbler, "honey": honey, "mound": mound,
}  # fmt: skip
