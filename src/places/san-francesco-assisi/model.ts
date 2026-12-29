import * as THREE from 'three'
import { random, type Ground, type Obstacle } from '../../geo.ts'
import { roofPlanes, roofTriangles, planeHeight, type RoofKind } from '../../roofs.ts'
import { Kit, frame, offset, paint, type Frame, type P2, type P3 } from '../kit.ts'

// Church frame: origin at the middle of the facade, u into the nave (towards the north-west), v to the north-east.
const f = frame(-37.9, -15.5, 310.2)

// Parts of the replaced footprints (73eb9917fa60403b-0, -2 and -3), world coordinates (EUBUCCO).
const CHURCH: P2[] = [[-40.84, -12.05], [-43.77, -8.58], [-70.63, -31.26], [-53.21, -52.39], [-54.74, -53.71], [-52.08, -57.71], [-41.9, -49.88], [-51.09, -38.02], [-32, -22.5]]
const TOWER: P2[] = [[-53.21, -52.39], [-57.39, -47.58], [-62.95, -52.02], [-59.17, -56.94]]
const SIDE: P2[] = [[-30.64, -38.37], [-33.34, -34.35], [-27.6, -29.95], [-32.5, -22.9], [-51.09, -38.02], [-45.94, -44.66]]
const NORTH: P2[] = [[-88.26, -62.08], [-75.12, -82.4], [-52.3, -68.58], [-36.59, -57.83], [-37.6, -56.54], [-25.22, -44.64], [-24.51, -40.78], [-27.45, -37.54], [-29.75, -39.7], [-30.64, -38.37], [-45.94, -44.66], [-41.9, -49.88], [-52.08, -57.71], [-54.74, -53.71], [-68.75, -63.11], [-73.48, -55.99]]
const SOUTH: P2[] = [[-72.52, -49.28], [-65.91, -44.4], [-63.53, -47.57], [-58.22, -46.55], [-70.63, -31.26], [-110.08, -56.45]]
const LINK: P2[] = [[-63.53, -47.57], [-61.23, -50.64], [-57.39, -47.58], [-58.22, -46.55]]
const WEST: P2[] = [[-119.19, -74.8], [-93.85, -59.44], [-92.47, -61.26], [-89.78, -59.74], [-88.26, -62.08], [-73.48, -55.99], [-76.16, -51.97], [-72.52, -49.28], [-110.08, -56.45], [-135.3, -72.55], [-133.17, -80.55]]
const FAR: P2[] = [[-118.62, -88.35], [-120.92, -80.63], [-122.35, -81.3], [-124.18, -77.83], [-119.19, -74.8], [-133.17, -80.55], [-130.58, -90.29]]

type Wall = { a: P2, b: P2, out: P2, len: number }
type Volume = { ring: P2[], top: number }

const inside = ([x, z]: P2, r: P2[]) => r.reduce((s, a, i) => {
  const b = r[(i + 1) % r.length]
  return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !s : s
}, false)

function wall(fr: Frame, a: P2, b: P2, out: P2): Wall {
  const p = fr.p2(...a), q = fr.p2(...b), o = fr.p2(...out), z = fr.p2(0, 0)
  return { a: p, b: q, out: [o[0] - z[0], o[1] - z[1]], len: Math.hypot(q[0] - p[0], q[1] - p[1]) }
}
const lerp = (w: Wall, t: number): P2 => [w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t]

function win(k: Kit, w: Wall, s: number, y: number, width: number, height: number, arched = false, border = 'trim') {
  const put = (m: string, half: number, y0: number, y1: number, lift: number) =>
    k.panel(m, lerp(w, (s - half) / w.len), lerp(w, (s + half) / w.len), y0, y1, w.out, lift, arched ? half : 0)
  put(border, width / 2 + 0.2, y - 0.2, y + height + 0.2, 0.06)
  put('dark', width / 2, y, y + height, 0.14)
}

