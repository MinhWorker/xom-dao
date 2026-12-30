"""The rooms of the nest, cut open and seen from the front, and the signs of the HUD.

Each room has four pictures: bare, and fuller twice more. python rooms.py <out folder> [name ...]
"""

import pathlib
import sys

from creatures import ant, crown, mound
from floors import new_things, wooden
from foods import bits, green, leaf, rice
from kit import *

FLOOR = -0.62


def look(at, to, wide, w, h, lens=50):
    scene = bpy.context.scene
    data = bpy.data.cameras.new("eye")
    o = bpy.data.objects.new("eye", data)
    bpy.context.collection.objects.link(o)
    o.location = at
    way = Vector(to) - Vector(at)
    o.rotation_euler = way.to_track_quat("-Z", "Y").to_euler()
    data.angle = 2 * math.atan(wide / 2 / way.length)
    scene.camera = o
    scene.render.resolution_x, scene.render.resolution_y = w, h


def lamp(at, power, color="#ffb45e", size=0.12):
    data = bpy.data.lights.new("lamp", "POINT")
    data.energy = power
    data.color = srgb(color)[:3]
    data.shadow_soft_size = size
    o = bpy.data.objects.new("lamp", data)
    bpy.context.collection.objects.link(o)
    o.location = at
    return o


def soil(name="soil", dark="#4a2814", light="#9a6236"):
    m = Mat(name, rough=0.95)
    m.set("Base Color", m.ramp(m.noise(2.4, 8, 0.66), (0.3, dark), (0.7, light)))
    m.bump(m.noise(9, 8, 0.7), 0.8, 0.06)
    m.bump(m.cells(11), 0.35, 0.03)
    return m


def rim(a):
    """How far the hole's edge is from its middle at an angle."""
    k = 1 + 0.07 * math.sin(a * 3 + 1) + 0.045 * math.sin(a * 5 + 2) + 0.025 * math.sin(a * 11)
    return 1.6 * k, (0.88 if math.sin(a) > 0 else 0.7) * k


def cave():
    """The cut face of the earth and the hollow behind it."""
    face, inside = soil("face", "#5a3820", "#a87446"), soil("inside", "#8c6444", "#d9ae84")
    n = 160
    verts, faces = [], []
    rows = 14
    for i in range(n):
        a = i / n * TAU
        rx, rz = rim(a)
        for j in range(rows):
            t = j / (rows - 1)
            k = 1 + t**1.5 * 2.4
            verts.append((math.cos(a) * rx * k, -0.09 * math.sin(min(1, t * 6) * math.pi / 2) - 0.03 * noise.noise(Vector((math.cos(a) * k * 3, math.sin(a) * k * 3, 1))) * 3, math.sin(a) * rz * k))
    for i in range(n):
        for j in range(rows - 1):
            faces.append((i * rows + j, ((i + 1) % n) * rows + j, ((i + 1) % n) * rows + j + 1, i * rows + j + 1))
    link("face", tidy(mesh_of("face", verts, faces)), face)
    verts, faces = [], []
    rows = 28
    for i in range(n):
        a = i / n * TAU
        rx, rz = rim(a)
        for j in range(rows + 1):
            b = j / rows * math.pi / 2
            c, d = math.cos(b), math.sin(b)
            p = Vector((math.cos(a) * rx * c**0.5, d * 1.5, math.sin(a) * rz * c**0.5))
            p *= 1 + 0.05 * noise.noise(p * 2.4)
            p.z = max(p.z, FLOOR + 0.03 * noise.noise(Vector((p.x * 3, p.y * 3, 2))))
            verts.append(p)
    for i in range(n):
        for j in range(rows):
            faces.append((i * (rows + 1) + j, i * (rows + 1) + j + 1, ((i + 1) % n) * (rows + 1) + j + 1, ((i + 1) % n) * (rows + 1) + j))
    link("inside", mesh_of("inside", verts, faces), inside)
    box(inside, 3.0, 1.4, 0.3, (0, 0.68, FLOOR - 0.3), round_=0)
    r = random.Random(4)
    stones = [Mat("stone" + str(i), c, 0.7) for i, c in enumerate(("#a08468", "#7c6a58", "#c9ab80", "#6b4a30"))]
    for i in range(70):
        a = r.random() * TAU
        rx, rz = rim(a)
        k = r.uniform(1.12, 1.9)
        ball(stones[i % 4], (math.cos(a) * rx * k, -0.08, math.sin(a) * rz * k), r.uniform(0.02, 0.085), rough=0.4, seed=i, fine=3)
    root = Mat("root", rough=0.8)
    root.set("Base Color", root.ramp(root.noise(6, 3), (0.3, "#9a7040"), (0.7, "#dcb67c")))
    for x, l in ((-1.05, 0.34), (-0.86, 0.22), (0.98, 0.3), (1.12, 0.2)):
        tube(root, bezier((x, 0.0, 1.3), (x + 0.04, -0.08, 0.95), (x - 0.05, -0.02, 0.72), (x + 0.03, 0.06, 0.8 - l)), lambda t: 0.028 * (1 - t) + 0.004, 8)


