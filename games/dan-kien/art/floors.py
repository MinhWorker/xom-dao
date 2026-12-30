"""The six places of the house, each with what stands in it, lit through a window or by the sky.

    python floors.py <out folder> [zone ...] [--quick]

Blocks stand where ZONES in content.ts has them. Each picture covers FRAME around the map's middle.
"""

import json
import pathlib
import sys

from creatures import sandal
from foods import bits, fried, green, leaf, paint, plane, flat_uv
from kit import *

FRAME = (1664, 1000)
SHARP = 1.6
MIDDLE = (600, 320)
#: How high the eye is over the floor.
EYE = 60.0


def at(x, y, z=0.0):
    return (x / 100, -y / 100, z)


def hexed(pixels, color):
    return np.array([int(color[i : i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


# ---------------------------------------------------------------- light


def window(cx, cy, w, h, panes=(2, 3), turn=0.0, bar=0.2, high=6.5, way=None):
    """Shade over the whole floor but for a window's panes, whose light falls around (cx, cy)."""
    dark = Mat("dark", "#000000", 1.0)
    d = way or sunway()
    shift = Vector((d.x, d.y, 0)) / -d.z * high
    holder = []

    def put(x, y, a, b):
        o = box(dark, a, b, 0.02, (x, y, 0), round_=0)
        o.visible_camera = o.visible_glossy = o.visible_transmission = o.visible_diffuse = False
        holder.append(o)

    far = 40
    put(-far / 2 - w / 2, 0, far, far * 2)
    put(far / 2 + w / 2, 0, far, far * 2)
    put(0, far / 2 + h / 2, w, far)
    put(0, -far / 2 - h / 2, w, far)
    for i in range(1, panes[0]):
        put(-w / 2 + w * i / panes[0], 0, bar, h)
    for i in range(1, panes[1]):
        put(0, -h / 2 + h * i / panes[1], w, bar)
    e = group(holder, (cx / 100 - shift.x, -cy / 100 - shift.y, high), (0, 0, turn))
    return e, put


def sunway(height=44, toward=-42):
    away = math.radians(90 - height)
    t = math.radians(toward)
    return Vector((math.cos(t) * math.sin(away), math.sin(t) * math.sin(away), -math.cos(away)))


def leaves_above(seed, spots, high=9.0):
    """Only the shadows of branches."""
    m = Mat("leafshade", "#000000", 1)
    r = random.Random(seed)
    d = sunway()
    shift = Vector((d.x, d.y, 0)) / -d.z * high
    for x, y, n, spread in spots:
        for _ in range(n):
            a = r.random() * TAU
            f = math.sqrt(r.random()) * spread
            o = leaf(m, (x / 100 - shift.x + math.cos(a) * f, -y / 100 - shift.y + math.sin(a) * f, high + r.uniform(-1.5, 1.5)), r.random() * TAU, r.uniform(0.7, 1.3), r.uniform(0.16, 0.3), tilt=(r.uniform(-0.7, 0.7), r.uniform(-0.7, 0.7)))
            o.visible_camera = o.visible_glossy = o.visible_diffuse = o.visible_transmission = False


def lights(sunny=3.4, tone="#ffe6bd", around=0.8, cool="#e9eef2", low="#c4a688"):
    sky(cool, around, low)
    sun(sunny, tone, height=44, toward=-42, soft=1.8)
    panel((-7, 6, 11), (6, 4), 420, "#fff8ec", (6, -3.2, 0))
    glint((1.6, 1.4, 17))


# ---------------------------------------------------------------- floors


def ground(mat, z=0.0, size=60):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(6, -3.2, z))
    o = bpy.context.object
    o.data.materials.append(mat.m)
    return o


def worn(m, color, dirt="#8d7c60", much=0.5, scale=0.55):
    """Older in patches."""
    where = m.node("ShaderNodeNewGeometry", "Position")
    k = m.noise(scale, 7, 0.62, at=where)
    return m.mix(m.ramp(k, (0.42, 0.0), (0.75, much)), color, dirt, "MULTIPLY")


def encaustic(n=1024):
    x, y = plane(n)
    au, av = np.abs(x), np.abs(y)
    r, a = np.hypot(x, y), np.arctan2(y, x)
    rc = np.hypot(1 - au, 1 - av)
    teal, clay, cream, deep = "#93bab0", "#d79a76", "#f1e8d3", "#6d948f"
    layers = [(x * 0 - 1, cream, 0.01)]
    layers.append((np.abs(rc - 0.66) - 0.055, teal, 0.008))
    layers.append((np.abs(rc - 0.5) - 0.014, clay, 0.008))
    layers.append((rc - 0.3, teal, 0.008))
    ac = np.arctan2(1 - av, 1 - au)
    layers.append((rc - 0.2 - 0.05 * np.cos(ac * 8), cream, 0.008))
    layers.append((rc - 0.08, clay, 0.008))
    for k in range(8):
        t = a - k * math.pi / 4
        t = np.abs((t + math.pi) % TAU - math.pi)
        px, py = r * np.cos(t), r * np.sin(t)
        long, wide = (0.5, 0.1) if k % 2 == 0 else (0.36, 0.085)
        d = np.hypot((px - long / 2 - 0.03) / (long / 2), py / (wide * (1.15 - px * 0.9))) - 1
        layers.append((d * 0.09, deep if k % 2 == 0 else clay, 0.008))
        layers.append((np.hypot((px - long * 0.52) / (long * 0.28), py / (wide * 0.3)) * 0.06 - 0.06, cream, 0.008))
    layers.append((r - 0.085, clay, 0.008))
    layers.append((r - 0.04, cream, 0.008))
    return paint(n, *layers)


def tiles(pic, side=1.6, off=(0.4, 0.2), grout="#a3947a", gap=0.036):
    image = image_of("tile", pic)
    mats = []
    for i in range(4):
        m = Mat("tile" + str(i), rough=0.3)
        color = m.picture(image)
        color = m.mix((0.0, 0.1, 0.16, 0.05)[i], color, ("#ffffff", "#d8c8a8", "#c9b89c", "#e8d0b8")[i], "MULTIPLY")
        m.set("Base Color", worn(m, color))
        m.set("Roughness", m.ramp(m.noise(2.2, 8, 0.65, at=m.node("ShaderNodeNewGeometry", "Position")), (0.3, 0.2), (0.75, 0.5)))
        m.bump(m.noise(38, 3), 0.06, 0.01)
        m.bump(m.noise(1.4, 2), 0.2, 0.03)
        mats.append(m)
    g = Mat("grout", rough=0.95)
    g.set("Base Color", g.ramp(g.noise(6, 6), (0.3, "#7a6c56"), (0.7, grout)))
    g.bump(g.noise(60, 4), 0.5, 0.01)
    ground(g, -0.014)
    r = random.Random(3)
    s = side - gap
    kinds = [box(m, s, s, 0.1, round_=0.022) for m in mats]
    for o in kinds:
        flat_uv(o, side / 2)
    for i in range(-3, 12):
        for j in range(-8, 5):
            x, y = i * side + off[0], j * side + off[1]
            copy(kinds[r.randrange(4)], (x, y, -0.1 + r.uniform(-0.007, 0.005)), (r.uniform(-0.004, 0.004), r.uniform(-0.004, 0.004), r.uniform(-0.004, 0.004) + r.randrange(4) * math.pi / 2))
    for o in kinds:
        bpy.data.objects.remove(o)


def terrazzo():
    m = Mat("granito", rough=0.2, coat_weight=0.25)
    where = m.node("ShaderNodeNewGeometry", "Position")
    base = m.ramp(m.noise(1.1, 6, 0.6, at=where), (0.3, "#93ada0"), (0.7, "#b3c6b6"))
    for scale, a, b in ((3.6, 0.13, 0.15), (7.5, 0.12, 0.15), (13, 0.13, 0.18)):
        spot = m.cells(scale, at=where)
        tint = m.cells(scale, out="Color", at=where)
        part = m.node("ShaderNodeSeparateColor", 0, Color=tint)
        chip = m.ramp(part, (0.0, "#f1e6cf"), (0.35, "#e9dcc4"), (0.55, "#bd7a5c"), (0.68, "#66756f"), (0.8, "#f7f1e2"))
        base = m.mix(m.ramp(spot, (a, 1.0), (b, 0.0)), base, chip)
    m.set("Base Color", worn(m, base, "#6d6350", 0.6))
    m.set("Roughness", m.ramp(m.noise(1.8, 8, 0.65, at=where), (0.3, 0.14), (0.75, 0.42)))
    ground(m)
    # Brass strips part it into fields.
    brass = Mat("strip", "#c79a4a", 0.35, metallic=1.0)
    for i in range(-2, 8):
        box(brass, 0.035, 40, 0.008, (i * 3.2 - 0.4, 0, -0.004), round_=0)
    for j in range(-5, 5):
        box(brass, 60, 0.035, 0.008, (0, j * 3.2 - 0.4, -0.004), round_=0)


def wooden(name, tones, grain=1.0, rough=0.28, along=0, coat=0.4):
    m = Mat(name, rough=rough, coat_weight=coat)
    m.set("Coat Roughness", 0.18)
    turn = m.node("ShaderNodeObjectInfo", "Random")
    here = m.where()
    parts = m.t.nodes.new("ShaderNodeVectorMath")
    parts.operation = "ADD"
    m.t.links.new(here, parts.inputs[0])
    odd = m.node("ShaderNodeCombineXYZ", X=m.math("MULTIPLY", turn, 91.0), Y=m.math("MULTIPLY", turn, 37.0), Z=m.math("MULTIPLY", turn, 13.0))
    m.t.links.new(odd, parts.inputs[1])
    long = (0.32, 6.0, 6.0) if along == 0 else (6.0, 0.32, 6.0)
    fine = m.noise(3.2 * grain, 7, 0.62, at=m.moved(parts.outputs[0], long), warp=0.5)
    broad = m.noise(0.9 * grain, 3, 0.5, at=m.moved(parts.outputs[0], long), warp=1.6)
    rings = m.math("SINE", m.math("MULTIPLY", broad, 34.0))
    k = m.math("ADD", m.math("MULTIPLY", fine, 0.75), m.math("MULTIPLY", rings, 0.07))
    k = m.math("ADD", k, m.math("MULTIPLY", m.math("SUBTRACT", turn, 0.5), 0.28))
    m.set("Base Color", m.ramp(k, (0.18, tones[0]), (0.4, tones[1]), (0.6, tones[2])))
    m.bump(fine, 0.12, 0.012)
    return m


def parquet():
    m = wooden("parquet", ("#94633a", "#cb9a66", "#edcb9e"))
    dark = ground(Mat("gap", "#4a2e1a", 0.9), -0.03)
    del dark
    long, wide = 2.4, 0.6
    one = box(m, long - 0.012, wide - 0.012, 0.1, round_=0.012, steps=2)
    r = random.Random(2)
    n = int(long / wide)
    for i in range(-9, 12):
        for j in range(-20, 24):
            # Herringbone: every pair steps one width along both ways.
            x, y = i * long + j * wide, j * wide - i * long
            for turned in (0, 1):
                px, py = (x + long / 2, y + wide / 2) if not turned else (x + wide / 2, y + long / 2 + wide)
                if -6 < px < 18 and -11 < py < 5:
                    copy(one, (px, py, -0.1 + r.uniform(-0.004, 0.003)), (r.uniform(-0.003, 0.003), r.uniform(-0.003, 0.003), turned * math.pi / 2))
    del n
    bpy.data.objects.remove(one)


def rug(x, y, w, h, turn=0.0):
    n = 1536
    u, v = plane(n)
    u, v = u * w / h, v
    side = w / h
    edge = np.maximum(np.abs(u) - side, np.abs(v) - 1)
    red, navy, cream, gold = "#a8281f", "#223a5e", "#efdcb4", "#d79a34"
    layers = [(u * 0 - 1, navy, 0.01)]
    layers.append((edge + 0.035, cream, 0.01))
    layers.append((edge + 0.06, navy, 0.01))
    # Border flowers.
    near = np.abs(v) > np.abs(u) - side + 1
    s = np.where(near, u, v)
    d = edge + 0.185
    a = (s * 3.2) % 1 - 0.5
    rr, tt = np.hypot(a / 3.2, d), np.arctan2(d, a / 3.2)
    layers.append((rr - 0.062 - 0.022 * np.cos(tt * 8), gold, 0.008))
    layers.append((rr - 0.03, red, 0.008))
    b = (s * 3.2 + 0.5) % 1 - 0.5
    layers.append((np.abs(b / 3.2) + np.abs(d) - 0.04, cream, 0.008))
    layers.append((edge + 0.31, cream, 0.01))
    layers.append((edge + 0.335, red, 0.01))
    g = 2.6
    p, q = (u * g) % 1 - 0.5, (v * g) % 1 - 0.5
    inside = np.maximum(0, edge + 0.36) * 9
    rr, tt = np.hypot(p, q), np.arctan2(q, p)
    layers.append((rr - 0.24 - 0.08 * np.cos(tt * 4) + inside, navy, 0.02))
    layers.append((rr - 0.14 - 0.05 * np.cos(tt * 8) + inside, gold, 0.02))
    layers.append((rr - 0.06 + inside, cream, 0.02))
    p2, q2 = (u * g + 0.5) % 1 - 0.5, (v * g + 0.5) % 1 - 0.5
    layers.append((np.abs(p2) + np.abs(q2) - 0.13 + inside, cream, 0.02))
    layers.append((np.abs(p2) + np.abs(q2) - 0.07 + inside, red, 0.02))
    rr = np.hypot(u, v) - 0.36
    layers.append((rr - 0.05 * np.cos(np.arctan2(v, u) * 12), cream, 0.01))
    layers.append((rr + 0.04 - 0.05 * np.cos(np.arctan2(v, u) * 12), navy, 0.01))
    layers.append((rr + 0.14 - 0.05 * np.cos(np.arctan2(v, u) * 8), gold, 0.01))
    layers.append((rr + 0.24, red, 0.01))
    m = Mat("wool", rough=0.95, sheen_weight=0.5)
    color = m.picture(image_of("rug", paint(n, *layers)))
    m.set("Base Color", m.mix(m.ramp(m.noise(30, 4), (0.3, 0.45), (0.7, 0.0)), color, "#6a5040", "MULTIPLY"))
    weave = m.moved(m.where(), (1, 1, 1))
    m.bump(m.cells(34, at=weave), 0.7, 0.03)
    m.bump(m.noise(2.2, 3), 0.3, 0.06)
    o = box(m, w, h, 0.09, at(x, y), (0, 0, turn), 0.03)
    uv = o.data.uv_layers.new()
    for l in o.data.loops:
        p = o.data.vertices[l.vertex_index].co
        uv.data[l.index].uv = (p.x / w + 0.5, p.y / h + 0.5)
    thread = Mat("fringe", "#ead9b4", 0.9)
    r = random.Random(3)
    items = [o]
    for side in (-1, 1):
        for i in range(int(h / 0.075)):
            y0 = -h / 2 + 0.04 + i * 0.075
            x0 = side * w / 2
            items.append(tube(thread, bezier((x0, y0, 0.05), (x0 + side * 0.14, y0 + r.uniform(-0.03, 0.03), 0.03), (x0 + side * 0.3, y0 + r.uniform(-0.07, 0.07), 0.015), steps=4), 0.016, 6))
    for o in items[1:]:
        c = math.cos(turn), math.sin(turn)
        o.location = at(x, y)
        o.rotation_euler = (0, 0, turn)
        del c


def bricks():
    mats = []
    for i, tones in enumerate((("#a06a50", "#cf9c7c"), ("#a8745a", "#d8aa8a"), ("#946250", "#c08d74"), ("#b08468", "#e0bb9c"))):
        m = Mat("brick" + str(i), rough=0.85)
        where = m.node("ShaderNodeNewGeometry", "Position")
        color = m.ramp(m.noise(3.5, 7, 0.65, at=where), (0.3, tones[0]), (0.7, tones[1]))
        moss = m.ramp(m.noise(0.55, 8, 0.7, at=where), (0.55, 0.0), (0.68, 0.75))
        m.set("Base Color", m.mix(moss, color, m.ramp(m.noise(9, 4, at=where), (0.3, "#4e5a26"), (0.7, "#8a9448"))))
        m.bump(m.noise(9, 7, 0.7, at=where), 0.7, 0.035)
        m.bump(m.cells(20, at=where), 0.25, 0.01)
        mats.append(m)
    soil = Mat("soil", rough=1.0)
    where = soil.node("ShaderNodeNewGeometry", "Position")
    soil.set("Base Color", soil.mix(soil.ramp(soil.noise(0.8, 6, 0.65, at=where), (0.42, 0.0), (0.58, 1.0)), soil.ramp(soil.noise(9, 6), (0.3, "#4a3320"), (0.7, "#7d5c3c")), soil.ramp(soil.noise(14, 5), (0.3, "#33491a"), (0.7, "#6f8a35"))))
    soil.bump(soil.noise(22, 7, 0.7), 0.9, 0.04)
    ground(soil, -0.045)
    long, wide = 1.62, 0.81
    kinds = [box(m, long - 0.07, wide - 0.07, 0.14, round_=0.035) for m in mats]
    for o in kinds:
        rough = o.modifiers.new("cut", "SUBSURF")
        rough.subdivision_type = "SIMPLE"
        rough.levels = rough.render_levels = 3
        tex = bpy.data.textures.new("t", "CLOUDS")
        tex.noise_scale = 0.35
        d = o.modifiers.new("d", "DISPLACE")
        d.texture = tex
        d.strength = 0.045
    r = random.Random(5)
    # Basket weave: pairs lie across each other.
    for i in range(-4, 12):
        for j in range(-8, 5):
            for k in (-1, 1):
                x, y = i * long + 0.35, j * long + 0.1
                turned = (i + j) % 2
                x, y = (x, y + k * wide / 2) if not turned else (x + k * wide / 2, y)
                copy(kinds[r.randrange(4)], (x, y, -0.14 + r.uniform(-0.02, 0.012)), (r.uniform(-0.012, 0.012), r.uniform(-0.012, 0.012), turned * math.pi / 2 + r.uniform(-0.01, 0.01) + r.randrange(2) * math.pi))
    for o in kinds:
        bpy.data.objects.remove(o)


def stone_top():
    """A counter of dark green speckled stone."""
    m = Mat("stone", rough=0.16, coat_weight=0.5)
    where = m.node("ShaderNodeNewGeometry", "Position")
    base = m.ramp(m.noise(1.3, 9, 0.68, at=where, warp=1.2), (0.25, "#dcd8cc"), (0.5, "#ebe7dc"), (0.75, "#f6f2e8"))
    vein = m.math("ABSOLUTE", m.math("SUBTRACT", m.noise(0.2, 6, 0.55, at=where, warp=0.9), 0.5))
    base = m.mix(m.ramp(vein, (0.0, 0.5), (0.01, 0.18), (0.05, 0.0)), base, "#7f8a86")
    m.set("Base Color", base)
    m.set("Roughness", m.ramp(m.noise(2.4, 8, 0.65, at=where), (0.3, 0.1), (0.75, 0.32)))
    ground(m)


def sedge_mat():
    """A red-flowered sedge mat on a plank bed."""
    n = 3072
    w, h = 17.6, 10.8
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    x, y = (x - 0.5) * w, (0.5 - y) * h
    cream, red, green_, gold = "#ecd9a4", "#c2281c", "#2f7a3c", "#e0a02c"
    layers = [(x * 0 - 1, cream, 0.01)]
    edge = np.maximum(np.abs(x) - w / 2, np.abs(y) - h / 2)

    def flower(px, py, r, a, b):
        rr, t = np.hypot(px, py), np.arctan2(py, px)
        layers.append((rr - r * (0.72 + 0.28 * np.cos(t * 8)), a, 0.03))
        layers.append((rr - r * 0.42, cream, 0.03))
        layers.append((rr - r * 0.27, b, 0.03))

    for band, tone, wide in ((0.55, red, 0.16), (0.85, green_, 0.05), (1.02, red, 0.05)):
        layers.append((np.abs(edge + band) - wide / 2, tone, 0.02))
    # Double happiness is too much: diamonds along the border, medallions within.
    s = np.where(np.abs(y) - h / 2 > np.abs(x) - w / 2, x, y)
    q = (s / 0.62) % 1 - 0.5
    layers.append((np.abs(q) * 0.62 + np.abs(edge + 1.4) - 0.2, red, 0.02))
    layers.append((np.abs(q) * 0.62 + np.abs(edge + 1.4) - 0.09, gold, 0.02))
    layers.append((np.abs(edge + 1.78) - 0.025, green_, 0.02))
    inner = np.maximum(0, edge + 1.95) * 30
    gx, gy = 2.45, 1.83
    px, py = ((x + gx * 20) % gx) - gx / 2, ((y + gy * 20) % gy) - gy / 2
    rr, t = np.hypot(px, py), np.arctan2(py, px)
    layers.append((np.abs(rr - 0.66) - 0.022 + inner, red, 0.02))
    layers.append((rr - 0.46 * (0.74 + 0.26 * np.cos(t * 8)) + inner, red, 0.02))
    layers.append((rr - 0.2 + inner, cream, 0.02))
    layers.append((rr - 0.12 + inner, gold, 0.02))
    px, py = ((x + gx * 20.5) % gx) - gx / 2, ((y + gy * 20.5) % gy) - gy / 2
    rr, t = np.hypot(px, py), np.arctan2(py, px)
    layers.append((rr - 0.25 * (0.6 + 0.4 * np.abs(np.cos(t * 2))) + inner, green_, 0.02))
    layers.append((rr - 0.07 + inner, gold, 0.02))
    pic = paint(n, *layers)
    m = Mat("sedge", rough=0.55, coat_weight=0.12)
    color = m.picture(image_of("mat", pic))
    where = m.where()
    straw = m.noise(1.0, 5, 0.6, at=m.moved(where, (0.7, 26, 1)))
    color = m.mix(m.ramp(straw, (0.3, 0.55), (0.62, 0.0)), color, "#a8874a", "MULTIPLY")
    m.set("Base Color", worn(m, color, "#a08a5c", 0.45, 0.3))
    sy = m.node("ShaderNodeSeparateXYZ", 1, Vector=where)
    sx = m.node("ShaderNodeSeparateXYZ", 0, Vector=where)
    ribs = m.math("ABSOLUTE", m.math("SINE", m.math("MULTIPLY", sy, 40.0)))
    warp = m.math("ABSOLUTE", m.math("SINE", m.math("MULTIPLY", sx, 9.0)))
    m.bump(m.math("MULTIPLY", ribs, m.ramp(warp, (0.02, 0.2), (0.14, 1.0))), 0.6, 0.025)
    m.bump(m.noise(0.7, 3), 0.25, 0.12)
    o = box(m, w, h, 0.05, at(600, 320, -0.05), round_=0.02)
    uv = o.data.uv_layers.new()
    for l in o.data.loops:
        p = o.data.vertices[l.vertex_index].co
        uv.data[l.index].uv = (p.x / w + 0.5, p.y / h + 0.5)


# ---------------------------------------------------------------- what stands on them


def bottle(x, y, r):
    """Fish sauce, seen from over its cap."""
    k = r / 62
    body = Mat("sauce", "#7a2c08", 0.05, coat_weight=1.0, transmission_weight=0.35, ior=1.4)
    p = at(x, y)
    lathe(body, [(0, 0), (0.56 * k, 0), (0.62 * k, 0.06), (0.62 * k, 1.5), (0.56 * k, 1.8), (0.36 * k, 2.1), (0.25 * k, 2.3), (0.23 * k, 2.6)], p)
    label = Mat("label", "#f3e2b2", 0.6)
    lathe(label, [(0.625 * k, 0.25), (0.628 * k, 0.26), (0.628 * k, 1.3), (0.625 * k, 1.31)], p)
    red = Mat("cap", "#d8241a", 0.3, coat_weight=0.4)
    lathe(red, [(0, 2.86), (0.25 * k, 2.86), (0.29 * k, 2.82), (0.29 * k, 2.5), (0.27 * k, 2.5)], p, steps=120, wave=lambda a, i: 1 + 0.03 * math.cos(a * 30) if i > 1 else 1)
    gold = Mat("foil", "#f0b93a", 0.25, metallic=1.0)
    lathe(gold, [(0.24 * k, 2.42), (0.33 * k, 2.42), (0.33 * k, 2.36), (0.26 * k, 2.3)], p)
    white = Mat("print", "#fff4dc", 0.4)
    lathe(white, [(0.13 * k, 2.862), (0.16 * k, 2.864), (0.16 * k, 2.862)], p)
    fish(white, (p[0], p[1], 2.861), 0.1 * k)


def fish(m, p, r):
    slab(m, [(math.cos(i / 20 * TAU) * r, math.sin(i / 20 * TAU) * r * 0.5) for i in range(20)], 0.004, p, round_=0)
    slab(m, [(-r * 0.8, 0), (-r * 1.4, r * 0.5), (-r * 1.4, -r * 0.5)], 0.004, p, round_=0)


def water(spots, seed=1):
    m = clear_mat("water", "#cdeef8", 0.0, 1.33, shade="#cfeaf4")
    # A pale rim, so that it reads as water from far above.
    m.set("Emission Color", "#d2f0ff")
    m.set("Emission Strength", m.ramp(m.node("ShaderNodeLayerWeight", "Facing", Blend=0.5), (0.02, 0.02), (0.3, 0.22), (0.9, 1.0)))
    r = random.Random(seed)
    blobs = []
    x0, y0 = spots[0][:2]
    for x, y, rad in spots:
        px, py, k = (x - x0) / 100, -(y - y0) / 100, rad / 100
        blobs.append((px, py, 0, k * 1.62))
        for _ in range(5):
            a = r.random() * TAU
            blobs.append((px + math.cos(a) * k * 0.62, py + math.sin(a) * k * 0.62, 0, k * r.uniform(0.6, 0.85)))
        for _ in range(4):
            a = r.random() * TAU
            f = k * r.uniform(1.25, 1.6)
            blobs.append((px + math.cos(a) * f, py + math.sin(a) * f, 0, k * r.uniform(0.12, 0.3)))
    drops(m, blobs, at(x0, y0, 0.0), (1, 1, 0.2), 0.03)


def jar(x, y, r, what="duong"):
    """An open enamel tin of sugar or salt."""
    k = r / 100
    p = at(x, y)
    enamel = Mat("enamel", "#fbf7ec", 0.12, coat_weight=1.0)
    blue = Mat("rim", "#1d56a8", 0.15, coat_weight=1.0)
    lathe(enamel, [(0, 0), (0.96 * k, 0), (k, 0.05), (k, 0.95), (0.93 * k, 0.95), (0.92 * k, 0.5), (0, 0.5)], p)
    ring = [(p[0] + math.cos(a / 90 * TAU) * k * 0.97, p[1] + math.sin(a / 90 * TAU) * k * 0.97, 0.96) for a in range(90)]
    tube(blue, ring, 0.055 * k + 0.01, 14, close=True)
    sugar = Mat("sugar", "#ffffff", 0.5, subsurface_weight=0.4, subsurface_scale=0.04)
    sugar.bump(sugar.cells(60), 0.9, 0.012)
    lathe(sugar, [(0, 0.86), (0.3 * k, 0.83), (0.92 * k, 0.72)], p, wave=lambda a, i: 1 + 0.03 * math.sin(a * 3))
    steel = Mat("steel", "#dfe3e6", 0.16, metallic=1.0)
    ball(steel, (p[0] + 0.02, p[1] + 0.1 * k, 0.87), (0.33 * k, 0.24 * k, 0.05), (0.1, -0.1, 0.9))
    tube(steel, bezier((p[0] + 0.2 * k, p[1] + 0.36 * k, 0.9), (p[0] + 0.75 * k, p[1] + 0.95 * k, 1.06), (p[0] + 1.15 * k, p[1] + 1.42 * k, 1.12)), lambda t: 0.035 + 0.02 * t, 12)
    if what:
        make, grain, _ = bits("duong")
        q = random.Random(4)
        kinds = [make(i) for i in range(5)]
        for i in range(26):
            a, d = q.uniform(2.4, 4.4), k * q.uniform(1.12, 1.9)
            copy(kinds[i % 5], (p[0] + math.cos(a) * d, p[1] + math.sin(a) * d, 0), (0, 0, q.random() * 6), q.uniform(0.4, 0.8))
        for o in kinds:
            bpy.data.objects.remove(o)


def bottle_cap(x, y, r, color="#18904a"):
    k = r / 100
    p = at(x, y)
    tin = Mat("tin", color, 0.22, metallic=0.35, coat_weight=1.0)
    lathe(tin, [(0, 0.21), (0.72 * k, 0.21), (0.84 * k, 0.17), (0.92 * k, 0.03), (0.97 * k, 0.0)], p, steps=210, wave=lambda a, i: 1 + (0.045 * math.cos(a * 21) if i > 2 else 0))
    n = 512
    u, v = plane(n)
    rr, t = np.hypot(u, v), np.arctan2(v, u)
    star = rr - 0.52 / (1 + 0.95 * np.abs(((t / TAU * 5 + 0.25) % 1) - 0.5) * 2)
    pic = paint(n, (u * 0 - 1, color, 0.02), (np.abs(rr - 0.86) - 0.03, "#fff3d2", 0.02), (rr - 0.7, "#fff3d2", 0.02), (star, "#d2281e", 0.02))
    art = Mat("print", rough=0.2, coat_weight=1.0)
    art.set("Base Color", art.picture(image_of("cap", pic)))
    flat_uv(lathe(art, [(0, 0.214), (0.7 * k, 0.214)], p), 0.71 * k)


def table_leg(x, y, r):
    k = r / 100
    m = wooden("leg", ("#3e1c0a", "#7d431c", "#b06a34"), 1.0, 0.3)
    end = Mat("end", rough=0.6)
    d = end.node("ShaderNodeVectorMath", 1, {"operation": "LENGTH"})
    end.t.links.new(end.moved(end.where(), loc=(0.12, 0.09, 0), scale=(1, 1, 0)), d.node.inputs[0])
    rings = end.math("SINE", end.math("ADD", end.math("MULTIPLY", d, 95.0), end.math("MULTIPLY", end.noise(5, 3), 4.0)))
    end.set("Base Color", end.ramp(rings, (0.0, "#b57c48"), (0.9, "#cf9a62")))
    p = at(x, y)
    side = 1.62 * k
    box(m, side, side, 3.2, p, round_=0.07)
    box(end, side - 0.06, side - 0.06, 0.03, (p[0], p[1], 3.19), round_=0.01)


def stool_leg(x, y, r):
    k = r / 100
    p = at(x, y)
    red = Mat("plastic", "#d92e20", 0.3, coat_weight=0.4, subsurface_weight=0.1, subsurface_scale=0.05)
    lathe(red, [(0, 0.4), (0.5 * k, 0.4), (0.62 * k, 2.6), (0.8 * k, 2.6), (k, 0.03), (k * 0.96, 0.0)], p)


def rod(x, y, x2, y2, things, z=0.0):
    a = math.atan2(-(y2 - y), x2 - x)
    return group(things, at(x, y, z), (0, 0, a))


def new_things(make):
    """What `make` adds to the scene."""
    before = set(bpy.context.scene.objects)
    make()
    return [o for o in bpy.context.scene.objects if o not in before]


def dep(x, y, x2, y2):
    long = math.hypot(x2 - x, y2 - y) / 100
    things = new_things(sandal)
    e = group(things, (long / 2 + 0.03, 0, 0), size=0.66)
    rod(x, y, x2, y2, [e])


def car(x, y, x2, y2):
    long = math.hypot(x2 - x, y2 - y) / 100
    red = Mat("red", "#e3301c", 0.18, coat_weight=1.0)
    white = Mat("white", "#fff6e2", 0.2, coat_weight=1.0)
    glass = Mat("screen", "#8fc6d8", 0.05, coat_weight=1.0)
    tyre = Mat("tyre", "#1c1b1e", 0.7)
    steel = Mat("hub", "#e8e8ea", 0.25, metallic=1.0)
    lamp = Mat("lamp", "#ffe9a0", 0.1, coat_weight=1.0)

    def make():
        def outline(w, h, front, back, n=60):
            pts = []
            for i in range(n):
                a = i / n * TAU
                c, s = math.cos(a), math.sin(a)
                q = (abs(c) ** 4.5 + abs(s) ** 4.5) ** (-1 / 4.5)
                pts.append((c * q * w, s * q * h * (front if c > 0 else back)))
            return pts

        slab(red, outline(0.88, 0.41, 0.95, 1.0), 0.34, (0, 0, 0.14), round_=0.09, steps=5)
        ball(red, (0.5, 0, 0.42), (0.4, 0.34, 0.12))
        slab(glass, outline(0.46, 0.33, 0.96, 1.0), 0.3, (-0.14, 0, 0.44), round_=0.09, steps=5)
        slab(red, outline(0.31, 0.29, 0.98, 1.0), 0.07, (-0.17, 0, 0.71), round_=0.03)
        for s in (-1, 1):
            slab(white, [(-0.86, -0.045), (0.84, -0.045), (0.84, 0.045), (-0.86, 0.045)], 0.01, (0, 0.1 * s, 0.484), round_=0)
            slab(white, [(-0.28, -0.045), (0.26, -0.045), (0.26, 0.045), (-0.28, 0.045)], 0.01, (-0.17, 0.1 * s, 0.775), round_=0)
            ball(lamp, (0.84, 0.27 * s, 0.33), (0.05, 0.085, 0.075))
            ball(Mat("back", "#a10f08", 0.1, coat_weight=1.0), (-0.86, 0.28 * s, 0.33), (0.03, 0.07, 0.06))
            for wx in (-0.48, 0.5):
                lathe(tyre, [(0, 0), (0.17, 0), (0.2, 0.03), (0.2, 0.12), (0.17, 0.15), (0, 0.15)], (wx, 0.36 * s - 0.075 * s + 0.075 * s, 0.2), (math.pi / 2 * -s, 0, 0))
                lathe(steel, [(0, 0.16), (0.09, 0.155), (0.1, 0.14)], (wx, 0.36 * s, 0.2), (math.pi / 2 * -s, 0, 0))

    e = group(new_things(make), (long / 2, 0, 0))
    rod(x, y, x2, y2, [e])


def remote(x, y, x2, y2):
    long = math.hypot(x2 - x, y2 - y) / 100
    black = Mat("case", "#26272d", 0.38, coat_weight=0.3)
    grey = Mat("key", "#e8eaee", 0.45)
    red = Mat("power", "#e2331e", 0.3, coat_weight=0.5)
    blue = Mat("blue", "#3a86d0", 0.35)

    def make():
        box(black, long + 0.62, 0.6, 0.2, (long / 2, 0, 0), round_=0.075, steps=5)
        box(Mat("face", "#34363d", 0.3), long + 0.5, 0.48, 0.02, (long / 2, 0, 0.19), round_=0.008)
        ball(red, (long + 0.15, 0.13, 0.215), (0.062, 0.062, 0.035))
        for i in range(5):
            for j in (-1, 0, 1):
                box(blue if i == 0 else grey, 0.115, 0.095, 0.05, (i * 0.19 - 0.1, j * 0.15, 0.2), round_=0.02)
        lathe(grey, [(0.1, 0.2), (0.12, 0.235), (0.19, 0.235), (0.21, 0.2)], (long - 0.3, 0, 0))
        ball(red, (long - 0.3, 0, 0.21), (0.065, 0.065, 0.03))

    rod(x, y, x2, y2, new_things(make))


def football(x, y, r):
    k = r / 100
    n = (1 + 5**0.5) / 2
    twelve = [Vector(v).normalized() for a in (-1, 1) for b in (-n, n) for v in ((0, a, b), (a, b, 0), (b, 0, a))]
    m = Mat("leather", rough=0.32, coat_weight=0.4)
    m.bump(m.noise(50, 3), 0.15, 0.005)
    kind = m.node("ShaderNodeAttribute", "Fac", {"attribute_name": "patch"})
    m.set("Base Color", m.ramp(kind, (0.0, "#f7f4ec"), (0.42, "#f7f4ec"), (0.5, "#8a867c"), (0.56, "#1c2334")))
    turn = Euler((0.35, 0.3, 0.2)).to_matrix()

    def shape(v):
        return v

    o = ball(m, (*at(x, y)[:2], k), k, fine=7, shape=shape)
    values = []
    for v in o.data.vertices:
        d = turn @ (v.co / k)
        near = sorted((d.dot(t) for t in twelve), reverse=True)
        five = math.acos(min(1, near[0]))
        dark = 0.5 + (0.36 - five) * 6
        # Seams between the white ones run midway between two black ones.
        if five > 0.36 and near[0] - near[1] < 0.02:
            dark = 0.5
        values.append(max(0.0, min(1.0, dark)))
    o.data.attributes.new("patch", "FLOAT", "POINT").data.foreach_set("value", values)


def pencil(x, y, x2, y2, tone="#f4b41c"):
    long = math.hypot(x2 - x, y2 - y) / 100
    m = Mat("paint", tone, 0.25, coat_weight=0.8)
    wood = Mat("cone", rough=0.6)
    wood.set("Base Color", wood.ramp(wood.noise(9, 4), (0.3, "#cf9a5e"), (0.7, "#f3d3a0")))
    lead = Mat("lead", "#2a2a30", 0.3)
    metal = Mat("band", "#d8dade", 0.2, metallic=1.0)
    pink = Mat("rubber", "#ef8a8a", 0.7)

    def make():
        flat = (0, math.pi / 2, 0)
        lathe(m, [(0.0, 0), (0.115, 0), (0.115, long), (0.0, long)], (0, 0, 0.1), flat, steps=6, soft=False)
        lathe(wood, [(0.112, 0), (0.035, 0.25)], (long, 0, 0.1), flat, steps=36)
        lathe(lead, [(0.035, 0), (0.0, 0.09)], (long + 0.25, 0, 0.1), flat, steps=24)
        lathe(metal, [(0.118, 0), (0.124, 0.03), (0.118, 0.06), (0.124, 0.09), (0.118, 0.12), (0.124, 0.15), (0.118, 0.18)], (-0.18, 0, 0.1), flat, steps=36)
        lathe(pink, [(0, 0), (0.09, 0.01), (0.112, 0.04), (0.112, 0.16)], (-0.33, 0, 0.1), flat, steps=36)

    rod(x, y, x2, y2, new_things(make))


def flowerpot(x, y, r):
    k = r / 100
    p = at(x, y)
    clay = Mat("clay", rough=0.8)
    clay.set("Base Color", clay.ramp(clay.noise(2.6, 7, 0.65), (0.3, "#a9502c"), (0.6, "#d9804f"), (0.8, "#eeb48c")))
    clay.bump(clay.noise(16, 5), 0.3, 0.02)
    lathe(clay, [(0, 0), (0.62 * k, 0), (0.86 * k, 1.05), (0.99 * k, 1.05), (k, 1.1), (k, 1.38), (0.98 * k, 1.42), (0.86 * k, 1.42), (0.83 * k, 1.36), (0.82 * k, 1.1), (0, 1.1)], p)
    soil = Mat("soil", "#4a2c18", 1.0)
    soil.bump(soil.cells(14), 1.0, 0.06)
    lathe(soil, [(0, 1.27), (0.5 * k, 1.25), (0.84 * k, 1.2)], p)
    r_ = random.Random(23)
    tones = [green("l1", "#28641a", "#6db436"), green("l2", "#3f8a22", "#9ad24e"), green("l3", "#1f5520", "#4f9a34")]
    for i in range(46):
        a = i * 2.39996
        t = i / 45
        long = 0.62 * (1 - t * 0.45) * r_.uniform(0.85, 1.15)
        leaf(tones[i % 3], (p[0] + math.cos(a) * 0.1, p[1] + math.sin(a) * 0.1, 1.45 + t * 0.55), a, long, long * 0.27, 0.1, tilt=(r_.uniform(-0.2, 0.2), -0.5 * t + 0.1))
    pink = Mat("petal", "#f0407c", 0.45, subsurface_weight=0.3, subsurface_scale=0.05)
    pale = Mat("petal2", "#ffb6cf", 0.45, subsurface_weight=0.3, subsurface_scale=0.05)
    heart = Mat("heart", "#ffd23c", 0.6)
    for i, (dx, dy, z) in enumerate(((0.1, 0.16, 2.2), (-0.34, -0.12, 2.0), (0.32, -0.28, 2.02), (-0.12, 0.42, 1.95), (0.44, 0.2, 1.93))):
        for j in range(5):
            a = j / 5 * TAU + i
            ball(pink if i % 2 == 0 else pale, (p[0] + dx + math.cos(a) * 0.1, p[1] + dy + math.sin(a) * 0.1, z), (0.105, 0.078, 0.02), (0, -0.35, a), fine=3)
        ball(heart, (p[0] + dx, p[1] + dy, z + 0.02), 0.042, fine=3)


def rock(x, y, r, seed):
    k = r / 100
    m = Mat("rock", rough=0.9)
    m.set("Base Color", m.mix(m.ramp(m.noise(1.8, 7, 0.7), (0.55, 0.0), (0.68, 0.7)), m.ramp(m.noise(4, 9, 0.7), (0.3, "#6f6c64"), (0.55, "#a19d92"), (0.75, "#cfcabd")), "#6d7a34"))
    m.bump(m.noise(7, 9, 0.72), 0.9, 0.06)
    ball(m, at(x, y, k * 0.42), (k, k * 0.94, k * 0.72), rough=0.34, seed=seed, freq=1.3, fine=6)


def broom(x, y, x2, y2):
    long = math.hypot(x2 - x, y2 - y) / 100
    straw = [Mat("straw" + str(i), c, 0.7) for i, c in enumerate(("#d2a648", "#b98a34", "#ecca78", "#9a6e24"))]
    cane = Mat("cane", rough=0.35, coat_weight=0.3)
    cane.set("Base Color", cane.ramp(cane.noise(3, 4), (0.3, "#b98238"), (0.7, "#ecc47c")))
    red = Mat("string", "#c8281c", 0.5)

    def make():
        q = random.Random(3)
        for i in range(260):
            a = q.uniform(-0.34, 0.34)
            z = q.uniform(0.02, 0.2) * (1 - abs(a))
            far = q.uniform(0.95, 1.25)
            tube(straw[i % 4], bezier((0.62, a * 0.3, z + 0.05), (0.2, a * 0.6, z + 0.03), (0.62 - far * math.cos(a), far * math.sin(a) * 1.05, z * 0.4), steps=4), lambda t: 0.013 - 0.006 * t, 5)
        tube(cane, [(0.5, 0, 0.13), (long + 3.6, 0, 0.13)], 0.085, 18)
        for i in range(8):
            lathe(cane, [(0.085, -0.02), (0.1, 0.0), (0.085, 0.02)], (1.1 + i * 0.6, 0, 0.13), (0, math.pi / 2, 0), steps=24)
        for i in range(9):
            o = lathe(red, [(0.105, -0.014), (0.13, 0), (0.105, 0.014)], (0.5 + i * 0.03, 0, 0.13), (0, math.pi / 2, 0), steps=30)
            o.scale = (1.15, 1.5, 1)

    rod(x, y, x2, y2, new_things(make))


def knife(x, y, x2, y2):
    long = math.hypot(x2 - x, y2 - y) / 100
    steel = Mat("blade", "#e3e7ea", 0.2, metallic=1.0)
    steel.bump(steel.noise(3, 3, at=steel.moved(steel.where(), (1, 40, 1))), 0.06, 0.01)
    wood = wooden("grip", ("#3a1a0a", "#74401e", "#a8693a"), 1.4)
    brass = Mat("rivet", "#e7bd62", 0.25, metallic=1.0)

    def make():
        slab(steel, [(0.7, -0.3), (long + 0.02, -0.28), (long + 0.17, -0.2), (long + 0.25, 0.02), (long + 0.2, 0.2), (long + 0.08, 0.27), (0.7, 0.3)], 0.035, (0, 0, 0.1), (0.05, 0, 0), 0.012)
        slab(Mat("edge", "#ffffff", 0.12, metallic=1.0), [(0.72, -0.3), (long, -0.285), (long + 0.16, -0.2), (long + 0.1, -0.2), (0.72, -0.21)], 0.004, (0, 0, 0.142), (0.05, 0, 0), 0)
        o = box(wood, 1.0, 0.32, 0.22, (0.24, 0, 0.02), round_=0.08, steps=5)
        del o
        for k in (0, 0.28, 0.56):
            lathe(brass, [(0, 0.246), (0.04, 0.244), (0.048, 0.235)], (k - 0.04, 0, 0))

    rod(x, y, x2, y2, new_things(make))


def bowl(x, y, r):
    """A bowl of dipping sauce with chilli and garlic."""
    k = r / 100
    p = at(x, y)
    china = Mat("china", "#f8f5ec", 0.1, coat_weight=1.0)
    n = 1024
    u, v = plane(n)
    rr, t = np.hypot(u, v), np.arctan2(v, u)
    a = ((t / TAU * 16) % 1 - 0.5) * TAU / 16 * rr
    pic = paint(n, (u * 0 - 1, "#f8f5ec", 0.01), (np.abs(rr - 0.955) - 0.02, "#1d4f9e", 0.008), (np.hypot(a / 1.6, rr - 0.84) - 0.035, "#3a70c4", 0.01), (np.hypot(a / 1.6, rr - 0.84) - 0.014, "#f8f5ec", 0.01), (np.abs(rr - 0.76) - 0.006, "#1d4f9e", 0.006))
    china.set("Base Color", china.picture(image_of("bowl", pic)))
    o = lathe(china, [(0, 0.06), (0.34 * k, 0.06), (0.62 * k, 0.24 * k), (0.86 * k, 0.55 * k), (0.985 * k, 0.8 * k), (k, 0.8 * k), (0.99 * k, 0.76 * k), (0.72 * k, 0.24 * k), (0.42 * k, 0.05), (0.42 * k, 0), (0, 0)], p, steps=128)
    flat_uv(o, k)
    sauce = Mat("sauce", "#d9720c", 0.02, transmission_weight=0.75, ior=1.34, coat_weight=1.0)
    lathe(sauce, [(0, 0.5 * k), (0.79 * k, 0.5 * k), (0.8 * k, 0.51 * k)], p)
    chili = Mat("chili", "#dd1d10", 0.12, coat_weight=1.0)
    seed = Mat("seed", "#ffeeb8", 0.4)
    garlic = Mat("garlic", "#fff6e0", 0.35, subsurface_weight=0.4, subsurface_scale=0.03)
    q = random.Random(9)
    z = 0.505 * k
    for i in range(11):
        b, d = q.random() * TAU, math.sqrt(q.random()) * 0.66 * k
        c = (p[0] + math.cos(b) * d, p[1] + math.sin(b) * d, z)
        s = q.uniform(0.05, 0.085) * (0.6 + 0.5 * k)
        lathe(chili, [(s * 0.62, 0), (s * 0.7, s * 0.2), (s, s * 0.2), (s, 0), (s * 0.62, 0)], c, (q.uniform(-0.2, 0.2), q.uniform(-0.2, 0.2), 0), steps=24)
        for j in range(3):
            ball(seed, (c[0] + (j - 1) * s * 0.4, c[1] + (j % 2) * s * 0.3, z + 0.01), s * 0.16, fine=2)
    for i in range(30):
        b, d = q.random() * TAU, math.sqrt(q.random()) * 0.7 * k
        ball(garlic, (p[0] + math.cos(b) * d, p[1] + math.sin(b) * d, z + 0.004), (0.03 * (0.5 + k * 0.7), 0.022 * (0.5 + k * 0.7), 0.012), (0, 0, q.random() * 6), rough=0.3, seed=i, fine=2)


def chopsticks(x, y, x2, y2):
    long = math.hypot(x2 - x, y2 - y) / 100
    m = wooden("lacquer", ("#4a1408", "#8c2f14", "#b85428"), 1.2, 0.2, coat=0.8)
    gold = Mat("tip", "#e6b03c", 0.25, metallic=1.0)

    def make():
        for s in (-1, 1):
            tube(m, [(0, 0.05 * s, 0.05), (long, 0.09 * s, 0.05)], lambda t: 0.035 + 0.02 * t, 16)
            tube(gold, [(long - 0.24, 0.0885 * s, 0.05), (long - 0.16, 0.0888 * s, 0.05)], 0.056, 16)

    rod(x, y, x2, y2, new_things(make))


# ---------------------------------------------------------------- odds and ends that lie about


def scatter(kind, spots, size=0.8, seed=2):
    make, _, _ = bits(kind)
    q = random.Random(seed)
    kinds = [make(i) for i in range(5)]
    for i, (x, y) in enumerate(spots):
        copy(kinds[i % 5], at(x, y, 0.02), (0, 0, q.random() * 6), size * q.uniform(0.8, 1.15))
    for o in kinds:
        bpy.data.objects.remove(o)


def around(n, seed, avoid=()):
    """Random spots over the whole picture, away from `avoid` (x, y, r)."""
    q = random.Random(seed)
    out = []
    while len(out) < n:
        x, y = q.uniform(-230, 1430), q.uniform(-180, 820)
        if all(math.hypot(x - a, y - b) > r for a, b, r in avoid):
            out.append((x, y))
    return out


def scallion(x, y, turn, long=1.2):
    m = green("scallion", "#2f7a1c", "#7ac23c")
    white = Mat("root", "#f3f4dc", 0.35, subsurface_weight=0.3, subsurface_scale=0.03)
    c, s = math.cos(turn), math.sin(turn)
    p = at(x, y)
    tube(white, [(p[0], p[1], 0.05), (p[0] + c * long * 0.3, p[1] + s * long * 0.3, 0.05)], lambda t: 0.055 - 0.012 * t, 12)
    for k in (-0.12, 0.1):
        d = Vector((math.cos(turn + k), math.sin(turn + k), 0))
        a = Vector((p[0] + c * long * 0.28, p[1] + s * long * 0.28, 0.05))
        tube(m, bezier(a, a + d * long * 0.45 + Vector((0, 0, 0.04)), a + d * long * 0.9 + Vector((s * k, -c * k, 0)), steps=8), lambda t: 0.045 - 0.03 * t, 10)


def pepper(x, y, turn, long=0.8):
    m = Mat("pepper", "#d91c0e", 0.12, coat_weight=1.0)
    stem = Mat("stem", "#4d8a26", 0.5)
    c, s = math.cos(turn), math.sin(turn)
    p = at(x, y)
    tube(m, bezier((p[0], p[1], 0.09), (p[0] + c * long * 0.5 - s * 0.06, p[1] + s * long * 0.5 + c * 0.06, 0.08), (p[0] + c * long, p[1] + s * long, 0.03)), lambda t: 0.09 * (1 - t) ** 0.6 + 0.008, 18)
    ball(m, (p[0], p[1], 0.09), 0.09)
    tube(stem, bezier((p[0] - c * 0.05, p[1] - s * 0.05, 0.1), (p[0] - c * 0.2, p[1] - s * 0.2 + 0.03, 0.13), (p[0] - c * 0.3, p[1] - s * 0.3 + 0.08, 0.12)), 0.024, 8)


def coin(x, y, tone="#d8a848"):
    m = Mat("coin", tone, 0.3, metallic=1.0)
    p = at(x, y)
    lathe(m, [(0, 0.03), (0.2, 0.03), (0.21, 0.045), (0.235, 0.045), (0.24, 0.03), (0.24, 0)], p)
    lathe(m, [(0.1, 0.03), (0.115, 0.042), (0.13, 0.03)], p)


def button(x, y, tone="#3f7fbf"):
    m = Mat("button", tone, 0.2, coat_weight=0.6)
    dark = Mat("hole", "#14202c", 0.8)
    p = at(x, y)
    lathe(m, [(0, 0.05), (0.12, 0.05), (0.15, 0.075), (0.2, 0.07), (0.21, 0.04), (0.2, 0)], p)
    for a in range(4):
        lathe(dark, [(0, 0.053), (0.025, 0.053)], (p[0] + math.cos(a * 1.57 + 0.78) * 0.055, p[1] + math.sin(a * 1.57 + 0.78) * 0.055, 0), steps=16)


def fallen(n, seed, avoid=(), tones=(("#8a5a1c", "#d9a83c"), ("#6d3a14", "#b8742c"), ("#3f6a1c", "#8fb23c"))):
    q = random.Random(seed)
    mats = [green("fall" + str(i), *t) for i, t in enumerate(tones)]
    for x, y in around(n, seed, avoid):
        long = q.uniform(0.35, 0.75)
        leaf(mats[q.randrange(len(mats))], at(x, y, 0.02), q.random() * TAU, long, long * q.uniform(0.18, 0.3), 0.06, tilt=(q.uniform(-0.15, 0.15), q.uniform(-0.1, 0.1)))


def grass(n, seed, avoid=()):
    q = random.Random(seed)
    m = green("grass", "#3a6a1c", "#86b53c")
    for x, y in around(n, seed, avoid):
        # In the joints only.
        x = round((x - 35) / 162) * 162 + 35 + 81 + q.uniform(-3, 3)
        for _ in range(q.randrange(4, 9)):
            a, l = q.random() * TAU, q.uniform(0.12, 0.3)
            p = at(x + q.uniform(-5, 5), y + q.uniform(-9, 9), -0.03)
            tube(m, bezier(p, (p[0] + math.cos(a) * l * 0.4, p[1] + math.sin(a) * l * 0.4, l * 0.7), (p[0] + math.cos(a) * l, p[1] + math.sin(a) * l, l * 0.6), steps=4), lambda t: 0.016 * (1 - t) + 0.002, 5)


def earth():
    """Soil that the ants have carried out, around the nest."""
    q = random.Random(77)
    mats = [Mat("crumb" + str(i), c, 0.9) for i, c in enumerate(("#8c5226", "#b57840", "#6a3a1a"))]
    kinds = [ball(m, size=0.05, rough=0.6, seed=i, fine=2) for i, m in enumerate(mats)]
    for _ in range(420):
        a, d = q.random() * TAU, 0.45 + abs(q.gauss(0, 0.42))
        copy(kinds[q.randrange(3)], (0.84 + math.cos(a) * d, -3.2 + math.sin(a) * d, 0.01), (q.random() * 6, q.random() * 6, 0), q.uniform(0.15, 0.8) * (1.2 - min(1, d / 1.8)))
    for o in kinds:
        bpy.data.objects.remove(o)


# ---------------------------------------------------------------- the places

#: Tall things of each place, (x, y, radius, height), to be drawn over what passes behind them.
TALL = {
    0: [(520, 175, 62, 1.8), (520, 175, 30, 2.86), (930, 560, 58, 0.95)],
    1: [(x, y, 43, 3.2) for x in (380, 900) for y in (130, 510)] + [(610, 260, 24, 2.6), (610, 400, 24, 2.6)],
    2: [(460, 530, 52, 0.8)],
    3: [(480, 160, 84, 1.42), (480, 160, 70, 2.0)],
    4: [(640, 180, 86, 0.7), (390, 190, 52, 0.95)],
    5: [(440, 110, 50, 0.4), (440, 530, 50, 0.4)],
}


def bep():
    lights()
    window(560, 300, 11.5, 7.4, (3, 3), 0.1)
    tiles(encaustic())
    bottle(520, 175, 62)
    water([(640, 440, 70), (715, 478, 48)], 4)
    jar(930, 560, 58)
    bottle_cap(860, 270, 40)
    scallion(1190, 640, 2.5)
    scallion(1235, 610, 2.2, 1.0)
    pepper(330, 30, -0.4)
    pepper(1240, 90, 2.2, 0.7)
    fallen(5, 11, [(600, 320, 420), (84, 320, 160)], (("#2f6a1c", "#7cb63c"),))
    # A chopping board's corner and an enamel basin at the edges.
    board = wooden("board", ("#8a5426", "#c98d50", "#eec48c"))
    box(board, 5, 3.4, 0.3, at(180, -190), (0, 0, 0.12), 0.12, 4)
    basin(1330, 830, 2.6)
    earth()


def basin(x, y, r):
    white = Mat("basin", "#f6f2e6", 0.12, coat_weight=1.0)
    blue = Mat("rim", "#1d56a8", 0.15, coat_weight=1.0)
    p = at(x, y)
    lathe(white, [(0, 0.05), (r * 0.7, 0.05), (r * 0.96, 0.9), (r, 0.92), (r * 1.0, 0.86), (r * 0.76, 0)], p, steps=128)
    tube(blue, [(p[0] + math.cos(a / 128 * TAU) * r, p[1] + math.sin(a / 128 * TAU) * r, 0.92) for a in range(128)], 0.06, 14, close=True)


def gam():
    lights(3.4, "#ffdca8", 0.74, "#e6ecea", "#b09a80")
    # Light comes in under one side of the table.
    window(640, 330, 15.5, 5.4, (4, 1), -0.06, bar=0.7)
    terrazzo()
    for x in (380, 900):
        for y in (130, 510):
            table_leg(x, y, 38)
    for y in (260, 400):
        stool_leg(610, y, 24)
    dep(720, 575, 620, 590)
    coin(260, 560)
    coin(1130, 215, "#c9cdd2")
    button(470, 330)
    button(1210, 560, "#d8472e")
    fluffball(1010, 330, 0.24)
    fluffball(250, 90, 0.3)
    fluffball(760, 40, 0.2)
    pencil(1210, 330, 1330, 420, "#3f9a4c")
    scatter("com", [(300, 420), (322, 436), (540, 600), (990, 60), (1006, 74), (740, 440)], 0.7)
    earth()


def fluffball(x, y, r):
    m = Mat("fluff", "#a9a398", 1.0)
    q = random.Random(int(x))
    p = at(x, y, r * 0.35)
    for _ in range(70):
        pts = []
        d = Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 0.5))).normalized()
        c = Vector(p)
        for i in range(5):
            v = c + d * r * (0.3 + 0.75 * q.random())
            v.z = max(0.01, v.z)
            pts.append(v)
            d.rotate(Euler((q.uniform(-1, 1), q.uniform(-1, 1), q.uniform(-1.6, 1.6))))
        tube(m, bezier(*pts, steps=4), 0.0035, 4)


