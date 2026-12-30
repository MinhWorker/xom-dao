"""What every picture of Đàn Kiến Tha Mồi shares: units, light, materials, shapes and rendering.

One Blender unit is 100 units of the game's map. The map's y goes down, so a spot (x, y) of it is
(x / 100, -y / 100) here, seen from right above. The light comes from the upper left.
"""

import math
import random

import bpy  # Comes first: it brings the next ones.
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector, noise

TAU = math.pi * 2


def fresh(samples=64):
    """An empty scene, rendered by Cycles on the processor."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 8
    scene.cycles.transparent_max_bounces = 12
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    return scene


def srgb(value):
    """`#rrggbb` as the linear colour Blender works in."""
    value = value.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(value[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


# ---------------------------------------------------------------- materials


class Mat:
    """A Principled material and short names for the nodes that feed it."""

    def __init__(self, name, color="#888888", rough=0.5, **more):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.out = self.t.nodes.new("ShaderNodeOutputMaterial")
        self.b = self.t.nodes.new("ShaderNodeBsdfPrincipled")
        self.t.links.new(self.b.outputs[0], self.out.inputs[0])
        self.set("Base Color", color)
        self.set("Roughness", rough)
        # Light goes nearly as deep in every colour, or white food turns green.
        self.b.inputs["Subsurface Radius"].default_value = (1.0, 0.72, 0.5)
        for key, value in more.items():
            self.set(key.replace("_", " ").title().replace("Ior", "IOR"), value)

    def set(self, key, value, node=None):
        slot = (node or self.b).inputs[key]
        if isinstance(value, bpy.types.NodeSocket):
            self.t.links.new(value, slot)
        elif isinstance(value, str):
            slot.default_value = srgb(value)
        else:
            slot.default_value = value
        return self

    def node(self, kind, out=0, props=None, **inputs):
        n = self.t.nodes.new(kind)
        for key, value in (props or {}).items():
            setattr(n, key, value)
        for key, value in inputs.items():
            self.set(key.replace("_", " "), value, n)
        return n.outputs[out]

    def where(self, kind="Object"):
        return self.node("ShaderNodeTexCoord", kind)

    def moved(self, at, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0)):
        n = self.t.nodes.new("ShaderNodeMapping")
        self.t.links.new(at, n.inputs[0])
        n.inputs["Scale"].default_value = scale
        n.inputs["Location"].default_value = loc
        n.inputs["Rotation"].default_value = rot
        return n.outputs[0]

    def noise(self, scale=5.0, detail=4.0, rough=0.55, at=None, warp=0.0):
        return self.node(
            "ShaderNodeTexNoise",
            Vector=at or self.where(),
            Scale=scale,
            Detail=detail,
            Roughness=rough,
            Distortion=warp,
        )

    def cells(self, scale=5.0, feature="F1", out="Distance", at=None, random=1.0):
        return self.node(
            "ShaderNodeTexVoronoi",
            out,
            {"feature": feature},
            Vector=at or self.where(),
            Scale=scale,
            Randomness=random,
        )

    def ramp(self, value, *stops):
        """`stops` are (place, colour) with a colour as `#rrggbb` or a grey."""
        n = self.t.nodes.new("ShaderNodeValToRGB")
        self.t.links.new(value, n.inputs[0])
        line = n.color_ramp.elements
        while len(line) < len(stops):
            line.new(0.5)
        for e, (place, color) in zip(line, stops):
            e.position = place
            e.color = srgb(color) if isinstance(color, str) else (color, color, color, 1)
        return n.outputs[0]

    def mix(self, k, a, b, how="MIX"):
        n = self.t.nodes.new("ShaderNodeMix")
        n.data_type = "RGBA"
        n.blend_type = how
        for i, value in ((0, k), (6, a), (7, b)):
            slot = n.inputs[i]
            if isinstance(value, bpy.types.NodeSocket):
                self.t.links.new(value, slot)
            else:
                slot.default_value = srgb(value) if isinstance(value, str) else value
        return n.outputs[2]

    def math(self, how, a, b=0.0, c=0.0):
        n = self.t.nodes.new("ShaderNodeMath")
        n.operation = how
        for i, value in enumerate((a, b, c)):
            if isinstance(value, bpy.types.NodeSocket):
                self.t.links.new(value, n.inputs[i])
            else:
                n.inputs[i].default_value = value
        return n.outputs[0]

    def bump(self, height, strength=0.4, distance=0.02):
        last = self.b.inputs["Normal"].links
        normal = self.node("ShaderNodeBump", Height=height, Strength=strength, Distance=distance)
        if last:
            self.t.links.new(last[0].from_socket, normal.node.inputs["Normal"])
        return self.set("Normal", normal)

    def picture(self, image, at=None, how="Cubic", extend="REPEAT"):
        n = self.t.nodes.new("ShaderNodeTexImage")
        n.image = image
        n.interpolation = how
        n.extension = extend
        self.t.links.new(at or self.where("UV"), n.inputs[0])
        return n.outputs[0]

    def displace(self, height, scale=0.05, middle=0.5):
        n = self.node("ShaderNodeDisplacement", Height=height, Scale=scale, Midlevel=middle)
        self.t.links.new(n, self.out.inputs[2])
        self.m.displacement_method = "BOTH"
        return self


def clear_mat(name, color="#ffffff", rough=0.02, ior=1.33, dark=0.12, shade=None):
    """Water or glass, which lets the sun through instead of casting a black shadow."""
    m = Mat(name, color, rough, transmission_weight=1.0, ior=ior)
    path = m.t.nodes.new("ShaderNodeLightPath")
    ray = m.math("MAXIMUM", path.outputs["Is Shadow Ray"], path.outputs["Is Diffuse Ray"])
    clear = m.node("ShaderNodeBsdfTransparent")
    clear.node.inputs[0].default_value = srgb(shade) if shade else (1 - dark, 1 - dark * 0.8, 1 - dark * 0.7, 1)
    both = m.t.nodes.new("ShaderNodeMixShader")
    m.t.links.new(ray, both.inputs[0])
    m.t.links.new(m.b.outputs[0], both.inputs[1])
    m.t.links.new(clear, both.inputs[2])
    m.t.links.new(both.outputs[0], m.out.inputs[0])
    return m


def image_of(name, pixels, color=True):
    """A Blender picture of an array of h × w × 3, 0 to 1, its first row at the top."""
    h, w = pixels.shape[:2]
    image = bpy.data.images.new(name, w, h, alpha=False, float_buffer=not color)
    image.colorspace_settings.name = "sRGB" if color else "Non-Color"
    full = np.ones((h, w, 4), np.float32)
    full[..., :3] = pixels if pixels.ndim == 3 else pixels[..., None]
    image.pixels.foreach_set(full[::-1].ravel())
    image.pack()
    return image


# ---------------------------------------------------------------- shapes


def link(name, mesh, mat=None, at=(0, 0, 0), turn=(0, 0, 0), size=1.0, soft=True):
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    o.location = at
    o.rotation_euler = turn
    if size != 1.0 and mesh:
        mesh.transform(Matrix.Diagonal((*((size,) * 3 if isinstance(size, (int, float)) else size), 1)))
    for m in mat if isinstance(mat, (list, tuple)) else [mat]:
        if m:
            mesh.materials.append(m.m if isinstance(m, Mat) else m)
    if soft and hasattr(mesh, "polygons"):
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    return o


def mesh_of(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    return me


def tidy(me):
    """Joins doubled points and turns all faces outwards."""
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    return me


def ball(mat, at=(0, 0, 0), size=1.0, turn=(0, 0, 0), rough=0.0, seed=0, freq=2.0, fine=4, shape=None):
    """A sphere of radius 1 scaled by `size`, lumpy by `rough`; `shape(v)` may bend every point."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=fine, radius=1)
    for v in bm.verts:
        if rough:
            v.co *= 1 + rough * noise.noise(v.co * freq + Vector((seed * 7.1, seed * 3.7, seed)))
        if shape:
            v.co = Vector(shape(v.co))
    me = bpy.data.meshes.new("ball")
    bm.to_mesh(me)
    bm.free()
    return link("ball", me, mat, at, turn, size)


