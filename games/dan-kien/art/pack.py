"""Packs what Blender has rendered into the files the client loads, in ../assets.

    python pack.py <sprites folder> <floors folder> <rooms folder>
"""

import json
import math
import pathlib
import sys

import numpy as np
from PIL import Image

SIDE = 2048
GAP = 10
OUT = pathlib.Path(__file__).parent.parent / "assets"
ROOMS = ("tho", "ham", "chan", "cua", "mui", "chua", "linh", "trinhsat")


def shapes():
    """White shapes to be coloured: a soft spot, a disc, a ring and a hard dot."""
    y, x = np.mgrid[0:128, 0:128] - 63.5
    r = np.hypot(x, y) / 62
    for name, a in (
        ("dot", np.clip(1 - r, 0, 1) ** 1.7),
        ("ball", np.clip((1 - r) * 20, 0, 1)),
        ("ring", np.clip(1 - np.abs(r - 0.94) / 0.05, 0, 1) ** 0.7),
        ("pixel", np.ones_like(r)),
    ):
        pic = np.full((128, 128, 4), 255, np.uint8)
        pic[..., 3] = a * 255
        yield name, Image.fromarray(pic), {"w": 1, "h": 1}


def reach(pic, size):
    """Half the size of the body in it, without thin feelers and stalks."""
    solid = np.asarray(pic)[..., 3] > 128
    out = []
    for axis, whole in ((0, size["w"]), (1, size["h"])):
        line = solid.sum(axis)
        wide = np.nonzero(line > line.max() * 0.22)[0]
        n = len(line)
        out.append(round((max(n - 2 * wide[0], 2 * wide[-1] - n) / n) * whole / 2, 1))
    return out


def atlas(folder, signs):
    things = [*shapes()]
    for path in sorted(folder.glob("*.png")):
        pic = Image.open(path).convert("RGBA")
        k = 0.74 if "-" in path.stem and not path.stem.endswith("-0") else 0.84 if pic.width > 250 else 1
        # Smaller with its colours multiplied in, or its edges turn dark.
        pic = pic.convert("RGBa").resize((round(pic.width * k), round(pic.height * k)), Image.LANCZOS).convert("RGBA")
        things.append((path.stem, pic, json.loads(path.with_suffix(".json").read_text())))
    for path in sorted(signs.glob("sign-*.png")):
        things.append((path.stem, Image.open(path).convert("RGBA"), {"w": 1, "h": 1}))
    things.sort(key=lambda t: -t[1].height)
    x, y, shelf, spots = GAP, GAP, 0, []
    for name, pic, size in things:
        if x + pic.width + GAP > SIDE:
            x, y, shelf = GAP, y + shelf + GAP, 0
        shelf = max(shelf, pic.height)
        spots.append((name, pic, size, x, y))
        x += pic.width + GAP
    # Many phones take no taller picture.
    assert y + shelf + GAP <= 4096, y + shelf
    tall = math.ceil((y + shelf + GAP) / 64) * 64
    sheet = Image.new("RGBA", (SIDE, tall))
    book = {}
    for name, pic, size, x, y in spots:
        sheet.paste(pic, (x, y))
        book[name] = [x, y, pic.width, pic.height, round(size["w"], 2), round(size["h"], 2)]
        if name.isalpha() and size["w"] > 1:
            book[name] += reach(pic, size)
    sheet.save(OUT / "atlas.webp", quality=86, method=6, alpha_quality=90)
    lines = ",\n".join(f'    "{k}": {json.dumps(v)}' for k, v in sorted(book.items()))
    (OUT / "atlas.json").write_text(f'{{\n  "side": [{SIDE}, {tall}],\n  "things": {{\n{lines}\n  }}\n}}\n')
    print("atlas", SIDE, tall)


def floors(folder):
    small = Image.new("RGB", (480 * 2, 288 * 3))
    for i in range(6):
        pic = Image.open(folder / f"floor-{i}.png").convert("RGB")
        pic.save(OUT / f"floor-{i}.webp", quality=80, method=6)
        w, h = pic.size
        cut = pic.crop((int(w * 0.11), int(h * 0.1), int(w * 0.89), int(h * 0.88)))
        small.paste(cut.resize((480, 288), Image.LANCZOS), (480 * (i % 2), 288 * (i // 2)))
    small.save(OUT / "places.webp", quality=80, method=6)


def rooms(folder):
    sheet = Image.new("RGB", (480 * 4, 284 * 8))
    for j, name in enumerate(ROOMS):
        for i in range(4):
            sheet.paste(Image.open(folder / f"room-{name}-{i}.png").convert("RGB"), (480 * i, 284 * j))
    sheet.save(OUT / "rooms.webp", quality=80, method=6)


if __name__ == "__main__":
    sprites, planks, dens = map(pathlib.Path, sys.argv[1:4])
    atlas(sprites, dens)
    if len(sys.argv) < 5:
        floors(planks)
        rooms(dens)
