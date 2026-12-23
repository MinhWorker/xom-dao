/**
 * The lacquered horses. One is sculpted from smooth shapes joined into a distance field, turned
 * into triangles once (`horseGeometry`), and all sixteen are drawn as instances whose legs, neck
 * and tail the shader turns about their joints (`horseMaterials`).
 */
import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  MeshDepthMaterial,
  RGBADepthPacking,
  ShaderMaterial,
  Vector3,
} from 'three';

type Point = readonly [number, number, number];
/** How far a point is from a shape's skin; below 0 inside it. */
type Field = (x: number, y: number, z: number) => number;

/** What a triangle is made of, as `part` in the shader. */
const PART = { lacquer: 0, gold: 1, dark: 2, cloth: 3 } as const;

/** Where the limbs turn (the horse faces +x and stands on y = 0). */
const FRONT: Point = [0.2, 0.46, 0];
const HIND: Point = [-0.23, 0.46, 0];
const NECK: Point = [0.13, 0.56, 0];
const TAIL: Point = [-0.38, 0.6, 0];

const clamp01 = (k: number) => Math.min(1, Math.max(0, k));

/** Joins shapes with a fillet of about `k`. */
const melt =
  (k: number, ...fields: Field[]): Field =>
  (x, y, z) => {
    let d = Infinity;
    for (const f of fields) {
      const e = f(x, y, z);
      const h = Math.max(k - Math.abs(d - e), 0) / k;
      d = d === Infinity ? e : Math.min(d, e) - (h * h * k) / 4;
    }
    return d;
  };

/** A bone whose thickness goes from `ra` at `a` to `rb` at `b`, flattened sideways by `flat`. */
const bone =
  (a: Point, b: Point, ra: number, rb = ra, flat = 1): Field =>
  (x, y, z) => {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], (b[2] - a[2]) / flat];
    const [px, py, pz] = [x - a[0], y - a[1], (z - a[2]) / flat];
    const k = clamp01((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz));
    return Math.hypot(px - ux * k, py - uy * k, pz - uz * k) - (ra + (rb - ra) * k);
  };

const egg =
  (at: Point, r: Point): Field =>
  (x, y, z) => {
    const [px, py, pz] = [(x - at[0]) / r[0], (y - at[1]) / r[1], (z - at[2]) / r[2]];
    const near = Math.hypot(px, py, pz);
    const slope = Math.hypot(px / r[0], py / r[1], pz / r[2]);
    return slope ? (near * (near - 1)) / slope : -Math.min(...r);
  };

/** The same shape on both sides. */
const both =
  (f: Field): Field =>
  (x, y, z) =>
    f(x, y, Math.abs(z));

const body: Field = melt(
  0.12,
  egg([-0.02, 0.52, 0], [0.33, 0.185, 0.185]),
  egg([-0.22, 0.54, 0], [0.2, 0.2, 0.195]),
  egg([0.17, 0.54, 0], [0.17, 0.2, 0.18]),
  melt(
    0.1,
    bone([0.17, 0.6, 0], [0.32, 0.93, 0], 0.145, 0.108, 0.86),
    melt(
      0.07,
      egg([0.375, 0.985, 0], [0.135, 0.12, 0.105]),
      bone([0.4, 0.97, 0], [0.575, 0.845, 0], 0.095, 0.078, 0.95),
    ),
  ),
  both(
    melt(
      0.05,
      bone([0.2, 0.46, 0.09], [0.215, 0.24, 0.1], 0.088, 0.062),
      bone([0.215, 0.24, 0.1], [0.215, 0.08, 0.1], 0.062, 0.066),
    ),
  ),
  both(
    melt(
      0.05,
      bone([-0.24, 0.48, 0.095], [-0.27, 0.25, 0.105], 0.105, 0.064),
      bone([-0.27, 0.25, 0.105], [-0.235, 0.08, 0.105], 0.064, 0.066),
    ),
  ),
);
const ears = both(bone([0.315, 1.06, 0.055], [0.3, 1.2, 0.075], 0.042, 0.012));