def lathe(mat, profile, at=(0, 0, 0), turn=(0, 0, 0), size=1.0, steps=96, soft=True, wave=None):
    """A line of (radius, height) turned around; `wave(angle, i)` changes the radius."""
    verts, faces = [], []
    n = len(profile)
    for s in range(steps):
        a = s / steps * TAU
        for i, (r, z) in enumerate(profile):
            k = r * (wave(a, i) if wave else 1)
            verts.append((math.cos(a) * k, math.sin(a) * k, z))
    for s in range(steps):
        t = (s + 1) % steps
        for i in range(n - 1):
            faces.append((s * n + i, t * n + i, t * n + i + 1, s * n + i + 1))
    return link("lathe", tidy(mesh_of("lathe", verts, faces)), mat, at, turn, size, soft)


def tube(mat, pts, radius, sides=16, close=False, at=(0, 0, 0), turn=(0, 0, 0), size=1.0):
    """A round rod along points; `radius` is a number or a function of 0 to 1."""
    pts = [Vector(p) for p in pts]
    verts, faces = [], []
    n = len(pts)
    up = Vector((0, 0, 1))
    for i, p in enumerate(pts):
        d = (pts[(i + 1) % n if close else min(i + 1, n - 1)] - pts[(i - 1) % n if close else max(i - 1, 0)]).normalized()
        side = d.cross(up)
        side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
        over = side.cross(d).normalized()
        r = radius(i / max(1, n - 1)) if callable(radius) else radius
        for k in range(sides):
            a = k / sides * TAU
            verts.append(p + side * math.cos(a) * r + over * math.sin(a) * r)
    for i in range(n if close else n - 1):
        j = (i + 1) % n
        for k in range(sides):
            l = (k + 1) % sides
            faces.append((i * sides + k, i * sides + l, j * sides + l, j * sides + k))
    if not close:
        faces.append(tuple(reversed(range(sides))))
        faces.append(tuple(range((n - 1) * sides, n * sides)))
    return link("tube", tidy(mesh_of("tube", verts, faces)), mat, at, turn, size)


