import * as THREE from 'three'
import type { Place } from '../../places.ts'
import { pavement } from '../../corso/paving.ts'
import { weather } from '../../materials.ts'
import { Kit, frame, paint, type P3 } from '../kit.ts'
import { azimuth, cx, cz, hedgeRadius, inner, lane, lanes, oval, pathRadius, stadium, straight, track } from './pista.ts'

const place: Place = {
  name: 'Campo Scuola di atletica',
  replace: [],
  build(ground) {
    const f = frame(cx, cz, azimuth), base = ground(cx, cz), kit = new Kit()
    const materials = {
      lawn: paint(0x567138), track: paint(0x204c96), red: paint(0xb95649),
      white: paint(0xf0f0e9, 'smooth'), hedge: weather(paint(0x444c23, 'smooth'),'hedge'),
      fence: paint(0x64635a, 'smooth'), curb: paint(0x787263),
      mat: paint(0x2d5895, 'smooth'), cover: paint(0x8cabc3, 'smooth'),
      stand: paint(0xb9b7ad), seat: paint(0x4b8c81),
      roof: paint(0xf2f1e8), roofGreen: paint(0x26724b)
    }
    const surface = track(kit,f,base), top = base + .14
    for (const sign of [-1,1]) {
      for (let n=0;n<lanes;n++) {
        const u=(38-n*2.7)*sign, v=(inner+n*lane)*sign
        kit.cap('white',f.rect(u-.065,u+.065,v,v+sign*lane),base+.18)
      }
    }
    kit.cap('white',f.rect(-40,-39.8,-inner-lane*lanes,-inner),base+.18)
    // The red apron ends on a chord of the bend. Its blue runway meets the inner blue crescent.
    const arc = (r:number) => Array.from({length:33},(_,i)=>oval(f,r,96+i))
    const bend = arc(inner)
    const strip = f.rect(-straight,straight,-36.4,-30)
    kit.cap('red',[...bend.slice(0,9),...bend.slice(24)],top)
    kit.cap('track',bend.slice(8,25),top)
    kit.cap('red',strip,top)
    surface.push({ring:bend,top,tread:true},{ring:strip,top,tread:true})
    kit.cap('track',f.rect(-42,51,-34.2,-32.8),top+.01)
    kit.cap('track',f.rect(54.5,55.8,-25,27),top+.01)
    kit.cap('track',f.rect(41,straight+inner*Math.SQRT1_2,2,6),top+.01)
    for (const v of [2,6]) kit.cap('white',f.rect(41,straight+inner,v-.025,v+.025),top+.02)
    const mats = [f.rect(53,57.5,21,28),f.rect(48,52,-12,-6)]
    for (const ring of mats) {
      kit.prism('mat',ring,top,top+.48)
      kit.walls('white',ring,top+.48,top+.52)
      kit.cap('cover',ring,top+.52)
    }

    const hedgeOuter = stadium(f, hedgeRadius), hedgeInner = stadium(f, hedgeRadius - .7)
    kit.cap('hedge', hedgeOuter, base + 1.0, [hedgeInner])
    kit.walls('curb', hedgeOuter, base - .1, base + .21)
    kit.walls('hedge', hedgeOuter, base + .21, base + 1)
    for (const [x,z] of hedgeOuter) kit.prism('fence',[[x-.025,z-.025],[x+.025,z-.025],[x+.025,z+.025],[x-.025,z+.025]],base+.21,base+1)
    kit.walls('hedge', hedgeInner, base + 0.12, base + 1.0, true)
    kit.cap('hedge', hedgeOuter, base + 0.12, [hedgeInner], true)
    const band = (r:number,R:number) => [...arc(r),...arc(R).reverse()]
    const path = pavement([
      {ring:band(hedgeRadius,hedgeRadius+.4), color:'#787263', kind:'band', lift:.01},
      {ring:band(hedgeRadius+.4,pathRadius), color:'#58585b', kind:'seamless', lift:.005},
      {ring:band(hedgeRadius+.47,hedgeRadius+.55), color:'#d3d1c9', kind:'seamless', lift:.01},
    ],ground)
    path.userData.extraPaving=true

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
    const eave = hallBase + 3.3, crown = hallBase + 10.4
    kit.walls('roofGreen', hallFootprint, (x,z)=>ground(x,z)-.35, eave)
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
      ...surface,
      {ring:standRing,top:standTop+.04},
      {ring:hallFootprint,top:crown},
      {ring:hedgeOuter,holes:[hedgeInner],top:base+1},
      ...mats.map(ring=>({ring,top:top+.52})),
    ]
    return { object: kit.build(materials).add(path), obstacles }
  },
}

export default place