def place(caste, x, y, turn=0.0, long=0.8, step=1, z=FLOOR, tilt=0.0):
    e = group(new_things(lambda: ant(caste, step)), (x, y, z), (0, tilt, turn), long)
    return e


def eggs(spots, size=0.09):
    m = Mat("egg", "#fff4e0", 0.22, subsurface_weight=0.7, subsurface_scale=0.08, coat_weight=0.5)
    r = random.Random(1)
    one = ball(m, size=(size * 1.35, size, size), fine=4)
    for x, y, z in spots:
        copy(one, (x, y, z), (r.uniform(-0.3, 0.3), r.uniform(-0.3, 0.3), r.random() * 6), r.uniform(0.9, 1.1))
    bpy.data.objects.remove(one)


def heap_of(n, x, y, step=0.17, wide=5):
    out = []
    row = wide
    z = FLOOR + 0.09
    left = n
    k = 0
    while left > 0 and row > 0:
        for i in range(row):
            for j in range(max(1, 3 - k)):
                if left <= 0:
                    return out
                out.append((x + (i - (row - 1) / 2) * step * 1.15 + (j % 2) * 0.05, y + j * step * 0.85 + k * 0.05, z))
                left -= 1
        row -= 1
        k += 1
        z += step * 0.72
    return out


def tho(stage):
    eggs(heap_of((3, 9, 20, 30)[stage], -0.5, 0.18))
    place("tho", 0.72, 0.3, 2.9, 0.85)
    if stage > 0:
        eggs([(0.24, 0.05, FLOOR + 0.09)])
    if stage > 1:
        place("tho", -1.0, 0.75, -0.3, 0.75, 3)
    if stage > 2:
        eggs(heap_of(9, 0.95, 0.95, wide=3))
        place("tho", 0.2, 1.0, -2.4, 0.7, 2)


def ham(stage):
    stone = Mat("whet", rough=0.7)
    stone.set("Base Color", stone.ramp(stone.noise(4, 6), (0.3, "#7f8d92"), (0.7, "#b9c4c6")))
    box(stone, 1.0, 0.5, 0.22, (0.0, 0.5, FLOOR), (0, 0, 0.12), 0.05)
    place("tho", -0.62, 0.35, 0.35, 0.9, 2, tilt=-0.1)
    corn, _, _ = bits("ngo")
    r = random.Random(3)
    for i in range((2, 5, 9, 14)[stage]):
        x = r.uniform(0.5, 1.15) if i % 3 else r.uniform(-1.2, -0.8)
        o = corn(i)
        o.location = (x, r.uniform(-0.02, 0.6), FLOOR + 0.05)
        o.scale = (1.7,) * 3
        o.rotation_euler = (r.random(), r.random(), r.random() * 6)
    if stage > 0:
        place("tho", 0.66, 0.62, 2.8, 0.85, 4)
    if stage > 1:
        place("linh" if stage > 2 else "tho", 0.0, 1.05, -1.5, 0.8, 1)
    spark = Mat("spark", "#ffd86a", 0.5, emission_color="#ffc23a", emission_strength=6.0)
    for i in range(6 + stage * 4):
        ball(spark, (-0.16 + r.uniform(-0.12, 0.3), 0.4 + r.uniform(-0.1, 0.1), FLOOR + 0.3 + r.uniform(0, 0.4)), r.uniform(0.008, 0.02), fine=2)