const mane = melt(
  0.05,
  bone([0.44, 1.09, 0], [0.4, 1.12, 0], 0.045, 0.06, 0.75),
  ...(
    [
      [0.325, 1.115, 0.075],
      [0.235, 1.045, 0.08],
      [0.17, 0.95, 0.083],
      [0.115, 0.845, 0.083],
      [0.055, 0.745, 0.072],
    ] as const
  ).map(([x, y, r]) => bone([x + 0.06, y - 0.02, 0], [x - 0.02, y - 0.015, 0], r, r * 0.72, 0.72)),
);
const tail = melt(
  0.06,
  bone([-0.37, 0.62, 0], [-0.46, 0.65, 0], 0.045, 0.06),
  bone([-0.46, 0.65, 0], [-0.53, 0.5, 0], 0.06, 0.08, 0.85),
  bone([-0.53, 0.5, 0], [-0.52, 0.27, 0], 0.08, 0.022, 0.85),
);
const hooves: Field = (x, y, z) => {
  const leg = (cx: number, cz: number) => Math.hypot(x - cx, Math.abs(z) - cz) - 0.082 + y * 0.14;
  return Math.max(Math.min(leg(0.222, 0.1), leg(-0.228, 0.105)), Math.abs(y - 0.05) - 0.05);
};
/** The saddle cloth and its gilt hem: the body, a little thicker, cut to a band over the back. */
const cloth =
  (thick: number, half: number, low: number): Field =>
  (x, y, z) => {
    const cut = Math.max(Math.abs(x + 0.03) - half, low - y);
    return cut > 0.08 ? cut : Math.max(body(x, y, z) - thick, cut);
  };
const seat = melt(
  0.05,
  egg([-0.03, 0.735, 0], [0.085, 0.045, 0.075]),
  bone([0.045, 0.755, 0], [0.05, 0.775, 0], 0.028, 0.024, 1.4),
  bone([-0.1, 0.75, -0.035], [-0.1, 0.75, 0.035], 0.033),
);
/** A strap round the muzzle and one behind the cheeks. */
const bridle: Field = (x, y, z) => {
  const along = (x - 0.4) * 0.814 - (y - 0.97) * 0.581;
  const strap = Math.min(Math.abs(along - 0.125) - 0.014, Math.abs(along + 0.03) - 0.014);
  const cut = Math.max(strap, 0.78 - y);
  return cut > 0.08 ? cut : Math.max(body(x, y, z) - 0.013, cut);
};
const eyes = both(egg([0.452, 1.0, 0.088], [0.026, 0.032, 0.018]));

interface Skin {
  place: number[];
  normal: number[];
  part: number[];
  /** The three corners of each triangle. */
  index: number[];
}

/** Walks a grid over the box and wraps `f` in triangles (surface nets), adding them to `out` but
 * for those hidden inside `under`. */
function wrap(
  f: Field,
  low: Point,
  high: Point,
  cell: number,
  part: number,
  out: Skin,
  under?: Field,
) {
  const n = low.map((a, i) => Math.ceil(((high[i] as number) - a) / cell) + 1) as [
    number,
    number,
    number,
  ];
  const at = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const value = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++)
        value[at(i, j, k)] = f(low[0] + i * cell, low[1] + j * cell, low[2] + k * cell);
  const spots: (Point | undefined)[] = new Array(value.length);
  const v = (i: number) => value[i] as number;
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        let count = 0;
        const sum = [0, 0, 0];
        for (let axis = 0; axis < 3; axis++)
          for (let side = 0; side < 4; side++) {
            const from = [0, 0, 0];
            from[(axis + 1) % 3] = side & 1;
            from[(axis + 2) % 3] = side >> 1;
            const to = [...from];
            to[axis] = 1;
            const [a0, a1, a2] = from as [number, number, number];
            const [b0, b1, b2] = to as [number, number, number];
            const a = v(at(i + a0, j + a1, k + a2));
            const b = v(at(i + b0, j + b1, k + b2));
            if (a < 0 === b < 0) continue;
            count++;
            from[axis] = a / (a - b);
            for (let c = 0; c < 3; c++) (sum[c] as number) += from[c] as number;
          }
        if (count)
          spots[at(i, j, k)] = [
            low[0] + (i + (sum[0] as number) / count) * cell,
            low[1] + (j + (sum[1] as number) / count) * cell,
            low[2] + (k + (sum[2] as number) / count) * cell,
          ];
      }
  const e = cell * 0.3;
  const slope = new Vector3();
  const known = new Map<Point, number>();
  const corner = (p: Point) => {
    const seen = known.get(p);
    if (seen !== undefined) return out.index.push(seen);
    known.set(p, out.part.length);
    slope
      .set(
        f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]),
        f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]),
        f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e),
      )
      .normalize();
    out.place.push(...p);
    out.normal.push(slope.x, slope.y, slope.z);
    return out.index.push(out.part.push(part) - 1);
  };
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++)
        for (const [step, s, t] of [
          [at(1, 0, 0), at(0, 1, 0), at(0, 0, 1)],
          [at(0, 1, 0), at(0, 0, 1), at(1, 0, 0)],
          [at(0, 0, 1), at(1, 0, 0), at(0, 1, 0)],
        ] as const) {
          const here = at(i, j, k);
          const inside = v(here) < 0;
          if (inside === v(here + step) < 0) continue;
          const quad = [here, here - s, here - s - t, here - t].map((q) => spots[q]);
          if (quad.some((q) => !q)) continue;
          const [a, b, c, d] = quad as [Point, Point, Point, Point];
          if (under && [a, b, c, d].every((p) => under(...p) < -0.012)) continue;
          for (const p of inside ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) corner(p);
        }
}

