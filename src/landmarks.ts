import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type MaterialKey = 'limestone' | 'lightStone' | 'roof' | 'shadow' | 'detail' | 'earth' | 'castleStone';
type Part = { geometry: THREE.BufferGeometry; material: MaterialKey };

const palette: Record<MaterialKey, THREE.MeshStandardMaterial> = {
  limestone: new THREE.MeshStandardMaterial({ color: 0xcbb99b, roughness: 0.94 }),
  lightStone: new THREE.MeshStandardMaterial({ color: 0xe0d2b7, roughness: 0.92 }),
  roof: new THREE.MeshStandardMaterial({ color: 0x9b5638, roughness: 0.95 }),
  shadow: new THREE.MeshStandardMaterial({ color: 0x493c34, roughness: 1 }),
  detail: new THREE.MeshStandardMaterial({ color: 0xb69b77, roughness: 0.88 }),
  earth: new THREE.MeshStandardMaterial({ color: 0x94836c, roughness: 1 }),
  castleStone: new THREE.MeshStandardMaterial({ color: 0x887c6b, roughness: 0.97 }),
};

function addBox(parts: Part[], material: MaterialKey, x: number, y: number, z: number, w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y + h / 2, z);
  parts.push({ geometry: g, material });
}

function addPrism(parts: Part[], material: MaterialKey, outline: [number, number][], y: number, h: number) {
  const s = new THREE.Shape();
  s.moveTo(outline[0][0], outline[0][1]);
  for (const [x, z] of outline.slice(1)) s.lineTo(x, z);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  g.scale(1, 1, -1);
  g.rotateX(Math.PI / 2);
  g.translate(0, y, 0);
  parts.push({ geometry: g, material });
}

function addWall(parts: Part[], material: MaterialKey, x: number, z: number, w: number, h: number, d: number, yaw = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateY(yaw);
  g.translate(x, h / 2, z);
  parts.push({ geometry: g, material });
}

function addCylinder(parts: Part[], material: MaterialKey, x: number, y: number, z: number, radius: number, height: number, sides = 12) {
  const g = new THREE.CylinderGeometry(radius, radius, height, sides);
  g.translate(x, y + height / 2, z);
  parts.push({ geometry: g, material });
}

function addGableRoof(parts: Part[], centerX: number, eaveY: number, ridgeY: number, halfWidth: number, halfLength: number) {
  const left = centerX - halfWidth, right = centerX + halfWidth;
  addTriangle(parts, 'roof', [left, eaveY, -halfLength], [left, eaveY, halfLength], [centerX, ridgeY, halfLength]);
  addTriangle(parts, 'roof', [left, eaveY, -halfLength], [centerX, ridgeY, halfLength], [centerX, ridgeY, -halfLength]);
  addTriangle(parts, 'roof', [centerX, ridgeY, -halfLength], [centerX, ridgeY, halfLength], [right, eaveY, halfLength]);
  addTriangle(parts, 'roof', [centerX, ridgeY, -halfLength], [right, eaveY, halfLength], [right, eaveY, -halfLength]);
  for (const end of [-1, 1]) {
    const z = end * halfLength;
    if (end < 0) addTriangle(parts, 'limestone', [left, eaveY, z], [centerX, ridgeY, z], [right, eaveY, z]);
    else addTriangle(parts, 'limestone', [left, eaveY, z], [right, eaveY, z], [centerX, ridgeY, z]);
  }
}

function addTriangle(parts: Part[], material: MaterialKey, a: [number, number, number], b: [number, number, number], c: [number, number, number]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
  g.computeVertexNormals();
  parts.push({ geometry: g, material });
}

function addTerrainFooting(
  parts: Part[], material: MaterialKey, ground: (x: number, z: number) => number,
  anchorX: number, anchorZ: number, baseY: number, yaw: number,
  topCorners: [number, number][], bottomCorners: [number, number][], topY: number, clearance = 0.8,
) {
  const toWorld = ([lx, lz]: [number, number]): [number, number] => [
    anchorX + Math.cos(yaw) * lx + Math.sin(yaw) * lz,
    anchorZ - Math.sin(yaw) * lx + Math.cos(yaw) * lz,
  ];
  const tops = topCorners.map(([x, z]) => [x, topY, z] as [number, number, number]);
  const bottoms = bottomCorners.map(local => {
    const [wx, wz] = toWorld(local);
    return [local[0], Math.min(topY - 0.4, ground(wx, wz) - baseY - clearance), local[1]] as [number, number, number];
  });
  const center = new THREE.Vector3();
  for (const [x, z] of topCorners) center.add(new THREE.Vector3(x, 0, z));
  center.divideScalar(topCorners.length);
  for (let i = 0; i < topCorners.length; i++) {
    const j = (i + 1) % topCorners.length;
    const a = bottoms[i], b = bottoms[j], c = tops[j], d = tops[i];
    const normal = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a))
      .cross(new THREE.Vector3(...c).sub(new THREE.Vector3(...a)));
    const outward = new THREE.Vector3((a[0] + b[0]) / 2 - center.x, 0, (a[2] + b[2]) / 2 - center.z);
    if (normal.dot(outward) < 0) {
      addTriangle(parts, material, a, c, b);
      addTriangle(parts, material, a, d, c);
    } else {
      addTriangle(parts, material, a, b, c);
      addTriangle(parts, material, a, c, d);
    }
  }
}