def chan(stage):
    stick = wooden("match", ("#b98a4a", "#dcb473", "#f3d8a0"), 2)
    tip = Mat("tip", "#d8321e", 0.6)
    for i in range((1, 2, 3, 3)[stage]):
        x = (0.15, -0.72, 0.92)[i]
        for y in (0.06, 0.92):
            tube(stick, [(x, y, FLOOR), (x, y, FLOOR + 0.3)], 0.022, 8)
        tube(stick, [(x, 0.0, FLOOR + 0.25), (x, 1.0, FLOOR + 0.25)], 0.022, 8)
        ball(tip, (x, -0.02, FLOOR + 0.25), (0.035, 0.055, 0.035), fine=3)
    line = Mat("line", "#f7e8c4", 0.9)
    for y in (0.02, 0.5, 0.98):
        box(line, 2.5, 0.018, 0.006, (0, y, FLOOR + 0.012), round_=0)
    place("tho", -0.28, 0.27, 0.05, 0.8, 2, z=FLOOR + 0.32, tilt=-0.35)
    if stage > 0:
        place("tho", 0.62, 0.74, 0.0, 0.8, 5)
    if stage > 1:
        place("tho", -1.1, 0.74, 0.0, 0.8, 1)
    if stage > 2:
        place("linh", 0.85, 0.2, 0.0, 0.8, 3)


def cua(stage):
    wide = 0.34 + stage * 0.11
    glow = Mat("day", "#fff4cc", 1, emission_color="#fff0c0", emission_strength=5.0)
    lathe(glow, [(0, 0), (wide, 0)], (0.45, 0.85, 0.74), (0, 0, 0))
    data = bpy.data.lights.new("shaft", "SPOT")
    data.energy = 150
    data.color = srgb("#ffeab8")[:3]
    data.spot_size = 0.75 + stage * 0.12
    data.spot_blend = 0.6
    o = bpy.data.objects.new("shaft", data)
    bpy.context.collection.objects.link(o)
    o.location = (0.45, 0.8, 1.6)
    ramp = soil("ramp", "#7a4420", "#c98a4e")
    pts = bezier((-1.25, 0.35, FLOOR - 0.03), (-0.4, 0.5, FLOOR + 0.1), (0.2, 0.75, FLOOR + 0.55), (0.5, 0.95, 0.75))
    tube(ramp, pts, lambda t: 0.27 + 0.03 * math.sin(t * 40), 18)
    spots = [(0.14, 0.1), (0.42, 0.32), (0.66, 0.75), (0.85, 1.0), (0.02, 0.0), (0.54, 0.5)]
    for i in range((1, 2, 3, 3)[stage]):
        t = (0.42, 0.72, 0.12)[i]
        p, q = pts[int(t * 60)], pts[int(t * 60) + 8]
        d = (q - p).normalized()
        place("tho", p.x, p.y - 0.12, 0.15, 0.62, i * 2, z=p.z + 0.2, tilt=-math.asin(d.z))
    del spots
    if stage > 1:
        place("tho", 0.95, 0.35, 2.4, 0.7, 3)
    if stage > 2:
        place("tho", -0.95, 0.95, 0.4, 0.65, 3)
        place("linh", 0.35, 0.18, 0.0, 0.7, 1)