function facade(k: Kit, y0: number) {
  const shape = new THREE.Shape()
  const outline: [number, number][] = [[-9.2, y0 - 1.5], [9.3, y0 - 1.5], [9.3, y0 + 8.3], [5.8, y0 + 9.3], [5.8, y0 + 16.4], [0, y0 + 19.4], [-5.8, y0 + 16.4], [-5.8, y0 + 9.3], [-9.2, y0 + 8.3]]
  shape.moveTo(...outline[0])
  for (const p of outline.slice(1)) shape.lineTo(...p)
  shape.closePath()
  const hole = (points: [number, number][]) => {
    const path = new THREE.Path()
    const winding = [...points].reverse()
    path.moveTo(...winding[0])
    for (const p of winding.slice(1)) path.lineTo(...p)
    path.closePath()
    shape.holes.push(path)
  }
  const arch = (center: number, base: number, half: number, spring: number) => {
    const path = new THREE.Path()
    path.moveTo(center - half, base)
    path.lineTo(center - half, spring)
    path.absarc(center, spring, half, Math.PI, 0, true)
    path.lineTo(center + half, base)
    path.closePath()
    shape.holes.push(path)
  }
  const center = 0
  arch(center, y0, 2.2, y0 + 3.4)
  hole([[center - 1.1, y0 + 9.55], [center + 1.1, y0 + 9.55], [center + 1.1, y0 + 13.05], [center - 1.1, y0 + 13.05]])
  for (const v of [-4.25, 4.25]) arch(v, y0 + 9.25, 0.9, y0 + 11.9)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.72, bevelEnabled: false, curveSegments: 10 })
  k.add('facade', geometry, f.matrix(0.6, 0, 0))

  const panel = (m: string, v0: number, v1: number, bottom: number, top: number, u: number, depth = 0.12) => {
    const box = new THREE.BoxGeometry(v1 - v0, top - bottom, depth)
    k.add(m, box, f.matrix(u, (bottom + top) / 2, (v0 + v1) / 2))
  }
  // Sandstone window surround and recessed glazing.
  panel('ochre', center - 1.32, center - 1.1, y0 + 9.25, y0 + 13.35, -0.28, 0.22)
  panel('ochre', center + 1.1, center + 1.32, y0 + 9.25, y0 + 13.35, -0.28, 0.22)
  panel('ochre', center - 1.1, center + 1.1, y0 + 9.25, y0 + 9.62, -0.28, 0.22)
  panel('ochre', center - 1.1, center + 1.1, y0 + 12.98, y0 + 13.35, -0.28, 0.22)
  panel('dark', center - 1.1, center + 1.1, y0 + 9.62, y0 + 12.98, 0.48, 0.05)
  for (let i = 1; i < 3; i++) panel('mullion', center - 1.1 + i * .733 - .024, center - 1.1 + i * .733 + .024, y0 + 9.62, y0 + 12.98, 0.31, 0.09)
  for (let i = 1; i < 5; i++) panel('mullion', center - 1.1, center + 1.1, y0 + 9.62 + i * 0.672 - .024, y0 + 9.62 + i * 0.672 + .024, 0.31, 0.09)
  panel('ochre', center - 1.38, center + 1.38, y0 + 9.18, y0 + 9.34, -0.2, 0.16)
  panel('ochre', center - 1.38, center + 1.38, y0 + 13.27, y0 + 13.43, -0.2, 0.16)

  // Projecting archivolt around the portal, with a timber door set behind it.
  const doorShape = new THREE.Shape()
  doorShape.moveTo(center - 2.02, y0 + 0.08)
  doorShape.lineTo(center - 2.02, y0 + 3.36)
  doorShape.absarc(center, y0 + 3.36, 2.02, Math.PI, 0, true)
  doorShape.lineTo(center + 2.02, y0 + 0.08)
  doorShape.closePath()
  k.add('wood', new THREE.ExtrudeGeometry(doorShape, { depth: 0.1, bevelEnabled: false, curveSegments: 12 }), f.matrix(0.48, 0, 0))
  for (const v of [-1.34, -0.68, 0, 0.68, 1.34]) {
    const height = 3.36 + Math.sqrt(Math.max(0, 2.02 ** 2 - v ** 2)) - 0.18
    k.add('doorline', new THREE.BoxGeometry(0.035, height, 0.025), f.matrix(0.34, y0 + 0.12 + height / 2, v))
  }
  for (const v of [center - 2.2, center + 2.2]) panel('trim', v - 0.12, v + 0.12, y0 + 0.05, y0 + 3.4, -0.23, 0.2)
  k.add('trim', new THREE.TorusGeometry(2.3, 0.14, 8, 32, Math.PI), f.matrix(-0.23, y0 + 3.4, center))
  k.add('trim', new THREE.TorusGeometry(2.12, 0.055, 6, 32, Math.PI), f.matrix(-0.25, y0 + 3.4, center))
  panel('trim', center - 2.34, center + 2.34, y0 - 0.05, y0 + 0.12, -0.23, 0.22)
  panel('wood', center - 0.035, center + 0.035, y0 + 0.12, y0 + 3.35, 0.34, 0.04)

  for (const v of [-4.25, 4.25]) {
    panel('niche', v - 0.98, v + 0.98, y0 + 9.2, y0 + 13.05, 0.66, 0.1)
    for (const edge of [-1, 1]) panel('trim', v + edge * 1.02 - 0.09, v + edge * 1.02 + 0.09, y0 + 9.22, y0 + 11.9, -0.2, 0.14)
    k.add('trim', new THREE.TorusGeometry(1.02, 0.11, 6, 20, Math.PI), f.matrix(-0.2, y0 + 11.9, v))
    panel('trim', v - 1.08, v + 1.08, y0 + 9.14, y0 + 9.3, -0.2, 0.14)
  }

  const statue = (v: number, pose: 'draped' | 'prayer') => {
    const base = y0 + 9.37, u = 0.27
    const add = (geometry: THREE.BufferGeometry, vv: number, yy: number, uu: number) => k.add('statue', geometry, f.matrix(uu, yy, vv))
    const limb = (a: [number, number, number], b: [number, number, number], r0: number, r1: number) => {
      const p = new THREE.Vector3(...f.p3(u + a[0], base + a[1], v + a[2]))
      const q = new THREE.Vector3(...f.p3(u + b[0], base + b[1], v + b[2])), delta = q.clone().sub(p)
      const g = new THREE.CylinderGeometry(r1, r0, delta.length(), 7)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()))
      k.add('statue', g.translate(...p.add(q).multiplyScalar(0.5).toArray()))
    }
    add(new THREE.BoxGeometry(1.55, 0.18, 0.42), v, base + 0.07, u - 0.05)
    add(new THREE.CylinderGeometry(0.25, 0.38, 1.42, 10), v, base + 0.9, u)
    add(new THREE.SphereGeometry(0.24, 10, 8).scale(.88, 1.15, .9), v, base + 1.82, u)
    if (pose === 'draped') {
      limb([0,1.52,-.23],[-.12,.94,-.34],.12,.08)
      limb([0,1.52,.23],[-.18,1.26,.08],.12,.08)
    } else {
      for (const sign of [-1,1]) {
        limb([0,1.52,sign*.23],[-.16,1.09,sign*.29],.12,.09)
        limb([-.16,1.09,sign*.29],[-.24,1.36,0],.09,.07)
      }
      add(new THREE.SphereGeometry(0.09, 8, 6), v, base + 1.41, u - 0.25)
    }
  }
  statue(-4.25, 'draped')
  statue(4.25, 'prayer')
}