def khach():
    lights(3.6, "#ffe2b4", 0.78)
    window(700, 330, 12.5, 7.6, (4, 2), -0.05)
    parquet()
    rug(1040, 545, 9.6, 5.3, 0.02)
    car(430, 300, 520, 250)
    remote(760, 470, 900, 520)
    water([(700, 170, 62), (765, 135, 42)], 7)
    football(460, 530, 52)
    pencil(900, 300, 1040, 330)
    pencil(250, 70, 330, 20, "#3f86cf")
    block(205, 590, "#e8b62c", 0.3)
    block(318, 622, "#3f8fd0", -0.2)
    block(250, 672, "#58a944", 0.9)
    button(620, 60, "#e35a8a")
    scatter("snack", [(620, 610), (640, 590), (600, 640), (1130, 560)], 0.8)
    earth()


def block(x, y, tone, turn):
    m = Mat("toy", tone, 0.25, coat_weight=0.6)
    p = at(x, y)
    box(m, 0.52, 0.52, 0.42, p, (0, 0, turn), 0.03)
    for i in (-1, 1):
        for j in (-1, 1):
            c, s = math.cos(turn), math.sin(turn)
            u, v = i * 0.125, j * 0.125
            lathe(m, [(0, 0.5), (0.07, 0.5), (0.08, 0.49), (0.08, 0.42)], (p[0] + u * c - v * s, p[1] + u * s + v * c, 0), steps=32)


