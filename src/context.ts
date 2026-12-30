import * as THREE from 'three'
import {distantWindows,surface,weather} from './materials.ts'
import { center } from './areas.ts'

type Point = [number, number];
/** Outline, height and, for a block that stands for a house of the map, its colours. */
export type Block = [Point[], number, { wall: THREE.Color, roof: THREE.Color }?];
// `far` is what the blocks draw from afar: the same buffers, with outlines of fewer corners.
// `boxes` are the same blocks for even farther away, mostly with four corners: see `horizon`.
type Batch = { positions: number[]; colors: number[]; indices: number[]; uv:number[]; far: number[]; boxes: Box[] };
export type Box = { ring: Point[]; bottom: number; top: number; wall: THREE.Color; roof: THREE.Color };

const makeBatch = (): Batch => ({ positions: [], colors: [], indices: [], uv:[], far: [], boxes: [] });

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

const walls = [
  '#ebe6dc', '#e2dbcd', '#f0ece4', '#d9d3c7', '#efe6d2', '#d6d5d0',
  '#e6cfae', '#e3c39a', '#dfb9a0', '#eadcc6', '#cfcac0', '#f3efe8',
  '#d9c2a0', '#ead6a8', '#cf9f82', '#e4ddd0', '#dedbd4', '#c9b7a2',
].map(c => new THREE.Color(c));
const concrete = ['#b9b7b1', '#c9c7c1', '#d8d6d0', '#c4bcae', '#aaa9a5', '#dcdad6', '#cfc6b8'].map(c => new THREE.Color(c));
const terracotta = ['#b8755a', '#c08469', '#a96c55', '#c79378', '#b98a73'].map(c => new THREE.Color(c));

// The corners of `ring` that remain when those that move the outline by less than `tolerance` are dropped.
function simplify(ring: Point[], tolerance: number) {
  const kept = ring.map((_, i) => i);
  for (let i = 0; i < kept.length && kept.length > 3;) {
    const a = ring[kept[(i + kept.length - 1) % kept.length]], b = ring[kept[i]], c = ring[kept[(i + 1) % kept.length]];
    const length = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    if (Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / length < tolerance) kept.splice(i, 1);
    else i++;
  }
  return kept;
}

/** The rectangle along one of the sides that holds `ring` in the least area, shrunk to the same area; or `ring`, when it fills less than `fill` of it. */
function rectangle(ring: Point[], fill: number): Point[] {
  let best: { u: Point; box: number[]; size: number } | undefined;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 1) continue;
    const u: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const along = ring.map(p => p[0] * u[0] + p[1] * u[1]), across = ring.map(p => p[1] * u[0] - p[0] * u[1]);
    const box = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)], size = (box[1] - box[0]) * (box[3] - box[2]);
    if (!best || size < best.size) best = { u, box, size };
  }
  if (!best || area(ring) < fill * best.size) return ring;
  const { u, box: [l, r, n, f], size } = best, share = (1 - Math.sqrt(area(ring) / size)) / 2, dx = (r - l) * share, dz = (f - n) * share;
  return ([[l + dx, n + dz], [r - dx, n + dz], [r - dx, f - dz], [l + dx, f - dz]] as Point[]).map(([s, t]) => [s * u[0] - t * u[1], s * u[1] + t * u[0]]);
}