def bezier(*points, steps=24):
    """A smooth line through points (Catmull-Rom)."""
    pts = [Vector(p) for p in points]
    pts = [pts[0] * 2 - pts[1], *pts, pts[-1] * 2 - pts[-2]]
    out = []
    for i in range(1, len(pts) - 2):
        a, b, c, d = pts[i - 1 : i + 3]
        for s in range(steps):
            t = s / steps
            out.append(
                0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)
            )
    out.append(pts[-2])
    return out


def box(mat, w, d, h, at=(0, 0, 0), turn=(0, 0, 0), round_=0.02, steps=3):
    """A box standing on `at`, its edges rounded."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * w, v.co.y * d, (v.co.z + 0.5) * h))
    if round_:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=round_, segments=steps, affect="EDGES", profile=0.5)
    me = bpy.data.meshes.new("box")
    bm.to_mesh(me)
    bm.free()
    return link("box", me, mat, at, turn)


def slab(mat, outline, h, at=(0, 0, 0), turn=(0, 0, 0), round_=0.02, steps=3, size=1.0):
    """A flat piece of the outline's shape (x, y pairs), `h` thick, with rounded edges."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, 0)) for x, y in outline])
    if face.normal.z < 0:
        bmesh.ops.reverse_faces(bm, faces=[face])
    up = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=(0, 0, h), verts=[g for g in up["geom"] if isinstance(g, bmesh.types.BMVert)])
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if round_:
        flat = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
        bmesh.ops.bevel(bm, geom=flat, offset=round_, segments=steps, affect="EDGES", profile=0.5)
    me = bpy.data.meshes.new("slab")
    bm.to_mesh(me)
    bm.free()
    o = link("slab", me, mat, at, turn, size)
    return o


def blob_line(r, rough, seed, n=64, freq=1.6):
    """An uneven round outline."""
    out = []
    for i in range(n):
        a = i / n * TAU
        k = 1 + rough * noise.noise(Vector((math.cos(a) * freq, math.sin(a) * freq, seed * 3.3)))
        out.append((math.cos(a) * r * k, math.sin(a) * r * k))
    return out


def copy(o, at, turn=(0, 0, 0), size=1.0):
    c = o.copy()
    bpy.context.collection.objects.link(c)
    c.location = at
    c.rotation_euler = turn
    c.scale = (size, size, size) if isinstance(size, (int, float)) else size
    return c


def drops(mat, blobs, at=(0, 0, 0), size=(1, 1, 1), fine=0.03):
    """Liquid or flesh that runs together: `blobs` are (x, y, z, radius)."""
    data = bpy.data.metaballs.new("drops")
    data.resolution = data.render_resolution = fine
    for x, y, z, r in blobs:
        e = data.elements.new()
        e.co = (x, y, z)
        e.radius = r
    o = bpy.data.objects.new("drops" + str(len(bpy.data.metaballs)) + "x", data)
    bpy.context.collection.objects.link(o)
    o.scale = size
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    me.transform(Matrix.Diagonal((*size, 1)))
    me.materials.clear()
    return link("drops", me, mat, at)


def subdivide(o, levels=2):
    m = o.modifiers.new("smooth", "SUBSURF")
    m.levels = m.render_levels = levels
    return o


def group(objects, at=(0, 0, 0), turn=(0, 0, 0), size=1.0):
    """Moves several things as one."""
    e = bpy.data.objects.new("group", None)
    bpy.context.collection.objects.link(e)
    for o in objects:
        if o.parent is None:
            o.parent = e
    e.location = at
    e.rotation_euler = turn
    e.scale = (size, size, size) if isinstance(size, (int, float)) else size
    return e