function archShape(x: number, y: number, width: number, height: number, z: number) {
  const shape = new THREE.Shape();
  shape.moveTo(x - width / 2, y);
  shape.lineTo(x - width / 2, y + height * 0.66);
  shape.quadraticCurveTo(x - width / 2, y + height * 0.86, x, y + height);
  shape.quadraticCurveTo(x + width / 2, y + height * 0.86, x + width / 2, y + height * 0.66);
  shape.lineTo(x + width / 2, y);
  shape.closePath();
  const g = new THREE.ShapeGeometry(shape, 8);
  g.scale(1, 1, -1);
  g.translate(0, 0, z);
  return g;
}

function addPointedPortal(parts: Part[], x: number, y: number, z: number, width: number, height: number, material: MaterialKey) {
  parts.push({ geometry: archShape(x, y, width, height, z - 0.08), material: 'shadow' });
  for (const side of [-1, 1]) addBox(parts, 'lightStone', x + side * (width / 2 + 0.27), y, z - 0.17, 0.42, height * 0.68, 0.30);
  const archThickness = 0.28;
  for (const side of [-1, 1]) {
    const dx = -side * width * 0.5;
    const dy = height * 0.34;
    const length = Math.hypot(dx, dy);
    const beam = new THREE.BoxGeometry(length, archThickness, 0.30);
    beam.rotateZ(Math.atan2(dy, dx));
    beam.translate(x + side * width * 0.25, y + height * 0.83, z - 0.18);
    parts.push({ geometry: beam, material: 'lightStone' });
  }
  const leaf = archShape(x, y + 0.18, width * 0.74, height * 0.82, z - 0.16);
  parts.push({ geometry: leaf, material });
  for (let i = 1; i < 4; i++) addBox(parts, 'shadow', x, y + height * 0.19 * i, z - 0.20, width * 0.70, 0.08, 0.08);
  addBox(parts, 'detail', x, y + 0.22, z - 0.20, width * 0.7, 0.14, 0.12);
}

function addRose(parts: Part[], x: number, y: number, z: number, radius: number, material: MaterialKey) {
  const backing = new THREE.CircleGeometry(radius * 0.88, 16);
  backing.scale(1, 1, -1);
  backing.translate(x, y, z - 0.10);
  parts.push({ geometry: backing, material: 'shadow' });
  for (const r of [radius, radius * 0.52]) {
    const ring = new THREE.TorusGeometry(r, Math.max(0.14, radius * 0.075), 5, 20);
    ring.scale(1, 1, -1);
    ring.translate(x, y, z - 0.16);
    parts.push({ geometry: ring, material });
  }
  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.BoxGeometry(radius * 0.82, Math.max(0.12, radius * 0.07), 0.10);
    spoke.rotateZ(i * Math.PI / 4);
    spoke.translate(x, y, z - 0.16);
    parts.push({ geometry: spoke, material });
  }
}

function footprint(x: number, z: number, halfWidth: number, halfLength: number, yaw: number): [number, number][] {
  return ([[-halfWidth, -halfLength], [halfWidth, -halfLength], [halfWidth, halfLength], [-halfWidth, halfLength]] as [number, number][]).map(([lx, lz]): [number, number] => [
    x + Math.cos(yaw) * lx + Math.sin(yaw) * lz,
    z - Math.sin(yaw) * lx + Math.cos(yaw) * lz,
  ]);
}