/** One mesh for blocks so far away that a pixel is metres wide: those that fill `fill` of a rectangle become it. */
export function horizon(boxes: Box[], fill: number) {
  const batch = makeBatch(), windowed = windows();
  for (const { ring: outline, bottom, top, wall, roof } of boxes) {
    const ring = rectangle(outline, fill), shade = wall.clone().multiply(windowed);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      quad(batch, [[a[0], bottom, a[1]], [b[0], bottom, b[1]], [b[0], top, b[1]], [a[0], top, a[1]]], shade);
    });
    const start = batch.positions.length / 3;
    for (const [x, z] of ring) vertex(batch, [x, top, z], roof);
    for (const tri of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), [])) batch.indices.push(...tri.map(i => start + i));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(batch.positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(batch.colors, 3));
  geometry.setIndex(batch.indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function addContextBuilding(batch: Batch, ring: Point[], height: number, ground: (x: number, z: number) => number, rand: () => number, tolerance: number, small: number, own?: Block[2]) {
  const bases = ring.map(([x, z]) => ground(x, z));
  if (bases.some(y => !Number.isFinite(y))) return;

  const h = Math.max(4, Math.min(38, height));
  const roofY = bases.reduce((sum, y) => sum + y, 0) / bases.length + h;
  const wallColor = own?.wall ?? walls[Math.floor(rand() * walls.length)].clone().multiplyScalar(0.94 + rand() * 0.12);
  const roofPalette = rand() < (height < 14 ? 0.62 : 0.3) ? terracotta : concrete;
  const roofColor = own?.roof ?? roofPalette[Math.floor(rand() * roofPalette.length)].clone().multiplyScalar(0.63 + rand() * 0.32);

  const bottom=Math.min(...bases)-1.4
  // The coarse ground may lie lower than the real one: the walls go on below it, with the same storeys and shade.
  const buried = 8, storeys = Math.max(1, Math.round((roofY - bottom) / 3.35)) / 8, share = buried / (roofY - bottom);
  const first = batch.indices.length, wallAt: number[] = []
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
    wallAt.push(length < 0.2 ? -1 : batch.positions.length / 3);
    if (length < 0.2) continue;
    quad(batch, [[a[0],bottom-buried,a[1]],[b[0],bottom-buried,b[1]], [b[0],roofY,b[1]],[a[0],roofY,a[1]]],wallColor)
    for (let j=batch.colors.length-12;j<batch.colors.length-6;j++) batch.colors[j]*=own?1:Math.max(.1,.52-.48*share)
    const u=length>2?Math.max(1,Math.round(length/3.5))/8:0
    batch.uv.push(0,-share*storeys,u,-share*storeys,u,storeys,0,storeys)
  }

  const roofPoints = ring.map(([x, z]) => new THREE.Vector2(x, z));
  const roofStart = batch.positions.length / 3;
  for (const [x, z] of ring) { vertex(batch, [x, roofY, z], roofColor); batch.uv.push(0,0) }
  for (const tri of THREE.ShapeUtils.triangulateShape(roofPoints, [])) {
    batch.indices.push(roofStart + tri[0], roofStart + tri[1], roofStart + tri[2]);
  }

  // The corner `i` of the outline stands on the first vertex of its side, or on the end of the one before.
  const corner = (i: number): [number, number] | undefined => {
    const before = (i + ring.length - 1) % ring.length
    return wallAt[i] >= 0 ? [wallAt[i], wallAt[i] + 3] : wallAt[before] >= 0 ? [wallAt[before] + 1, wallAt[before] + 2] : undefined;
  };
  // Below two pixels of the farthest version, the block is left out of it.
  if (area(ring) < small) return;
  const kept = simplify(ring, Math.min(tolerance, 0.1 * Math.sqrt(area(ring))));
  batch.boxes.push({ ring: kept.map(i => ring[i]), bottom: bottom - buried, top: roofY, wall: wallColor, roof: roofColor });
  const corners = kept.map(corner);
  if (kept.length === ring.length || corners.some(c => !c)) {
    for (let i = first; i < batch.indices.length; i++) batch.far.push(batch.indices[i]);
    return;
  }
  kept.forEach((_, k) => {
    const [a0, a1] = corners[k]!, [b0, b1] = corners[(k + 1) % kept.length]!;
    batch.far.push(a0, b0, a1, b0, b1, a1);
  });
  for (const tri of THREE.ShapeUtils.triangulateShape(kept.map(i => roofPoints[i]), [])) {
    batch.far.push(roofStart + kept[tri[0]], roofStart + kept[tri[1]], roofStart + kept[tri[2]]);
  }
}

let average: THREE.Color | undefined;
/** What the windows of the facade texture average to, for walls seen from where they are smaller than a pixel. */
function windows() {
  if (average) return average;
  average = new THREE.Color(.82, .82, .82);
  const canvas = surface('modern')?.image as { width: number, height: number, getContext(kind: '2d'): { getImageData(x: number, y: number, w: number, h: number): { data: ArrayLike<number> } } | null } | undefined;
  const {data} = canvas?.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height) ?? {};
  if (!data) return average;
  const sum = [0, 0, 0], linear = (v: number) => new THREE.Color().setRGB(v / 255, 0, 0, THREE.SRGBColorSpace).r;
  const table = Float64Array.from({ length: 256 }, (_, v) => linear(v));
  for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += table[data[i + k]];
  return average.setRGB(...(sum.map(v => v / (data.length / 4)) as [number, number, number]));
}

