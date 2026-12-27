import * as THREE from 'three'
import type { Place } from '../../places.ts'
import { Kit, frame, paint, type P3 } from '../kit.ts'
import { inner, lane, lanes, stadium, track } from './pista.ts'

const cx = -2600, cz = -2114, azimuth = 48

const place: Place = {
  name: 'Campo Scuola di atletica',
  replace: [],
  build(ground) {
    const f = frame(cx, cz, azimuth), base = ground(cx, cz), kit = new Kit()
    const materials = {
      lawn: paint(0x567138), track: paint(0x204c96), red: paint(0xb95649),
      white: paint(0xf0f0e9, 'smooth'), hedge: paint(0x496127),
      stand: paint(0xb9b7ad), seat: paint(0x4b8c81),
      roof: paint(0xf2f1e8), roofGreen: paint(0x26724b)
    }
    track(kit,f,base)
    for (const sign of [-1,1]) {
      for (let n=0;n<lanes;n++) {
        const u=(38-n*2.7)*sign, v=(inner+n*lane)*sign
        kit.cap('white',f.rect(u-.065,u+.065,v,v+sign*lane),base+.18)
      }
    }
    kit.cap('white',f.rect(-40,-39.8,-inner-lane*lanes,-inner),base+.18)
    const bend=stadium(f,inner).filter((_,i)=>i>=96 || i===0)
    kit.cap('red',bend,base+.14)
    kit.cap('red',f.rect(-44,42,-36.4,-30),base+.15)
    kit.cap('track',f.rect(-42,55,-34.2,-32.8),base+.19)
    kit.cap('track',f.rect(53,56,-31,30),base+.19)
    kit.cap('track',f.rect(41,63,-1.7,1.7),base+.19)
    const mats = [f.rect(56,60,8,14),f.rect(56,60,-14,-8)]
    for (const ring of mats) kit.prism('track',ring,base+.17,base+.95)

    const hedgeOuter = stadium(f, inner + lane * lanes + 1.35)
    const hedgeInner = stadium(f, inner + lane * lanes + 0.65)
    kit.cap('hedge', hedgeOuter, base + 1.0, [hedgeInner])
    kit.walls('hedge', hedgeOuter, base + 0.12, base + 1.0)
    kit.walls('hedge', hedgeInner, base + 0.12, base + 1.0, true)
    kit.cap('hedge', hedgeOuter, base + 0.12, [hedgeInner], true)

    // The stand of the LiDAR of 2009: on the opposite side of the track, 3 m high at its back.
    const standRing = f.rect(-10, 7, -58.5, -51.5)
    for (let row = 0; row < 6; row++) {
      const v0 = -52 - row, v1 = v0 - 1, top = base + .6 + row * .5
      kit.prism('stand', f.rect(-10, 7, v1, v0), base + 0.12, top)
      kit.cap('seat', f.rect(-9.8, 6.8, v1 + .12, v0 - .04), top + .03)
    }
    const standTop = base + .6 + 5 * .5

    // Adjacent tennis hall: white barrel canopy and its green lower perimeter.
    const tf = frame(-2608, -2201, 69), u0 = -16, u1 = 16, v0 = -9, v1 = 9
    const hallFootprint = tf.rect(u0, u1, v0, v1), hallBase = ground(-2608, -2201)
    const eave = hallBase + 5.2, crown = hallBase + 10.4
    kit.walls('roofGreen', hallFootprint, (x,z)=>ground(x,z)-.35, hallBase + 2.8)
    kit.walls('roof', hallFootprint, hallBase + 2.8, eave)
    const archSteps = 20
    for (let i = 0; i < archSteps; i++) {
      const a0 = Math.PI * i / archSteps, a1 = Math.PI * (i + 1) / archSteps
      const vA = v0 + (v1 - v0) * i / archSteps, vB = v0 + (v1 - v0) * (i + 1) / archSteps
      const hA = eave + (crown - eave) * Math.sin(a0), hB = eave + (crown - eave) * Math.sin(a1)
      const p: P3[] = [tf.p3(u0, hA, vA), tf.p3(u1, hA, vA), tf.p3(u1, hB, vB), tf.p3(u0, hB, vB)]
      kit.face('roof', [0, 1, 0], ...p)
      kit.face('roof', [0, -1, 0], ...p)
    }
    // End caps split into thin fan panels to keep the arch shape visible from either end.
    for (const u of [u0, u1]) {
      const c: P3 = tf.p3(u, eave, 0), points: P3[] = []
      for (let i = 0; i <= archSteps; i++) {
        const a = Math.PI * i / archSteps
        points.push(tf.p3(u, eave + (crown - eave) * Math.sin(a), v0 + (v1 - v0) * i / archSteps))
      }
      for (let i = 0; i < archSteps; i++) kit.face('roof', [u, 0, 0], c, points[i], points[i + 1])
    }

    const obstacles = [
      {ring:standRing,top:standTop+.04},
      {ring:hallFootprint,top:crown},
      {ring:hedgeOuter,holes:[hedgeInner],top:base+1},
      ...mats.map(ring=>({ring,top:base+.95})),
    ]
    return { object: kit.build(materials), obstacles }
  },
}

export default place
