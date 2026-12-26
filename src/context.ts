import * as THREE from 'three'
import {surface} from './materials.ts'

type Point = [number, number];
type Batch = { positions: number[]; colors: number[]; indices: number[]; uv:number[] };

const makeBatch = (): Batch => ({ positions: [], colors: [], indices: [], uv:[] });

function seeded(seed: number) {
  let state = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    state = Math.imul(state ^ (state >>> 16), 0x21f0aaad);
    state = Math.imul(state ^ (state >>> 15), 0x735a2d97);
    state ^= state >>> 15;
    return (state >>> 0) / 4294967296;
  };
}

function area(ring: Point[]) {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) * 0.5;
}

function vertex(batch: Batch, point: [number, number, number], color: THREE.Color) {
  const index = batch.positions.length / 3;
  batch.positions.push(point[0], point[1], point[2]);
  batch.colors.push(color.r, color.g, color.b);
  return index;
}

function quad(batch: Batch, points: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]], color: THREE.Color) {
  const a = vertex(batch, points[0], color);
  const b = vertex(batch, points[1], color);
  const c = vertex(batch, points[2], color);
  const d = vertex(batch, points[3], color);
  batch.indices.push(a, b, d, b, c, d);
}

function addContextBuilding(batch: Batch, ring: Point[], height: number, ground: (x: number, z: number) => number, rand: () => number) {
  const bases = ring.map(([x, z]) => ground(x, z));
  if (bases.some(y => !Number.isFinite(y))) return;

  const h = Math.max(4, Math.min(38, height));
  const roofY = bases.reduce((sum, y) => sum + y, 0) / bases.length + h;
  const walls = [
    '#d8c6a9', '#cbb89c', '#dfc9ad', '#bda88e', '#e3d3bb', '#c7bfad',
    '#d2ba9f', '#c3ada0', '#d2b5a8', '#d9c7bc', '#b7b4ad', '#e5dfd1',
    '#c9a981', '#d7bd91', '#ba9873', '#d8c7af', '#ded4c3', '#b99b80',
  ].map(c => new THREE.Color(c));
  const concrete = ['#89877f', '#97948b', '#a6a195', '#b2ab9e', '#817f79', '#aaa99f', '#c0b9ab'].map(c => new THREE.Color(c));
  const terracotta = ['#a8583c', '#b96343', '#95513b', '#c1734d'].map(c => new THREE.Color(c));
  const wallColor = walls[Math.floor(rand() * walls.length)].clone().multiplyScalar(0.94 + rand() * 0.12);
  const roofPalette = rand() < 0.16 ? terracotta : concrete;
  const roofColor = roofPalette[Math.floor(rand() * roofPalette.length)].clone().multiplyScalar(0.94 + rand() * 0.12);

  const bottom=Math.min(...bases)-1.4
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
    if (length < 0.2) continue;
    quad(batch, [[a[0],bottom,a[1]],[b[0],bottom,b[1]], [b[0],roofY,b[1]],[a[0],roofY,a[1]]],wallColor)
    const u=length>2?Math.max(1,Math.round(length/3.5))/8:0
    const v=Math.max(1,Math.round((roofY-bottom)/3.35))/8
    batch.uv.push(0,0,u,0,u,v,0,v)
  }

  const roofPoints = ring.map(([x, z]) => new THREE.Vector2(x, z));
  const roofStart = batch.positions.length / 3;
  for (const [x, z] of ring) { vertex(batch, [x, roofY, z], roofColor); batch.uv.push(0,0) }
  for (const tri of THREE.ShapeUtils.triangulateShape(roofPoints, [])) {
    batch.indices.push(roofStart + tri[0], roofStart + tri[1], roofStart + tri[2]);
  }

}

function makeGeometry(batch: Batch) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(batch.positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(batch.colors, 3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uv,2))
  geometry.setIndex(batch.indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function addContext(scene: THREE.Scene, context: [Point[], number][], ground: (x: number, z: number) => number): void {
  const zones = new Map<string, Batch>();
  for (let i = 0; i < context.length; i++) {
    const [inputRing, height] = context[i];
    if (inputRing.length < 3 || !Number.isFinite(height) || height < 3) continue;
    const ring = inputRing.length > 3 && inputRing[0][0] === inputRing.at(-1)![0] && inputRing[0][1] === inputRing.at(-1)![1]
      ? inputRing.slice(0, -1)
      : inputRing;
    if (ring.length < 3 || area(ring) < 4) continue;
    const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
    const z = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
    if (Math.hypot(x, z) > 3200) continue;

    const key = `${Math.floor(x / 1800)},${Math.floor(z / 1800)}`;
    let batch = zones.get(key);
    if (!batch) zones.set(key, batch = makeBatch());
    addContextBuilding(batch, ring, height, ground, seeded(i + 1));
  }

  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map:surface('modern'), side: THREE.DoubleSide });
  for (const batch of zones.values()) {
    if (!batch.indices.length) continue;
    const mesh = new THREE.Mesh(makeGeometry(batch), material);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}
