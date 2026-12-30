"""Everything that moves or is carried, each on a clear ground, seen from right above.

    python sprites.py <out folder> [name ...]

Writes <name>.png with the thing's own spot in the middle, and <name>.json with its size on the map.
"""

import json
import pathlib
import sys

from creatures import THINGS
from foods import BITS, STAGES, WHOLES, heap
from kit import *

#: How much larger than its model a thing is on the map, and dots for each unit of the map.
SIZES = {"nhen": (1.25, 2.2), "thachsung": (1.45, 1.9), "gacon": (2.4, 1.9), "dep": (1.05, 1.7), "coc": (1.08, 1.6), "web": (1.05, 1.5), "honey": (1.0, 2.4), "mound": (1.0, 2.2), "mam": (1.0, 1.5)}  # fmt: skip


def names():
    return [*WHOLES, *[f"{k}-{i}" for k in BITS for i in range(len(STAGES))], *[n for n in THINGS if n != "chua"]]


def one(name, out):
    fresh(56)
    base = name.rstrip("0123456789")
    if "-" in name:
        kind, stage = name.split("-")
        heap(kind, int(stage))
        size, sharp = 1.0, 3.2
    elif name in WHOLES:
        WHOLES[name]()
        size, sharp = SIZES.get(name, (1.0, 0))
    else:
        THINGS[name]()
        size, sharp = SIZES.get(base, (1.0, 1.5))
    # An ant is seen from right above; its own light must not turn with it too much.
    turns = base in ("tho", "linh", "lua", "nhen", "thachsung", "gacon")
    sky("#fdf8f0", 1.0, "#c0a078")
    sun(3.0 if turns else 3.4, "#ffeccc", height=66 if turns else 48, toward=-42, soft=10)
    panel((-3, 3, 6), (3, 3), 150, "#fff8ec")
    glint((-1.7, 1.9, 7), 0.7, 9.0)
    bpy.context.view_layer.update()
    # Its own measure, without the lights' helpers.
    far = 0.0
    graph = bpy.context.evaluated_depsgraph_get()
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or not o.visible_camera:
            continue
        me = o.evaluated_get(graph).to_mesh()
        n = len(me.vertices)
        co = np.empty(n * 3, np.float32)
        me.vertices.foreach_get("co", co)
        m = np.array(o.matrix_world)
        co = co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
        if n:
            far = np.maximum(far, np.abs(co[:, :2]).max(0))
    hw, hh = float(far[0]) * 100 + 5, float(far[1]) * 100 + 5
    if not sharp:
        sharp = 3.0 if max(hw, hh) < 48 else 2.1
    w, h = math.ceil(hw * 2 * size * sharp), math.ceil(hh * 2 * size * sharp)
    above(w / size, h / size, 1, high=30)
    scene = bpy.context.scene
    scene.camera.data.ortho_scale = max(w, h) / size / sharp / 100
    scene.render.resolution_x, scene.render.resolution_y = w, h
    shoot(out / f"{name}.png", clear=True)
    (out / f"{name}.json").write_text(json.dumps({"w": w / sharp, "h": h / sharp}))


if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[2:] or names():
        one(name, out)
        print("sprite", name, flush=True)