def san():
    lights(4.4, "#fff0cc", 1.0, "#cfe2f2", "#b8a07c")
    leaves_above(5, [(1080, 60, 46, 3.4), (120, -40, 40, 2.8), (1300, 660, 40, 3.0), (250, 760, 24, 2.2)])
    bricks()
    flowerpot(480, 160, 84)
    water([(560, 480, 76), (650, 520, 54)], 3)
    rock(800, 330, 46, 3)
    rock(868, 370, 30, 8)
    broom(820, 90, 1010, 60)
    keep = [(480, 160, 110), (560, 480, 110), (650, 520, 90), (800, 330, 70), (84, 320, 120)]
    fallen(34, 9, keep)
    grass(60, 4, keep)
    for i, (x, y) in enumerate(around(26, 31, keep)):
        rock(x, y, 5 + (i * 7) % 6, i)
    earth()


def ban():
    lights(3.4, "#ffe9c6", 1.0)
    window(620, 330, 12, 7.0, (3, 2), 0.08)
    stone_top()
    knife(420, 480, 690, 540)
    bowl(640, 180, 86)
    water([(850, 420, 58), (905, 460, 38)], 9)
    jar(390, 190, 52)
    board = wooden("board", ("#7d4a20", "#c08548", "#e8bd84"))
    box(board, 6.4, 4.6, 0.26, at(1010, -150), (0, 0, -0.05), 0.12, 4)
    for i in range(4):
        half_lime(1190 + (i % 2) * 58, 590 + i * 34, i)
    scallion(250, 620, 0.5, 1.6)
    scallion(262, 652, 0.4, 1.5)
    pepper(1240, 210, 2.6)
    pepper(1200, 260, 2.2, 0.7)
    pepper(170, 40, -0.5)
    fallen(9, 3, [(600, 320, 380), (84, 320, 150)], (("#2f7a1c", "#7cc63c"),))
    scatter("vung", around(24, 12, [(600, 200, 200), (560, 510, 150), (84, 320, 110)]), 0.75)
    earth()