/** Plain version of `batch.far` over the corners that it lists: no texture coordinates, and the colour of the windows in the walls. */
function plain(batch: Batch) {
  const to = new Map<number, number>(), source: number[] = [], windowed = windows();
  const indices = batch.far.map(i => {
    if (!to.has(i)) to.set(i, source.push(i) - 1);
    return to.get(i)!;
  });
  const geometry = new THREE.BufferGeometry();
  const colors = source.flatMap(i => batch.uv[2 * i] === 0 && batch.uv[2 * i + 1] === 0 ? batch.colors.slice(3 * i, 3 * i + 3) : [0, 1, 2].map(k => batch.colors[3 * i + k] * windowed.toArray()[k]));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(source.flatMap(i => batch.positions.slice(3 * i, 3 * i + 3)), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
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

/**
 * Blocks over outlines that stand for a whole district or for the houses beyond the map. From `far` metres the outlines have fewer corners
 * (the camera's pixel is as wide as the tolerance there): each block is drawn by exactly one of the two versions. With `coarseOnly` there is
 * only the version of fewer corners, in `levels`: it stands in for houses that have a full model closer than that.
 */
export function addContext(scene: THREE.Object3D, context: Block[], ground: (x: number, z: number) => number, district=center, levels?: object, mobile=true, coarseOnly=false): void {
  // On its own, the version of fewer corners starts at `levels.beyond`: the corners it drops and the blocks it leaves out are those under the pixel there.
  const pixel = coarseOnly ? ((levels as { beyond?: number }).beyond ?? 0) / (mobile ? 500 : 1000) : 0;
  const far = mobile ? 1200 : 4500, tolerance = pixel ? 1.25 * pixel : 3, small = pixel ? (4 * pixel) ** 2 : mobile ? 100 : 200;
  const zones = new Map<string, Batch>();
  for (let i = 0; i < context.length; i++) {
    const [inputRing, height, colours] = context[i];
    if (inputRing.length < 3 || !Number.isFinite(height) || height < 3) continue;
    const ring = inputRing.length > 3 && inputRing[0][0] === inputRing.at(-1)![0] && inputRing[0][1] === inputRing.at(-1)![1]
      ? inputRing.slice(0, -1)
      : inputRing;
    if (ring.length < 3 || area(ring) < 4) continue;
    const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
    const z = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
    if (Math.hypot(x-district.x, z-district.z) > 3200) continue;

    // Blocks that stand for a whole district from afar are one mesh.
    const key = levels ? '' : `${Math.floor(x / 2000)},${Math.floor(z / 2000)}`;
    let batch = zones.get(key);
    if (!batch) zones.set(key, batch = makeBatch());
    addContextBuilding(batch, ring, height, ground, seeded(i + 1), tolerance, small, colours);
  }

  const material = distantWindows(weather(new THREE.MeshLambertMaterial({ vertexColors: true, map:surface('modern'), side: THREE.DoubleSide }),'plaster'))
  // Beyond `far` the windows are lost in the pixels: the walls take their average colour. They share the vertices of the corners, which must not look round.
  const bare = distantWindows(weather(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }),'plaster'))
  for (const batch of zones.values()) {
    if (!batch.indices.length) continue;
    if (coarseOnly) {
      if (batch.far.length) scene.add(Object.assign(new THREE.Mesh(mobile ? horizon(batch.boxes, .85) : plain(batch), bare), { userData: { ...levels, boxes: batch.boxes }, receiveShadow: true }));
      continue;
    }
    // Windows are a pixel wide from 700 m: a district that gives way to its blocks beyond that needs only the plain ones.
    const start = (levels as { beyond?: number } | undefined)?.beyond ?? 0
    if (mobile && start >= 700) {
      scene.add(Object.assign(new THREE.Mesh(horizon(batch.boxes, .85), bare), { userData: { ...levels, boxes: batch.boxes }, receiveShadow: true }));
      continue;
    }
    const geometry = makeGeometry(batch), mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
    const thinner = batch.far.length < batch.indices.length * .95;
    if (!thinner) {
      Object.assign(mesh.userData, levels);
      continue;
    }
    const zone = (levels as { zone?: THREE.Box3 } | undefined)?.zone ?? (geometry.computeBoundingBox(), geometry.boundingBox!);
    const beyond = (levels as { beyond?: number } | undefined)?.beyond ?? 0;
    Object.assign(mesh.userData, levels, { zone, range: Math.max(far, beyond + 1) });
    const lower = new THREE.Mesh(mobile ? horizon(batch.boxes, .85) : plain(batch), bare);
    lower.castShadow = false;
    lower.receiveShadow = true;
    Object.assign(lower.userData, { zone, beyond: Math.max(far, beyond + 1), boxes: batch.boxes });
    scene.add(lower);
  }
}