def mui(stage):
    clay = Mat("clay", rough=0.6)
    clay.set("Base Color", clay.ramp(clay.noise(4, 5), (0.3, "#a8562e"), (0.7, "#e09a64")))
    scent = Mat("scent", "#ff4fb8", 0.05, emission_color="#ff3aa8", emission_strength=2.6)
    band = Mat("band", "#fff0cc", 0.6)
    spots = [(-0.1, 0.5), (0.72, 0.62), (-0.88, 0.62), (0.36, 1.05), (-0.5, 1.05)]
    for i in range((1, 2, 3, 5)[stage]):
        x, y = spots[i]
        k = 1.0 if i < 3 else 0.9
        lathe(clay, [(0, 0), (0.2 * k, 0), (0.32 * k, 0.2 * k), (0.3 * k, 0.4 * k), (0.2 * k, 0.52 * k), (0.25 * k, 0.6 * k), (0.21 * k, 0.6 * k), (0.17 * k, 0.5 * k)], (x, y, FLOOR))
        lathe(scent, [(0, 0.53 * k), (0.19 * k, 0.53 * k)], (x, y, FLOOR))
        lathe(band, [(0.325 * k, 0.21 * k), (0.335 * k, 0.24 * k), (0.325 * k, 0.27 * k)], (x, y, FLOOR))
        lamp((x, y, FLOOR + 0.8), 4, "#ff7ac8", 0.1)
        for j in range(5):
            ball(scent, (x + math.sin(j * 2.1 + i) * 0.13, y, FLOOR + 0.72 + j * 0.1), 0.03 * (1 - j * 0.14), fine=2)
    place("tho", 0.68 if stage == 0 else 0.3, 0.12, 2.8, 0.72, 2)


def chua(stage):
    petal = Mat("cushion", "#e2405e", 0.6, sheen_weight=0.6)
    ball(petal, (0.05, 0.55, FLOOR + 0.05), (0.98, 0.5, 0.13), rough=0.05)
    gold = Mat("gold", "#ffc22e", 0.2, metallic=1.0)
    tube(gold, [(0.05 + math.cos(a / 80 * TAU) * 0.98, 0.55 + math.sin(a / 80 * TAU) * 0.5, FLOOR + 0.05) for a in range(80)], 0.02, 8, close=True)
    if stage == 0:
        egg = Mat("cocoon", "#fff0d0", 0.3, subsurface_weight=0.7, subsurface_scale=0.1, coat_weight=0.5)
        ball(egg, (0.05, 0.55, FLOOR + 0.35), (0.42, 0.24, 0.24), (0, 0, 0.2))
        crown((0.05, 0.52, FLOOR + 0.57), 0.13, gold)
        return
    place("chua", 0.12, 0.5, -0.35, 1.3, 1, z=FLOOR + 0.13)
    eggs(heap_of((3, 8, 14)[stage - 1], -0.98, 0.35, wide=3), 0.08)
    if stage > 1:
        place("tho", 1.05, 0.9, 3.0, 0.6, 1)
    if stage > 2:
        place("tho", 0.75, 0.02, 2.6, 0.55, 3)
        place("tho", -0.5, 1.15, -0.8, 0.6, 3)


def linh(stage):
    stick = wooden("spear", ("#b98a4a", "#dcb473", "#f3d8a0"), 2)
    for s in (-1, 1):
        tube(stick, [(0.95 + 0.25 * s, 1.0, FLOOR), (0.95 - 0.12 * s, 1.05, 0.35)], lambda t: 0.026 * (1 - max(0, t - 0.85) * 6), 8)
    shield = Mat("seed", rough=0.3, coat_weight=0.5)
    shield.set("Base Color", shield.ramp(shield.noise(5, 2), (0.4, "#4a0c0c"), (0.6, "#a8261c")))
    ball(shield, (0.95, 0.94, FLOOR + 0.36), (0.2, 0.04, 0.26), (-0.15, 0, 0))
    spots = [(-0.3, 0.3), (0.5, 0.42), (-1.0, 0.5), (0.1, 0.85), (-0.62, 0.95)]
    for i in range((0, 1, 3, 5)[stage]):
        x, y = spots[i]
        place("linh", x, y, -0.42, 0.86, i)