def half_lime(x, y, seed):
    n = 512
    u, v = plane(n)
    rr, t = np.hypot(u, v), np.arctan2(v, u)
    layers = [(u * 0 - 1, "#e9f2b8", 0.02)]
    wedge = np.abs(((t / TAU * 9 + seed * 0.1) % 1) - 0.5) * TAU / 9 * rr
    layers.append((np.maximum(rr - 0.8, wedge - 0.27 * rr), "#b9d84c", 0.03))
    layers.append((-(rr - 0.93), "#4f9a24", 0.02))
    m = Mat("lime", rough=0.12, coat_weight=1.0, subsurface_weight=0.3, subsurface_scale=0.05)
    m.set("Base Color", m.picture(image_of("lime", paint(n, *layers))))
    skin_ = Mat("peel", "#3f8a1e", 0.35)
    skin_.bump(skin_.cells(30), 0.3, 0.01)
    lathe(skin_, [(0, 0), (0.2, 0.03), (0.27, 0.14), (0.28, 0.24)], at(x, y))
    flat_uv(lathe(m, [(0, 0.24), (0.28, 0.24)], at(x, y)), 0.285)


def mam():
    lights(3.4, "#ffe2b0", 0.85)
    window(640, 320, 13, 7.6, (4, 3), 0.06)
    ground(wooden("bed", ("#3a180a", "#74381a", "#a86030")), -0.1)
    sedge_mat()
    bowl(440, 110, 50)
    bowl(440, 530, 50)
    chopsticks(530, 590, 350, 606)
    chopsticks(350, 34, 530, 50)
    petals(20, 6)
    scatter("dua", [(262, 90), (280, 104), (256, 118), (300, 560), (318, 548), (1180, 610), (1160, 40), (1176, 52)], 0.8)
    earth()


