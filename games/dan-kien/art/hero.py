"""The Hub's picture of the game: a drumstick on its way home. python hero.py <out.png> [--quick]"""

import sys

from floors import bottle, bottle_cap, encaustic, jar, lights, new_things, scallion, tiles, window
from foods import bits, dui
from kit import *
from rooms import place


def carry(x, y, turn, long, kind, step):
    """An ant with a grain in its jaws."""
    place("tho", x, y, turn, long, step, z=0)
    make, _, _ = bits(kind)
    o = make(step)
    o.scale = (1.9 * long / 0.5,) * 3
    o.location = (x + math.cos(turn) * long * 0.62, y + math.sin(turn) * long * 0.62, 0.17 * long / 0.5)
    o.rotation_euler = (0.3, 0.2, turn + 1.2)


def hero(path, quick):
    fresh(24 if quick else 96)
    lights(4.6, "#ffd9a0", 0.34, "#d5e2f2", "#8a6a50")
    window(330, 170, 6.4, 7.5, (3, 3), 0.1)
    tiles(encaustic())
    leg = group(new_things(dui), (1.62, -1.62, 0.17), (0, -0.05, 2.75), 1.45)
    del leg
    r = random.Random(5)
    for i in range(17):
        a = i / 17 * TAU + 0.1
        x, y = math.cos(a) * 0.98, math.sin(a) * 0.56
        c, s = math.cos(2.75), math.sin(2.75)
        px, py = 1.52 + x * c - y * s, -1.62 + x * s + y * c
        big = i % 5 == 2
        way = math.atan2(-1.62 - py, 1.52 - px) + r.uniform(-0.25, 0.25)
        place("linh" if big else "tho", px, py, way, 0.72 if big else 0.55, i, z=0, tilt=-0.12)
    place("chua", 1.7, -1.6, 2.95, 0.98, 1, z=0.73, tilt=-0.06)
    for i in range(4):
        t = i / 8
        x, y = -0.15 - t * 2.4, -2.05 + math.sin(t * 4) * 0.28 + t * 0.7
        carry(x, y, math.pi - 0.25 + math.cos(t * 4) * 0.3, 0.5, ("com", "ngo", "duong")[i % 3], i)
    for i, (x, y, a) in enumerate(((3.3, -2.5, 2.7), (3.75, -1.9, 2.9), (2.9, -3.0, 2.6), (4.2, -1.2, 3.0), (3.2, -0.3, 3.2))):
        carry(x, y, a, 0.52, ("com", "vun", "ngo")[i % 3], i + 3)
    bottle(505, -190, 62)
    jar(290, -235, 62)
    bottle_cap(-70, -170, 44)
    scallion(380, 330, 2.7, 1.5)
    scene = bpy.context.scene
    data = bpy.data.cameras.new("eye")
    o = bpy.data.objects.new("eye", data)
    bpy.context.collection.objects.link(o)
    o.location = (0.35, -6.3, 2.75)
    way = Vector((0.62, -1.1, 0.34)) - o.location
    o.rotation_euler = way.to_track_quat("-Z", "Y").to_euler()
    data.lens = 44
    data.shift_x = 0.02
    data.dof.use_dof = True
    data.dof.focus_distance = (Vector((1.5, -1.9, 0.5)) - o.location).length
    data.dof.aperture_fstop = 0.9
    scene.camera = o
    scene.render.resolution_x, scene.render.resolution_y = (1280, 576) if quick else (2560, 1152)
    shoot(path)
    pic = bpy.data.images.load(str(path))
    w, h = pic.size
    dots = np.empty(w * h * 4, np.float32)
    pic.pixels.foreach_get(dots)
    dots = dots.reshape(h, w, 4)
    k = np.clip((np.arange(w) / w - 0.08) / 0.42, 0, 1)
    dots[..., :3] *= (0.3 + 0.7 * k * k * (3 - 2 * k))[None, :, None]
    pic.pixels.foreach_set(dots.ravel())
    pic.filepath_raw = str(path)
    pic.file_format = "PNG"
    pic.save()


if __name__ == "__main__":
    hero(sys.argv[1], "--quick" in sys.argv)