def pile(make, n, radius, grain, seed=1, flat=0.5, turn3=True):
    """Drops `n` copies of `make(i)`'s things into a heap: each rests on those already below it."""
    roll = random.Random(seed)
    kinds = [make(i) for i in range(5)]
    down = []
    for i in range(n):
        best = None
        for _ in range(14):
            a = roll.random() * TAU
            d = radius * math.sqrt(roll.random()) * (0.98 if i < n * 0.6 else 0.62)
            x, y = math.cos(a) * d, math.sin(a) * d
            z = grain * flat
            for px, py, pz in down:
                gap = math.hypot(px - x, py - y)
                if gap < grain * 1.55:
                    z = max(z, pz + math.sqrt(max(0, (grain * 1.55) ** 2 - gap * gap)) * flat)
            if best is None or z < best[2]:
                best = (x, y, z)
        down.append(best)
        turn = (roll.uniform(-0.5, 0.5), roll.uniform(-0.5, 0.5), roll.random() * TAU) if turn3 else (0, 0, roll.random() * TAU)
        copy(kinds[i % 5], best, turn, roll.uniform(0.9, 1.08))
    for o in kinds:
        bpy.data.objects.remove(o)
    return down


# ---------------------------------------------------------------- light and camera


def sun(strength=3.0, color="#fff1d8", height=48, toward=-48, soft=6):
    """From the upper left; `height` is its angle over the floor and `soft` its width in degrees."""
    data = bpy.data.lights.new("sun", "SUN")
    data.energy = strength
    data.color = srgb(color)[:3]
    data.angle = math.radians(soft)
    o = bpy.data.objects.new("sun", data)
    bpy.context.collection.objects.link(o)
    # Points along -z; tilted so that it falls towards the lower right.
    away = math.radians(90 - height)
    o.rotation_euler = Euler((0, 0, 0))
    way = Vector((math.cos(math.radians(toward)) * math.sin(away), math.sin(math.radians(toward)) * math.sin(away), -math.cos(away)))
    o.rotation_euler = way.to_track_quat("-Z", "Y").to_euler()
    return o


def panel(at, size, power, color="#ffffff", to=(0, 0, 0)):
    data = bpy.data.lights.new("panel", "AREA")
    data.shape = "RECTANGLE"
    data.size, data.size_y = size if isinstance(size, tuple) else (size, size)
    data.energy = power
    data.color = srgb(color)[:3]
    o = bpy.data.objects.new("panel", data)
    bpy.context.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    return o


def glint(at, size=1.7, power=16.0):
    """Four window panes seen only as a reflection in wet and polished things."""
    m = bpy.data.materials.new("glint")
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    e = t.nodes.new("ShaderNodeEmission")
    e.inputs[1].default_value = power
    t.links.new(e.outputs[0], t.nodes.new("ShaderNodeOutputMaterial").inputs[0])
    for i in (-0.56, 0.56):
        for j in (-0.56, 0.56):
            o = box(m, size, size, 0.01, (at[0] + i * size, at[1] + j * size, at[2]), round_=0)
            o.visible_camera = o.visible_diffuse = o.visible_shadow = o.visible_transmission = False


def sky(color="#cfe0ee", strength=0.6, low="#8a6a4c"):
    """The light from all around: `color` from above and `low` from the sides."""
    world = bpy.data.worlds.new("world")
    bpy.context.scene.world = world
    world.use_nodes = True
    t = world.node_tree
    t.nodes.clear()
    out = t.nodes.new("ShaderNodeOutputWorld")
    back = t.nodes.new("ShaderNodeBackground")
    ramp = t.nodes.new("ShaderNodeValToRGB")
    split = t.nodes.new("ShaderNodeSeparateXYZ")
    at = t.nodes.new("ShaderNodeTexCoord")
    t.links.new(at.outputs["Generated"], split.inputs[0])
    t.links.new(split.outputs[2], ramp.inputs[0])
    ramp.color_ramp.elements[0].color = srgb(low)
    ramp.color_ramp.elements[1].color = srgb(color)
    ramp.color_ramp.elements[1].position = 0.7
    t.links.new(ramp.outputs[0], back.inputs[0])
    back.inputs[1].default_value = strength
    t.links.new(back.outputs[0], out.inputs[0])


def above(w, h, sharp, middle=(0, 0), high=40.0, flat=True):
    """Looks straight down on w × h map units around `middle`, `sharp` dots for each unit."""
    scene = bpy.context.scene
    data = bpy.data.cameras.new("eye")
    o = bpy.data.objects.new("eye", data)
    bpy.context.collection.objects.link(o)
    o.location = (middle[0] / 100, -middle[1] / 100, high)
    wide = max(w, h) / 100
    if flat:
        data.type = "ORTHO"
        data.ortho_scale = wide
    else:
        data.angle = 2 * math.atan(wide / 2 / high)
    data.clip_end = 200
    scene.camera = o
    scene.render.resolution_x = round(w * sharp)
    scene.render.resolution_y = round(h * sharp)
    return o


def shoot(path, clear=False, samples=None):
    scene = bpy.context.scene
    scene.render.film_transparent = clear
    if samples:
        scene.cycles.samples = samples
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