def petals(n, seed):
    pink = Mat("peach", "#ff9ab8", 0.5, subsurface_weight=0.4, subsurface_scale=0.04)
    heart = Mat("heart", "#ffd65a", 0.6)
    q = random.Random(seed)
    for i, (x, y) in enumerate(around(n, seed, [(600, 320, 300), (850, 325, 260), (84, 320, 110)])):
        p = at(x, y, 0.02)
        k = q.uniform(0.75, 1.1)
        t = q.random() * 6
        if i % 3:
            ball(pink, p, (0.1 * k, 0.07 * k, 0.015), (0.1, 0.1, t), fine=3)
            continue
        for j in range(5):
            a = j / 5 * TAU + t
            ball(pink, (p[0] + math.cos(a) * 0.1 * k, p[1] + math.sin(a) * 0.1 * k, 0.04), (0.105 * k, 0.082 * k, 0.018), (0, -0.25, a), fine=3)
        ball(heart, (p[0], p[1], 0.05), 0.04 * k, fine=3)


PLACES = [bep, gam, khach, san, ban, mam]


def render(zone, path, quick=False):
    fresh(20 if quick else 56)
    PLACES[zone]()
    above(*FRAME, SHARP / (2 if quick else 1), MIDDLE, EYE, flat=False)
    shoot(path)


if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    quick = "--quick" in sys.argv
    zones = [int(a) for a in sys.argv[2:] if a.isdigit()] or range(6)
    for zone in zones:
        render(zone, out / f"floor-{zone}.png", quick)
        print("floor", zone, flush=True)