def trinhsat(stage):
    bark = wooden("twig", ("#5a3214", "#8f5a2a", "#bd8748"), 1.5, 0.7, coat=0)
    tube(bark, bezier((-0.05, 0.55, FLOOR - 0.05), (0.02, 0.55, -0.2), (-0.04, 0.55, 0.25)), lambda t: 0.09 - 0.025 * t, 14)
    top = 0.24
    if stage:
        slab(bark, blob_circle(0.42), 0.05, (-0.02, 0.55, top), round_=0.015)
        place("tho", -0.02, 0.5, -0.5, 0.72, 1, z=top + 0.05)
        rungs = wooden("rung", ("#b98a4a", "#dcb473", "#f3d8a0"), 2)
        for i in range(5):
            tube(rungs, [(-0.15, 0.42, FLOOR + 0.12 + i * 0.15), (0.15, 0.42, FLOOR + 0.12 + i * 0.15)], 0.017, 8)
    m = green("lookleaf")
    for i in range((1, 2, 4, 6)[stage]):
        a = (0.5, 2.7, -0.2, 3.3, 0.9, 2.2)[i]
        leaf(m, (0.0, 0.55, -0.1 - (i % 3) * 0.12), a, 0.5, 0.13, tilt=(0.5, -0.3))
    if stage < 1:
        place("tho", -0.75, 0.35, 0.3, 0.75, 1)
    if stage > 1:
        place("tho", 0.85, 0.4, 2.9, 0.75, 3)
    if stage > 2:
        place("tho", -0.92, 0.5, 0.1, 0.72, 2)


def blob_circle(r, n=40):
    return [(math.cos(i / n * TAU) * r * (1 + 0.04 * math.sin(i)), math.sin(i / n * TAU) * r * 0.7) for i in range(n)]


ROOMS = {"tho": tho, "ham": ham, "chan": chan, "cua": cua, "mui": mui, "chua": chua, "linh": linh, "trinhsat": trinhsat}


def room(name, stage, path):
    fresh(48)
    cave()
    ROOMS[name](stage)
    sky("#fff0de", 0.9, "#b98a62")
    panel((-1.6, -3.2, 2.6), (2, 1.6), 150, "#fff4e4", (0, 0.6, -0.2))
    lamp((0.0, 0.25, 0.55), 22, "#ffd49a", 0.2)
    if name != "mui":
        lamp((0.9, 0.9, 0.35), 9, "#ffbe80", 0.2)
    look((0, -5.2, 1.35), (0, 0.4, -0.02), 3.5, 480, 284)
    shoot(path)


# ---------------------------------------------------------------- signs


def sign_moi():
    """Food: grains on a leaf."""
    leaf(green("plate"), (-0.75, -0.05, 0.02), 0.12, 1.5, 0.42, 0.08)
    kinds = ["com", "ngo", "vun"]
    r = random.Random(8)
    for i in range(9):
        make, _, _ = bits(kinds[i % 3])
        o = make(i)
        o.scale = (2.7,) * 3
        a = i * 2.4
        d = 0.13 * math.sqrt(i)
        o.location = (math.cos(a) * d * 1.3, math.sin(a) * d, 0.24 + 0.17 * max(0, 1 - i / 4))
        o.rotation_euler = (r.uniform(-0.3, 0.3), r.uniform(-0.3, 0.3), r.random() * 6)


def sign_to():
    mound()
    e = group([o for o in bpy.context.scene.objects if o.parent is None], (0, 0, 0), size=0.95)
    e.scale = (0.95, 0.95, 1.5)
    place("tho", 0.02, -0.08, -1.2, 0.85, 1, z=0.42, tilt=-0.5)


def sign_ant(caste):
    def make():
        place(caste, -0.03, 0, -0.95, 1.55, 1, z=0)

    return make


def sign_sua():
    """Royal jelly in a cup of gold."""
    gold = Mat("gold", "#f2b02a", 0.22, metallic=1.0)
    lathe(gold, [(0, 0), (0.34, 0), (0.36, 0.05), (0.12, 0.14), (0.12, 0.24), (0.42, 0.42), (0.55, 0.72), (0.56, 0.86), (0.5, 0.86), (0.42, 0.6)], steps=72)
    m = Mat("jelly", "#fff2c0", 0.06, subsurface_weight=0.6, subsurface_scale=0.15, coat_weight=1.0)
    ball(m, (0, 0, 0.8), (0.48, 0.48, 0.22))
    drops(m, [(0, 0, 0.98, 0.36), (0.07, 0.0, 1.16, 0.2), (0.13, 0, 1.27, 0.1)], fine=0.03)