/** One horse: about 1.2 tall and as long. `rig` is the joint each point turns with (0 front legs,
 * 1 hind legs, 2 neck, 3 tail) and how much. */
export function horseGeometry(fine: boolean) {
  const skin: Skin = { place: [], normal: [], part: [], index: [] };
  const c = fine ? 0.042 : 0.054;
  const d = c * 0.72;
  wrap(body, [-0.55, 0.02, -0.28], [0.75, 1.2, 0.28], c, PART.lacquer, skin);
  wrap(ears, [0.2, 0.98, -0.16], [0.42, 1.26, 0.16], d, PART.lacquer, skin, body);
  wrap(mane, [-0.08, 0.6, -0.12], [0.55, 1.24, 0.12], d, PART.gold, skin, body);
  wrap(tail, [-0.74, 0.18, -0.13], [-0.3, 0.78, 0.13], d, PART.gold, skin, body);
  wrap(hooves, [-0.36, -0.06, -0.24], [0.36, 0.16, 0.24], d, PART.gold, skin, body);
  wrap(
    cloth(0.017, 0.118, 0.47),
    [-0.26, 0.4, -0.28],
    [0.2, 0.84, 0.28],
    d * 0.8,
    PART.gold,
    skin,
    body,
  );
  wrap(
    cloth(0.026, 0.096, 0.495),
    [-0.24, 0.42, -0.28],
    [0.18, 0.84, 0.28],
    d,
    PART.cloth,
    skin,
    body,
  );
  wrap(seat, [-0.26, 0.64, -0.18], [0.2, 0.86, 0.18], d, PART.dark, skin, body);
  wrap(bridle, [0.25, 0.7, -0.16], [0.7, 1.16, 0.16], d * 0.8, PART.gold, skin, body);
  wrap(eyes, [0.38, 0.92, -0.14], [0.52, 1.08, 0.14], d * 0.55, PART.dark, skin, body);

  const rig: number[] = [];
  const soft = (a: number, b: number, x: number) => {
    const k = clamp01((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  for (let i = 0; i < skin.part.length; i++) {
    const [x, y] = [skin.place[i * 3] as number, skin.place[i * 3 + 1] as number];
    const part = skin.part[i];
    const limb = part === PART.cloth ? 0 : soft(0.5, 0.34, y);
    const neck = Math.max(soft(0.6, 0.82, y + (x - 0.1) * 0.35) * soft(-0.02, 0.12, x), 0);
    const joints = [
      x > 0 ? limb : 0,
      x < 0 && x > -0.42 ? limb : 0,
      part === PART.cloth || (part === PART.dark && y < 0.9) ? 0 : neck,
      part === PART.gold && x < -0.33 ? soft(-0.36, -0.44, x) : 0,
    ];
    const most = Math.max(...joints);
    rig.push(joints.indexOf(most), most);
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(skin.index);
  geometry.setAttribute('position', new Float32BufferAttribute(skin.place, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(skin.normal, 3));
  geometry.setAttribute('part', new Float32BufferAttribute(skin.part, 1));
  geometry.setAttribute('rig', new Float32BufferAttribute(rig, 2));
  return geometry;
}

/** Room for each horse's `limbs` (front legs, hind legs, nod, shake) and `look` (glow, gild, tail,
 * how far it has faded in). */
export function withPoses(geometry: BufferGeometry, most: number) {
  const add = (name: string) => {
    const a = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    geometry.setAttribute(name, a);
    return a;
  };
  return { limbs: add('limbs'), look: add('look') };
}

const vec = (p: Point) => `vec3(${p.map((v) => v.toFixed(3)).join(', ')})`;

const JOINTS = /* glsl */ `
  attribute vec2 rig;
  attribute vec4 limbs;
  attribute vec4 look;
  vec2 bend;
  vec2 shake;
  vec3 joint;
  /** Finds the joint this point turns about, and by how much. */
  void findJoint() {
    float side = sign(position.z) * 0.22;
    float a = 0.0;
    shake = vec2(1.0, 0.0);
    if (rig.x < 0.5) { joint = ${vec(FRONT)}; a = limbs.x * (1.0 + side); }
    else if (rig.x < 1.5) { joint = ${vec(HIND)}; a = limbs.y * (1.0 - side); }
    else if (rig.x < 2.5) {
      joint = ${vec(NECK)};
      a = limbs.z;
      shake = vec2(cos(limbs.w * rig.y), sin(limbs.w * rig.y));
    } else { joint = ${vec(TAIL)}; a = look.z; }
    bend = vec2(cos(a * rig.y), sin(a * rig.y));
  }
  vec3 turned(vec3 p) {
    p.xy = vec2(bend.x * p.x - bend.y * p.y, bend.y * p.x + bend.x * p.y);
    p.xz = vec2(shake.x * p.x + shake.y * p.z, shake.x * p.z - shake.y * p.x);
    return p;
  }
`;

/** The horses' material and the one that casts their shadows. Lit by `sun` (the way to it) and a
 * warm room painted in the shader, which costs a fraction of a physical material. */
export function horseMaterials(sun: Vector3) {
  const look = new ShaderMaterial({
    uniforms: { sun: { value: sun } },
    vertexShader: `
      attribute float part;
      varying vec3 vNormal;
      varying vec3 vEye;
      varying vec3 vPaint;
      varying vec4 vKind;
      ${JOINTS}
      void main() {
        findJoint();
        mat4 place = modelMatrix * instanceMatrix;
        vec4 world = place * vec4(turned(position - joint) + joint, 1.0);
        vNormal = normalize(mat3(place) * turned(normal));
        vEye = cameraPosition - world.xyz;
        vec3 gold = vec3(0.95, 0.55, 0.13);
        vec3 team = instanceColor;
        bool gilt = part > 0.5 && part < 1.5;
        bool cloth = part > 2.5;
        bool dark = part > 1.5 && !cloth;
        vPaint = gilt ? gold
          : cloth ? vec3(0.9, 0.78, 0.56)
          : dark ? vec3(0.045, 0.02, 0.015)
          : mix(team * mix(0.6, 1.1, smoothstep(0.05, 0.95, position.y)), gold, look.y);
        // How metallic, how glossy, and the light from within.
        vKind = vec4(gilt ? 1.0 : cloth || dark ? 0.0 : look.y, cloth ? 0.08 : 1.0, look.x, 0.0);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec3 sun;
      varying vec3 vNormal;
      varying vec3 vEye;
      varying vec3 vPaint;
      varying vec4 vKind;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 eye = normalize(vEye);
        vec3 r = reflect(-eye, n);
        float facing = max(0.0, dot(n, eye));
        float rim = (1.0 - facing) * (1.0 - facing);
        vec3 light = mix(vec3(0.3, 0.17, 0.12), vec3(0.62, 0.56, 0.5), n.y * 0.5 + 0.5)
          + vec3(1.0, 0.88, 0.7) * 0.95 * max(0.0, dot(n, sun));
        // The room seen in the lacquer: a window by the lamp, a warm wall and a dark floor.
        float lamp = max(0.0, dot(r, sun));
        float window = smoothstep(0.86, 0.97, lamp);
        float wall = smoothstep(-0.25, 0.7, r.y);
        vec3 room = mix(vec3(0.16, 0.07, 0.04), vec3(0.95, 0.72, 0.5), wall);
        vec3 lacquer = vPaint * light + vKind.y * (vec3(1.0, 0.93, 0.8) * window * 0.62 + room * (0.03 + 0.3 * rim * rim));
        vec3 metal = vPaint * (room * 1.15 + light * 0.3) + vec3(1.0, 0.85, 0.55) * window * 0.9;
        vec3 color = mix(lacquer, metal, vKind.x);
        color += vPaint * vKind.z * (0.3 + 1.6 * rim);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const shadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  shadow.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${JOINTS}`)
      .replace('void main() {', 'void main() {\n  findJoint();')
      .replace('#include <begin_vertex>', 'vec3 transformed = turned(position - joint) + joint;');
  };
  return { look, shadow };
}