export default {
  name: 'san-francesco-assisi',
  replace: ['73eb9917fa60403b-0', '73eb9917fa60403b-2', '73eb9917fa60403b-3'],
  build(ground: Ground) {
    const k = new Kit()
    const foot = (x: number, z: number) => ground(x, z) - 1.5
    const obstacles: Obstacle[] = []
    const volumes: Volume[] = []
    const solid = (ring: P2[], top: number) => { obstacles.push({ ring, top }); volumes.push({ ring, top }) }
    const covered = (p: P2, y: number, self: P2[]) => volumes.some(v => v.ring !== self && v.top > y && inside(p, v.ring))
    const rand = random(7319)

    const windows = (ring: P2[], top: number, rows: number[], { pitch = 3.4, width = 1.1, height = 1.8, arch = [] as number[], only = (_: number): boolean => true } = {}) => {
      const sign = Math.sign(THREE.ShapeUtils.area(ring.map(p => new THREE.Vector2(...p))))
      ring.forEach((a, i) => {
        if (!only(i)) return
        const b = ring[(i + 1) % ring.length], len = Math.hypot(b[0] - a[0], b[1] - a[1])
        const out: P2 = [(b[1] - a[1]) / len * sign, (a[0] - b[0]) / len * sign]
        const n = Math.floor((len - 1.2) / pitch), w = { a, b, out, len }
        for (let j = 0; j < n; j++) {
          const s = len / 2 + (j - (n - 1) / 2) * pitch, [x, z] = lerp(w, s / len)
          const probe: P2 = [x + out[0] * 0.8, z + out[1] * 0.8]
          rows.forEach((d, r) => {
            const y = top - d
            if (y > ground(...probe) + 0.8 && !covered(probe, y, ring)) win(k, w, s, y, width, height, arch.includes(r))
          })
        }
      })
    }

    /** Walls, hipped roof from the generic roof planes, and window rows. */
    const wing = (ring: P2[], eave: number, kind: RoofKind, rows: number[], opts = {}) => {
      k.walls('conv', ring, foot, eave)
      k.band('trim', ring, eave - 0.6, eave - 0.2, 0.2)
      const { planes } = roofPlanes(ring, kind, 0.3, rand)
      for (const { plane, triangle } of roofTriangles(ring, [], planes))
        k.face('tiles', [0, 1, 0], ...triangle.map(([x, z]): P3 => [x, eave + planeHeight(plane, [x, z]), z]))
      k.cap('tiles', ring, eave - 0.05)
      windows(ring, eave, rows, opts)
    }
    const eaveOf = (ring: P2[], h: number) => Math.max(...ring.map(p => ground(...p))) + h

    // --- Church ---
    const y0 = ground(...f.p2(0, 0)), aisle = y0 + 7.4, naveEave = y0 + 16.4, naveRidge = y0 + 19.4
    const arm = f.rect(24.6, 38, 9.2, 23.4)
    CHURCH.forEach((a, i) => {
      if (i === 0 || i === CHURCH.length - 1) return
      const b = CHURCH[(i + 1) % CHURCH.length]
      const sign = Math.sign(THREE.ShapeUtils.area(CHURCH.map(p => new THREE.Vector2(...p))))
      const out: P3 = [(b[1] - a[1]) * sign, 0, (a[0] - b[0]) * sign]
      k.face('wall', out, [a[0], foot(...a), a[1]], [b[0], foot(...b), b[1]], [b[0], aisle, b[1]], [a[0], aisle, a[1]])
    })
    k.cap('tiles', CHURCH, aisle)
    k.band('trim', CHURCH, aisle - 0.6, aisle - 0.25, 0.2)
    // The front of the nave joins the centered pediment; further back the ridge follows the measured offset.
    const [nv0, nv1] = [-4.6, 9.2], nose = .6, shoulder = 5.5, width = 5.8
    const nave = [f.p2(nose,-width),f.p2(shoulder,nv0),f.p2(35.3,nv0),f.p2(35.3,nv1),f.p2(shoulder,nv1),f.p2(nose,width)]
    k.walls('wall', nave, y0 + 6, naveEave)
    k.band('trim', nave, naveEave - 0.6, naveEave - 0.25, 0.2)
    const ridgeFront = f.p3(nose,naveRidge,0), ridgeBack = f.p3(shoulder,naveRidge,(nv0+nv1)/2)
    for (const [frontV,backV] of [[-width,nv0],[width,nv1]]) {
      k.face('tiles',[0,1,0],f.p3(nose,naveEave,frontV),f.p3(shoulder,naveEave,backV),ridgeBack,ridgeFront)
    }
    k.roof('tiles', 'wall', f, [shoulder,35.3,nv0,nv1], naveEave, naveRidge, { hip1: 4, over: 0 })
    k.face('tiles',[0,1,0],f.p3(nose,aisle,-9.2),f.p3(shoulder,aisle,-9.2),f.p3(shoulder,y0+9,nv0),f.p3(nose,y0+9,-width))
    k.face('tiles',[0,1,0],f.p3(shoulder,aisle,-9.2),f.p3(35.3,aisle,-9.2),f.p3(35.3,y0+9,nv0),f.p3(shoulder,y0+9,nv0))
    k.face('tiles',[0,1,0],f.p3(nose,aisle,9.2),f.p3(shoulder,y0+9,nv1),f.p3(nose,y0+9,width))
    const [outX,outZ]=f.p2(0,1), [originX,originZ]=f.p2(0,0)
    k.face('wall',[outX-originX,0,outZ-originZ],f.p3(nose,aisle,9.2),f.p3(shoulder,aisle,9.2),f.p3(shoulder,y0+9,9.2))
    for (const sgn of [-1, 1]) {
      const v = sgn < 0 ? nv0 : nv1, w = wall(f, [shoulder, v], [24, v], [0, sgn])
      for (const s of [1.4, 8.4, 15.4]) win(k, w, s, naveEave - 4.6, 1.4, 3, true)
    }
    for (const [u, v] of [[5.4, -9.1], [13, -9.1], [20.6, -9.1]]) {
      const w = wall(f, [u - 1, v], [u + 1, v], [0, -1])
      win(k, w, 1, aisle - 4.6, 1.4, 2.6, true)
    }
    // North-east arm of the crossing, with a pyramid roof.
    const armEave = y0 + 15.8
    k.walls('wall', arm, aisle - 1, armEave)
    k.band('trim', arm, armEave - 0.6, armEave - 0.25, 0.2)
    k.roof('tiles', 'wall', f, [24.6, 38, 9.2, 23.4], armEave, armEave + 5, { hip0: 6, hip1: 6, over: 0.3 })
    windows(arm, armEave, [3.6], { pitch: 4, width: 1.3, height: 2.4, arch: [0], only: i => i === 1 || i === 2 })

    // Neoclassical facade: tall central front between two sloping wings.
    facade(k, y0)
    const moulding = (m:string, v0:number, h0:number, v1:number, h1:number, thick:number, depth:number) => {
      const length = Math.hypot(v1-v0,h1-h0), angle = Math.atan2(h1-h0,v1-v0)
      k.add(m,new THREE.BoxGeometry(length,thick,depth),f.matrix(-.23-depth/2,y0+(h0+h1)/2,(v0+v1)/2).multiply(new THREE.Matrix4().makeRotationZ(angle)))
    }
    moulding('ochre',-5.8,7.13,5.8,7.13,.7,.24)
    for (let i = -10; i <= 10; i++) {
      const x = .54 * i
      moulding('trim', x - .105, 7.41, x + .105, 7.41, .18, .35)
    }
    moulding('trim',-6,7.62,6,7.62,.23,.44)
    moulding('ochre',-5.9,6.65,5.9,6.65,.18,.3)
    const pilaster = (v:number,bottom:number,top:number,w:number) => {
      k.add('trim',new THREE.BoxGeometry(w,top-bottom,.36),f.matrix(-.27,y0+(bottom+top)/2,v))
      for (const [h,d] of [[bottom+.12,.46],[top-.12,.52]])
        k.add('ochre',new THREE.BoxGeometry(w+.22,.24,d),f.matrix(-.32,y0+h,v))
    }
    for (const v of [-5.45,-2.85,2.85,5.45]) {
      pilaster(v,-.25,6.55,.62)
      pilaster(v,7.8,15.65,.48)
    }
    for (const sign of [-1,1]) {
      pilaster(sign*8.85,-.35,8.05,.55)
      moulding('trim',sign*9.3,8.23,sign*5.8,9.23,.22,.38)
      moulding('trim',sign*5.94,16.3,0,19.5,.28,.44)
      moulding('ochre',sign*5.68,16.04,0,19.1,.12,.27)
    }
    moulding('trim',-5.94,16.2,5.94,16.2,.28,.45)
    for (let i = -11; i <= 11; i++) {
      const x = .49 * i
      moulding('trim', x - .09, 15.79, x + .09, 15.79, .19, .39)
    }
    moulding('ochre',-5.8,15.91,5.8,15.91,.16,.28)
    k.add('mullion',new THREE.BoxGeometry(.13,.96,.13),f.matrix(-.05,y0+19.95,0))
    k.add('mullion',new THREE.BoxGeometry(.68,.13,.13),f.matrix(-.05,y0+20.11,0))
    solid(nave, naveRidge + 0.2)
    solid(f.rect(-.66,nose,-5.95,5.95), y0 + 20.43)
    solid(f.rect(-.5,nose,-9.4,9.4), y0 + 9.4)
    solid(f.rect(0,35.3,-9.3,nv0), aisle + 2.2)
    solid(f.rect(nose,shoulder,width,9.3), aisle + 2.2)
    solid(arm, armEave + 5.2)
    solid(f.rect(35.3, 38, 9.2, 18.3), aisle + 0.3)

    // --- Apse with the stepped tiled dome ---
    const [ax, az] = f.p2(40.3, -3.4), apse = 7.3, spring = y0 + 9.4
    k.add('wall', new THREE.CylinderGeometry(apse, apse, spring - y0 + 1.6, 16, 1, true).toNonIndexed(), new THREE.Matrix4().makeTranslation(ax, (spring + y0 - 1.6) / 2, az))
    k.add('trim', new THREE.CylinderGeometry(apse + 0.3, apse + 0.3, 0.35, 16), new THREE.Matrix4().makeTranslation(ax, spring - 0.2, az))
    const steps = 8, riser = 0.95
    for (let i = 0; i < steps; i++) {
      const r0 = apse - (apse - 1.9) * i / steps, r1 = apse - (apse - 1.9) * (i + 0.75) / steps, y = spring + i * riser
      k.add('tiles', new THREE.CylinderGeometry(r1, r0, riser, 16).toNonIndexed(), new THREE.Matrix4().makeTranslation(ax, y + riser / 2, az))
    }
    const top = spring + steps * riser
    k.add('wall', new THREE.CylinderGeometry(1.5, 1.7, 2.1, 10).toNonIndexed(), new THREE.Matrix4().makeTranslation(ax, top + 1, az))
    k.add('dark', new THREE.CylinderGeometry(0.62, 0.62, 1.3, 8, 1, false, 0, Math.PI).toNonIndexed(), new THREE.Matrix4().makeTranslation(ax, top + 1.1, az).multiply(new THREE.Matrix4().makeRotationY(-0.5)))
    for (let i = 0; i < 5; i++)
      k.add('tiles', new THREE.CylinderGeometry(1.7 - i * 0.3 - 0.3, 1.7 - i * 0.3, 0.45, 10).toNonIndexed(), new THREE.Matrix4().makeTranslation(ax, top + 2.3 + i * 0.4, az))
    k.add('trim', new THREE.CylinderGeometry(0.05, 0.05, 1.1, 4), new THREE.Matrix4().makeTranslation(ax, top + 4.8, az))
    solid(Array.from({ length: 16 }, (_, i): P2 => [ax + apse * Math.cos(i * Math.PI / 8), az + apse * Math.sin(i * Math.PI / 8)]), top + 5.5)

    // --- Bell tower, on the whole footprint of 73eb9917fa60403b-3 ---
    const tc: P2 = [TOWER.reduce((t, p) => t + p[0], 0) / 4, TOWER.reduce((t, p) => t + p[1], 0) / 4]
    const tg = ground(...tc), belfry = tg + 19.5, tower = tg + 23.8
    k.walls('wall', TOWER, foot, belfry)
    k.band('trim', TOWER, tg + 9.8, tg + 10.2, 0.15)
    k.band('trim', TOWER, belfry - 0.5, belfry, 0.25)
    const shaft = offset(TOWER, -0.2)
    k.walls('wall', shaft, belfry, tower)
    k.band('trim', shaft, tower - 0.5, tower, 0.3)
    TOWER.forEach((a, i) => {
      const b = TOWER[(i + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1])
      const o: P2 = [(a[0] + b[0]) / 2 - tc[0], (a[1] + b[1]) / 2 - tc[1]]
      const w = { a, b, out: o, len }
      win(k, w, len / 2, belfry + 0.5, 1.6, 3.2, true)
      win(k, w, len / 2, tg + 11.8, 0.7, 1.6, true)
      k.face('tiles', [o[0], 1, o[1]], [a[0], tower, a[1]], [b[0], tower, b[1]], [tc[0], tower + 3.6, tc[1]])
    })
    k.add('trim', new THREE.CylinderGeometry(0.06, 0.06, 1.6, 4), new THREE.Matrix4().makeTranslation(tc[0], tower + 4.2, tc[1]))
    solid(offset(TOWER, 0.3), tower + 5.1)

    // --- Convent around the cloister ---
    const rows = [2.8, 6.4, 10, 13.6]
    const northEave = ground(-55, -62) + 11
    wing(NORTH, northEave, 'hip', rows, { arch: [0] })
    solid(NORTH, northEave + 3.7)
    wing(SIDE, y0 + 9.4, 'mono', rows)
    solid(SIDE, y0 + 11.9)
    wing(SOUTH, eaveOf(SOUTH, 7.1), 'hip', rows)
    solid(SOUTH, eaveOf(SOUTH, 7.1) + 3.7)
    k.prism('conv', LINK, foot, eaveOf(LINK, 4), 'tiles')
    solid(LINK, eaveOf(LINK, 4) + 0.1)
    wing(WEST, eaveOf(WEST, 7), 'gable', rows)
    solid(WEST, eaveOf(WEST, 7) + 3.7)
    wing(FAR, eaveOf(FAR, 8), 'hip', rows)
    solid(FAR, eaveOf(FAR, 8) + 3.7)

    const materials = {
      wall: paint(0xeee2d5), facade: paint(0xf2e5d9, 'smooth'), conv: paint(0xe4dac0), trim: paint(0xf2e7dc), ochre: paint(0xb09376, 'stone'),
      tiles: paint(0x96816e, 'tiles'), dark: paint(0x4a4039, 'smooth'), glass: paint(0x617b89, 'smooth'), wood: paint(0x54351f, 'smooth'), doorline: paint(0x2a2118, 'smooth'), niche: paint(0xd7cbb7, 'smooth'), statue: paint(0xd0c7b5, 'smooth'), mullion: paint(0x69655c, 'smooth'),
    }
    const object = k.build(materials)
    return { object, obstacles }
  },
}