function mergeCompatible(geometry: THREE.BufferGeometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (!g.getAttribute('uv')) {
    const position = g.getAttribute('position');
    const uv = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      uv[2 * i] = position.getX(i);
      uv[2 * i + 1] = position.getY(i);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  return g;
}

function flush(scene: THREE.Scene, parts: Part[], x: number, baseY: number, z: number, yaw = 0) {
  const group = new THREE.Group();
  group.position.set(x, baseY, z);
  group.rotation.y = yaw;
  const buckets = new Map<MaterialKey, THREE.BufferGeometry[]>();
  for (const part of parts) {
    const list = buckets.get(part.material) ?? [];
    list.push(part.geometry);
    buckets.set(part.material, list);
  }
  for (const [key, geometries] of buckets) {
    const compatible = geometries.map(mergeCompatible);
    const merged = mergeGeometries(compatible, false);
    if (merged) group.add(new THREE.Mesh(merged, palette[key]));
    compatible.forEach((geometry, index) => {
      if (geometry !== geometries[index]) geometry.dispose();
    });
    for (const geometry of geometries) geometry.dispose();
  }
  group.traverse(object => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  scene.add(group);
}

function addDuomo(scene: THREE.Scene, ground: (x: number, z: number) => number) {
  const x = 141.1, z = 77.8, yaw = 53.3 * Math.PI / 180;
  const base = ground(x, z);
  const parts: Part[] = [];
  addTerrainFooting(parts, 'detail', ground, x, z, base, yaw,
    [[-10.5, -30.5], [10.5, -30.5], [10.5, 30.5], [-10.5, 30.5]],
    [[-12, -33], [12, -33], [12, 33], [-12, 33]], 0.1);
  addBox(parts, 'limestone', 0, 0, 0, 21, 12.2, 61);
  addBox(parts, 'lightStone', 0, 12.2, 0, 9.2, 7.6, 55);
  addBox(parts, 'limestone', 0, 10.8, 19.5, 25, 4.5, 13);
  addBox(parts, 'lightStone', 0, 15.3, 19.5, 13, 4.5, 9);
  addBox(parts, 'limestone', 0, 11.6, 27.5, 8, 8, 10);
  addCylinder(parts, 'roof', 0, 19.6, 19.5, 4.6, 1.5, 8);
  addGableRoof(parts, 0, 19.8, 23.2, 5.3, 29);
  addGableRoof(parts, -7.3, 12.2, 14.1, 3.8, 29);
  addGableRoof(parts, 7.3, 12.2, 14.1, 3.8, 29);
  for (let i = 0; i < 9; i++) {
    const zz = -22 + i * 5.4;
    addBox(parts, 'detail', -10.35, 1.5, zz, 0.55, 9.5, 0.55);
    addBox(parts, 'detail', 10.35, 1.5, zz, 0.55, 9.5, 0.55);
    addBox(parts, 'shadow', -10.62, 3.2, zz, 0.08, 2.4, 0.8);
    addBox(parts, 'shadow', 10.62, 3.2, zz, 0.08, 2.4, 0.8);
  }
  for (const [px, pw, ph] of [[-6.8, 3.0, 5.0], [0, 4.8, 6.7], [6.8, 3.0, 5.0]] as const) {
    addPointedPortal(parts, px, 0.15, -30.65, pw, ph, 'detail');
  }
  addRose(parts, 0, 15.5, -30.9, 2.4, 'detail');
  addRose(parts, -6.9, 10.8, -30.8, 1.05, 'detail');
  addRose(parts, 6.9, 10.8, -30.8, 1.05, 'detail');
  for (let i = 0; i < 8; i++) {
    const zz = -22 + i * 5.5;
    addBox(parts, 'shadow', -4.4, 14.2, zz, 0.12, 1.3, 0.8);
    addBox(parts, 'shadow', 4.4, 14.2, zz, 0.12, 1.3, 0.8);
  }
  for (let i = 0; i < 7; i++) addBox(parts, 'lightStone', 0, -0.5 + i * 0.5, -34.5 - i * 0.9, 17 + i * 2.2, 0.5, 1.1);
  flush(scene, parts, x, base, z, yaw);
  const ring = footprint(x, z, 18, 42, yaw);
  return { ring, top: base + 23.2 };
}

function addCastle(scene: THREE.Scene, ground: (x: number, z: number) => number) {
  const x = -77.1, z = 349.3, yaw = 25 * Math.PI / 180;
  const base = ground(x, z);
  const parts: Part[] = [];
  addTerrainFooting(parts, 'earth', ground, x, z, base, yaw,
    [[-31, -43], [31, -43], [31, 43], [-31, 43]],
    [[-34, -46], [34, -46], [34, 46], [-34, 46]], 7.5, 1.0);
  addPrism(parts, 'earth', [[-31, -43], [31, -43], [31, 43], [-31, 43]], 7.5, 0.3);
  addPrism(parts, 'castleStone', [[-31, -23], [31, -23], [31, 23], [-31, 23]], 7.5, 2.5);
  // C-shaped keep with the original east-side entrance retained.
  addWall(parts, 'castleStone', -26, -17.5, 8, 14, 3);
  addWall(parts, 'castleStone', 0, -20.5, 44, 14, 3);
  addWall(parts, 'castleStone', 23, -13, 3, 14, 16);
  addWall(parts, 'castleStone', 23, 13, 3, 14, 16);
  addBox(parts, 'castleStone', 23, 9, 0, 3, 5, 10);
  addWall(parts, 'castleStone', -25, 2, 3, 13, 36);
  addWall(parts, 'castleStone', -10, 20.5, 33, 12, 3);
  addWall(parts, 'castleStone', 12, 7, 3, 12, 24);
  addWall(parts, 'castleStone', -4, 8, 22, 12, 3);
  addBox(parts, 'detail', 0, 14, -20.5, 44, 0.55, 3.4);
  addBox(parts, 'detail', -25, 13, 2, 3.4, 0.55, 36);
  addBox(parts, 'detail', 23, 12, -3, 3.4, 0.55, 36);
  for (let i = 0; i < 7; i++) addBox(parts, 'castleStone', -19 + i * 6.3, 14.55, -20.5, 1.7, 1.55, 2.2);
  for (const zc of [-14, -5, 4, 13]) {
    addBox(parts, 'castleStone', -25, 13.55, zc, 2.0, 1.3, 1.8);
    addBox(parts, 'castleStone', 23, 12.55, zc, 2.0, 1.3, 1.8);
  }
  addBox(parts, 'shadow', 24.7, 0, 0, 0.12, 8.5, 8.6);
  for (const side of [-1, 1]) addBox(parts, 'detail', 24.95, 0.2, side * 4.6, 0.22, 8.8, 0.3);
  for (const side of [-1, 1]) {
    const beam = new THREE.BoxGeometry(0.35, Math.hypot(5, 3), 0.38);
    beam.rotateX(side < 0 ? Math.atan2(5, 3) : -Math.atan2(5, 3));
    beam.translate(24.95, 8.5, side * 2.5);
    parts.push({ geometry: beam, material: 'detail' });
  }
  for (const [tx, tz] of [[-28, -20], [28, -20]] as const) {
    addBox(parts, 'castleStone', tx, 10, tz, 9, 12, 9);
    addBox(parts, 'detail', tx, 22, tz, 10, 0.8, 10);
    addBox(parts, 'castleStone', tx, 22.8, tz, 9, 2.6, 9);
    addBox(parts, 'detail', tx, 25.4, tz, 10, 0.65, 10);
    for (let j = 0; j < 4; j++) addBox(parts, 'castleStone', tx - 3.4 + j * 2.25, 26.05, tz, 1.2, 1.5, 1.4);
    for (let j = 0; j < 3; j++) addBox(parts, 'shadow', tx, 13 + j * 3.4, tz - 4.56, 1.0, 1.2, 0.06);
  }
  addBox(parts, 'castleStone', -28, 10, 20, 9, 3.2, 9);
  addBox(parts, 'detail', -28, 13.2, 20, 10, 0.6, 10);
  addBox(parts, 'castleStone', -31.4, 13.8, 20, 1.2, 1.6, 1.4);
  addBox(parts, 'castleStone', -24.6, 13.8, 20, 1.2, 1.2, 1.4);
  addCylinder(parts, 'castleStone', 27.5, 10, 20.5, 5.4, 16, 8);
  addCylinder(parts, 'detail', 27.5, 26, 20.5, 5.7, 0.8, 8);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    addBox(parts, 'castleStone', 27.5 + Math.cos(a) * 5.7, 26.8, 20.5 + Math.sin(a) * 5.7, 1.4, 1.7, 1.4);
  }
  for (let i = 0; i < 5; i++) {
    const xx = -18 + i * 8;
    addBox(parts, 'detail', xx, 11.8, -22.5, 1.0, 2.0, 0.08);
    addBox(parts, 'shadow', xx, 12.1, -22.56, 0.45, 1.35, 0.05);
  }
  flush(scene, parts, x, base, z, yaw);
  const ring = footprint(x, z, 36, 48, yaw);
  return { ring, top: base + 29 };
}

export function addLandmarks(scene: THREE.Scene, ground: (x: number, z: number) => number): { ring: [number, number][]; top: number }[] {
  return [addDuomo(scene, ground), addCastle(scene, ground)];
}