def sign_nha():
    wall = Mat("wall", "#ffe9bf", 0.6)
    roof = Mat("roof", rough=0.55)
    x = roof.node("ShaderNodeSeparateXYZ", 0, Vector=roof.where())
    roof.set("Base Color", roof.ramp(roof.noise(5, 3), (0.3, "#c23a1c"), (0.7, "#ee6a3a")))
    roof.bump(roof.math("SINE", roof.math("MULTIPLY", x, 44)), 0.8, 0.04)
    box(wall, 1.15, 0.9, 0.72, (0, 0, 0), round_=0.03)
    for s in (-1, 1):
        box(roof, 1.5, 0.82, 0.08, (0, 0.33 * s, 0.86), (-0.72 * s, 0, 0), 0.03)
    slab(wall, [(-0.45, 0), (0.45, 0), (0, 0.4)], 1.1, (-0.55, 0, 0.7), (math.pi / 2, 0, math.pi / 2), 0)
    door = Mat("door", "#2f7fb8", 0.35, coat_weight=0.5)
    box(door, 0.3, 0.05, 0.5, (-0.26, -0.45, 0), round_=0.015)
    glass = Mat("pane", "#ffe27a", 0.2, emission_color="#ffcf4a", emission_strength=0.8)
    box(glass, 0.32, 0.05, 0.28, (0.27, -0.45, 0.26), round_=0.02)
    box(door, 0.03, 0.06, 0.28, (0.27, -0.455, 0.26), round_=0)
    box(door, 0.32, 0.06, 0.03, (0.27, -0.455, 0.385), round_=0)


def sign_so():
    cover = Mat("cover", "#c5301f", 0.45, coat_weight=0.4)
    paper = Mat("paper", "#fff5dc", 0.8)
    box(cover, 1.05, 1.35, 0.05, (0, 0, 0), round_=0.02)
    box(paper, 0.98, 1.26, 0.16, (0.01, 0, 0.05), round_=0.01)
    box(cover, 1.05, 1.35, 0.05, (0, 0, 0.21), round_=0.02)
    tube(cover, [(-0.52, -0.67, 0.13), (-0.52, 0.67, 0.13)], 0.13, 16)
    gold = Mat("gold", "#f7c64a", 0.3, metallic=0.8)
    e = group(new_things(lambda: ant("tho", 1)), (0.08, 0.0, 0.26), (0, 0, 1.2), 0.85)
    for o in e.children:
        if hasattr(o.data, "materials"):
            o.data.materials.clear()
            o.data.materials.append(gold.m)
    e.scale = (0.85, 0.85, 0.25)


SIGNS = {
    "moi": (sign_moi, 1.6, 0.16), "to": (sign_to, 1.85, 0.2), "tho": (sign_ant("tho"), 1.95, 0.2),
    "linh": (sign_ant("linh"), 1.98, 0.2), "chua": (sign_ant("chua"), 2.2, 0.26), "sua": (sign_sua, 1.75, 0.6),
    "nha": (sign_nha, 1.9, 0.5), "so": (sign_so, 1.8, 0.1),
}  # fmt: skip


def sign(name, path, size=192):
    fresh(64)
    make, wide, mid = SIGNS[name]
    make()
    sky("#fff6ea", 0.95, "#c9a47c")
    sun(3.6, "#fff0d4", height=50, toward=-20, soft=12)
    panel((-3, -2, 4), (3, 3), 160, "#fff6e6", (0, 0, 0.3))
    look((0, -7.4, 3.2) if name == "nha" else (0, -5.5, 5.6), (0, 0, mid), wide, size, size)
    shoot(path, clear=True)


if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    only = sys.argv[2:]
    for name in ROOMS:
        for stage in range(4):
            if not only or name in only or f"{name}{stage}" in only:
                room(name, stage, out / f"room-{name}-{stage}.png")
    for name in SIGNS:
        if not only or "signs" in only:
            sign(name, out / f"sign-{name}.png")
