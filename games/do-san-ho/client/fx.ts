/** Bubbles, and the schools of small fish that come to see what opened. */
import * as THREE from 'three';
import { minnowModel } from './models.js';
import { bubbleTexture, wet } from './water.js';

const MOST = 260;

interface Bubble {
  x: number;
  y: number;
  z: number;
  size: number;
  speed: number;
  phase: number;
  age: number;
  life: number;
}

const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const spin = new THREE.Quaternion();
const size = new THREE.Vector3();

export class Bubbles {
  readonly mesh: THREE.InstancedMesh;
  private list: Bubble[] = [];

  constructor() {
    const skin = new THREE.MeshBasicMaterial({
      map: bubbleTexture(),
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), skin, MOST);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }

  get busy() {
    return this.list.length > 0;
  }

  clear() {
    this.list = [];
    this.mesh.count = 0;
  }

  puff(x: number, z: number, count: number, y = 0.3) {
    for (let i = 0; i < count && this.list.length < MOST; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.6;
      this.list.push({
        x: x + Math.cos(a) * r,
        y: y + Math.random() * 0.3,
        z: z + Math.sin(a) * r,
        size: 0.07 + Math.random() ** 2 * 0.2,
        speed: 1.4 + Math.random() * 1.8,
        phase: Math.random() * 6,
        age: -Math.random() * 0.15,
        life: 0.7 + Math.random() * 0.8,
      });
    }
  }

  move(dt: number, face: THREE.Quaternion) {
    let n = 0;
    this.list = this.list.filter((b) => {
      b.age += dt;
      if (b.age >= b.life) return false;
      if (b.age < 0) return true;
      b.y += b.speed * dt * (0.4 + b.age);
      const k = Math.min(1, b.age * 9) * Math.min(1, (b.life - b.age) * 6);
      place.set(b.x + Math.sin(b.age * 7 + b.phase) * 0.07, b.y, b.z);
      this.mesh.setMatrixAt(n++, matrix.compose(place, face, size.setScalar(b.size * k)));
      return true;
    });
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

interface School {
  age: number;
  life: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  bend: number;
  fish: { dx: number; dy: number; dz: number; size: number; phase: number; tint: THREE.Color }[];
}

const SHOAL = 90;

export class Schools {
  readonly mesh: THREE.InstancedMesh;
  private list: School[] = [];

  constructor() {
    this.mesh = new THREE.InstancedMesh(minnowModel(), wet({ vertexColors: true }), SHOAL);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SHOAL * 3), 3);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  get busy() {
    return this.list.length > 0;
  }

  clear() {
    this.list = [];
    this.mesh.count = 0;
  }

  /** Sends a school through `(x, z)`, from one side of `reach` to the other. */
  send(x: number, z: number, reach: number, count: number, colours: readonly string[]) {
    const left = Math.random() < 0.5 ? -1 : 1;
    const slope = (Math.random() - 0.5) * 0.7;
    this.list.push({
      age: 0,
      life: 3.4,
      from: new THREE.Vector3(x - left * reach, 1.7, z - slope * reach),
      to: new THREE.Vector3(x + left * reach, 1.7, z + slope * reach),
      bend: (Math.random() - 0.5) * 3,
      fish: Array.from({ length: count }, (_, i) => ({
        dx: (Math.random() - 0.5) * 3.6,
        dy: Math.random() * 0.9,
        dz: (Math.random() - 0.5) * 2.2,
        size: 0.55 + Math.random() * 0.5,
        phase: Math.random() * 6,
        tint: new THREE.Color(colours[i % 2] ?? '#ffffff'),
      })),
    });
  }

  move(dt: number) {
    let n = 0;
    this.list = this.list.filter((s) => {
      s.age += dt;
      if (s.age > s.life) return false;
      const ahead = s.to.clone().sub(s.from);
      for (const f of s.fish) {
        if (n >= SHOAL) break;
        const k = s.age / s.life + Math.sin(s.age * 2.2 + f.phase) * 0.012;
        const arc = Math.sin(k * Math.PI);
        const turn = Math.cos(k * Math.PI) * s.bend * Math.PI;
        place.copy(s.from).addScaledVector(ahead, k);
        place.x += f.dx;
        place.y += f.dy + arc * 0.4;
        place.z += f.dz + arc * s.bend;
        const heading = Math.atan2(-(ahead.z + turn), ahead.x);
        spin.setFromAxisAngle(up, heading + Math.sin(s.age * 17 + f.phase) * 0.22);
        this.mesh.setMatrixAt(n, matrix.compose(place, spin, size.setScalar(f.size)));
        this.mesh.setColorAt(n, f.tint);
        n++;
      }
      return true;
    });
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
const up = new THREE.Vector3(0, 1, 0);
