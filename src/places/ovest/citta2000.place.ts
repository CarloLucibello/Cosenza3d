import * as THREE from 'three'
import { sign } from './insegne.ts'
import type { BuildingPart } from '../../buildings.ts'
import { dist, type Ground, type Obstacle } from '../../geo.ts'
import { lift, roofBreaks } from '../../roofs.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'
import { measuredRoof, type Surveyed } from './tetti.ts'
import { salita } from '../fronti/prospetti.ts'

type Block = { id: string, floors: number, primary: number, secondary: number, shop?: boolean }

const blocks: Block[] = [
  {
    id: 'd55791979e084427-0', floors: 7, primary: 0xe0c7a6, secondary: 0xa06047, shop: true,
  },
  {
    id: '43b8c3926c5849eb-0', floors: 7, primary: 0xe4e2de, secondary: 0x9c938c, shop: true,
  },
  {
    id: '15b40722f63d4939-0', floors: 3, primary: 0xe6dfd1, secondary: 0xd6a184,
  },
  {
    id: '3a037557a04d4dbd-0', floors: 7, primary: 0xe3d8c4, secondary: 0xcf9978,
  },
  {
    id: '42e5a7e5e7b64fcc-0', floors: 8, primary: 0xe9e0d1, secondary: 0xc9876b,
  },
]

const signedArea = (ring: P2[]) => ring.reduce((sum, p, i) => {
  const q = ring[(i + 1) % ring.length]
  return sum + p[0] * q[1] - q[0] * p[1]
}, 0) / 2
const ROTATORIA: P2 = [-1381, -2259]
const G22 = '43b8c3926c5849eb-0'

// Exposed edges of the surveyed roofs, from the shop terraces up to the last setback on the south side.
function g22Outline(ring: P2[], level: number): P2[] {
  const south: P2[] = level > 271.38
    ? [[-1291.67,-2271.25], [-1316,-2270.55]]
    : [ring[21], ring[22], [-1292.64,-2268.69], [-1315.93,-2268.03]]
  const north: P2[] = level > 265.76
    ? [[-1309.05,-2291.77], [-1308.46,-2291.78], [-1309.17,-2316.78], [-1294.79,-2317.18]]
    : level > 260.41
      ? [ring[13], ring[14], [-1312.3,-2316.69], [-1294.79,-2317.18]]
      : ring.slice(13,19)
  const court: P2[] = level > 266.14
    ? [[-1326.68,-2284.2], [-1326.62,-2282.08], [-1317.02,-2282.35], [-1317.08,-2284.49]]
    : []
  return [
    ...ring.slice(0,6), ...court, ...ring.slice(6,13), ...north, ring[19], ring[20], ...south,
    [-1315.82,-2264.45], ...ring.slice(24,35), [-1369.66,-2290.05], [-1366.45,-2290.14],
    [-1367.16,-2315.13], [-1370.43,-2315.04], ring[36],
  ]
}
const segmentDistance = (point: P2, a: P2, b: P2) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz
  const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / length2))
  return Math.hypot(point[0] - a[0] - dx * t, point[1] - a[1] - dz * t)
}

function build(ground: Ground, buildings: BuildingPart[], mobile: boolean) {
  const kit = new Kit(), details = new THREE.Group(), obstacles: Obstacle[] = []
  for (const [i, block] of blocks.entries()) {
    const source = buildings.find(building => building.id === block.id)!
    const ring = source.ring
    const center = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length] as P2, [0, 0])
    const y = block.shop ? Math.max(...ring.map(p=>ground(...p)))-.45 : ground(...center)
    // The measured roofs: the walls rise to the eaves, whose level sets the number of floors.
    const survey = measuredRoof(source as Surveyed, y)
    const roof = survey ? survey.eave : y + source.h
    const floors = survey ? Math.max(3, Math.round((roof - y - 3.42) / 3.15) + 1) : block.floors
    const storey = (roof - y - 3.42) / (floors - 1)
    const wall = `wall${i}`, trim = `trim${i}`, glass = 'glass', concrete = 'concrete'
    const corner = block.id === 'd55791979e084427-0' && !!survey
    // On the courtyard side the upper floors stop at the two low roofs of the annex.
    const stepped = block.id === G22 && !!survey
    const upper: P2[] = stepped ? g22Outline(ring, roof) : corner
      ? [...ring.slice(0, 15), [-1419.39, -2255.95], [-1429.85, -2262.93], ...ring.slice(17)]
      : ring
    const ccw = signedArea(ring) > 0
    if (survey) {
      const base = (x:number,z:number) => ground(x,z)-1.7
      // Neighbouring parts can meet at different heights, even along the same edge.
      for (const part of survey.parts) for (const contour of [part.ring, ...part.holes]) {
        const facing = Math.sign(signedArea(contour)) * (contour === part.ring ? 1 : -1)
        const height = (x: number, z: number) => lift(part.planes, [x, z])
        contour.forEach((a, i) => {
          const b = contour[(i+1)%contour.length]
          const aboveShop = corner && segmentDistance(a,ring[1],ring[2]) < .01 && segmentDistance(b,ring[1],ring[2]) < .01
          const cuts = roofBreaks(a, b, part.planes).map((t): P2 => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t])
          for (let j = 1; j < cuts.length; j++)
            kit.wall(wall, cuts[j-1], cuts[j], aboveShop ? roof-.3 : base, height, facing)
        })
      }
      if (corner) details.add(salita(ring[2],ring[1],ground,roof-.3,floors,mobile))
      survey.faces(kit, 'roof', 'tile')
      kit.band(concrete, upper, roof - 0.3, roof + 0.05, 0.2)
    } else {
      kit.walls(wall, ring, (x, z) => ground(x, z) - 1.7, roof - 0.35)
      kit.cap('roof', ring, roof - 0.15, source.holes)
      kit.band(concrete, ring, roof - 0.35, roof - 0.15, 0.12)
      kit.band(trim, ring, roof - 0.15, roof + 0.78, 0.16)
      kit.walls(concrete,ring,roof-.15,roof+.78,true)
      kit.band(concrete,ring,roof+.67,roof+.79,.22)
    }
    const facades = (outline: P2[], first: number, end: number) => outline.forEach((a, edge) => {
      if (corner && edge === 1) return
      const b = outline[(edge + 1) % outline.length]
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz)
      if (length < 5) return
      const out: P2 = ccw ? [dz / length, -dx / length] : [-dz / length, dx / length]
      const units = Math.max(1, Math.floor(length / 4.1))
      for (let floor = first; floor < end; floor++) {
        const base = ground((a[0]+b[0])/2,(a[1]+b[1])/2) - y
        const bottom = floor === 0 ? base + (block.shop ? .06 : .55) : 3.42 + (floor - 1) * storey
        const top = floor === 0 && block.shop ? Math.min(3.08,bottom+3.05) : bottom + 1.88
        const step = length / units
        for (let unit = 0; unit < units; unit++) {
          const mid = (unit + 0.5) / units
          const p = (t: number): P2 => [a[0] + dx * t, a[1] + dz * t]
          const winWidth = step * (floor === 0 && block.shop ? 0.68 : 0.48)
          const left = mid - winWidth / (2 * length), right = mid + winWidth / (2 * length)
          const inset = step * (floor === 0 && block.shop ? 0.72 : 0.53)
          kit.panel(trim, p(mid - inset / (2 * length)), p(mid + inset / (2 * length)), y + bottom - 0.1, y + top + 0.12, out, 0.065)
          kit.panel(glass, p(left), p(right), y + bottom, y + top, out, 0.11)
          kit.panel(trim, p(mid), p(mid + 0.035 / length), y + bottom, y + top, out, 0.125)
          kit.panel(trim, p(mid - winWidth / (2 * length)), p(mid + winWidth / (2 * length)), y + bottom + (top - bottom) * 0.52, y + bottom + (top - bottom) * 0.56, out, 0.13)
          const shuttered = (unit + floor + i) % 4 !== 0
          if (shuttered && floor > 0) {
            const side = ((unit + i) % 2 === 0 ? -1 : 1) as -1 | 1
            const shutterWidth = winWidth * (0.32 + ((unit + floor) % 3) * 0.12)
            const shutterMid = mid + side * winWidth * 0.31 / length
            const shutterA = p(shutterMid - shutterWidth / (2 * length)), shutterB = p(shutterMid + shutterWidth / (2 * length))
            const shutterTop = y + bottom + (top - bottom) * (0.58 + ((unit + floor) % 3) * 0.08)
            kit.panel(`shutter${i}`, shutterA, shutterB, shutterTop, y + top - 0.03, out, 0.14)
            // Phones leave out what is thinner than their pixels: slats and most bars.
            for (let slat = 1; slat < 5 && !mobile; slat++) {
              const sy = shutterTop + (y + top - 0.03 - shutterTop) * slat / 5
              kit.panel(trim, shutterA, shutterB, sy, sy + 0.025, out, 0.155)
            }
          }
          if (floor > 0 && (length > 11 || unit % 2 === 0)) {
            const span = Math.min(step * 0.82, 3.65), half = span / (2 * length)
            const u0 = Math.max(0.01, mid - half), u1 = Math.min(0.99, mid + half)
            const q0 = p(u0), q1 = p(u1), depth = 1.05
            const e0: P2 = [q0[0] + out[0] * depth, q0[1] + out[1] * depth]
            const e1: P2 = [q1[0] + out[0] * depth, q1[1] + out[1] * depth]
            kit.prism(concrete, [q0, q1, e1, e0], y + bottom - 0.22, y + bottom - 0.03)
            kit.cap(concrete,[q0,q1,e1,e0],y+bottom-.22,[],true)
            kit.panel('metal',e0,e1,y+bottom+.89,y+bottom+.97,out,0)
            if (!mobile) kit.panel('metal',e0,e1,y+bottom+.14,y+bottom+.19,out,0)
            if ((floor*3+unit*5+edge)%7===0) {
              kit.panel('planter',e0,e1,y+bottom+.43,y+bottom+.69,out,.04)
              kit.panel('leaf',e0,e1,y+bottom+.69,y+bottom+.96,out,.06)
            }
            const sideOut: P2 = [dx / length, dz / length]
            kit.panel(trim, q0, e0, y + bottom, y + bottom + .94, [-sideOut[0],-sideOut[1]], 0)
            kit.panel(trim, q1, e1, y + bottom, y + bottom + .94, sideOut, 0)
            const railWidth = 0.042 / span
            const rail = (t: number) => {
              const s0 = Math.max(0, t - railWidth / 2), s1 = Math.min(1, t + railWidth / 2)
              const a0: P2 = [e0[0] + (e1[0] - e0[0]) * s0, e0[1] + (e1[1] - e0[1]) * s0]
              const a1: P2 = [e0[0] + (e1[0] - e0[0]) * s1, e0[1] + (e1[1] - e0[1]) * s1]
              kit.panel('metal', a0, a1, y + bottom, y + bottom + .92, out, 0)
            }
            rail(0); rail(1)
            const bars = mobile ? 2 : 6
            for (let bar = 1; bar < bars; bar++) rail(bar / bars)
          }
        }
        kit.panel(trim, a, b, y + 3.01 + floor * storey, y + 3.15 + floor * storey, out, 0.1)
      }
      // Vertical corner pilasters and a projecting cornice give the continuous blocks a readable frame.
      if (end === floors) kit.panel(trim, a, [a[0] + dx * Math.min(0.11, 0.7 / length), a[1] + dz * Math.min(0.11, 0.7 / length)], y + 0.5, roof - 0.35, out, 0.12)
    })
    if (stepped) {
      facades(ring, 0, 1)
      for (let floor = 1; floor < floors; floor++) {
        const head = y + 3.42 + (floor - 1) * storey + 2
        facades(g22Outline(ring, head), floor, floor + 1)
      }
    } else {
      facades(ring, 0, corner ? 1 : floors)
      if (corner) facades(upper, 1, floors)
    }

    if (block.shop) {
      const frontage = ring.map((a, i) => {
        const b = ring[(i + 1) % ring.length]
        return { a, b, length: Math.hypot(b[0] - a[0], b[1] - a[1]) }
      }).filter(edge => edge.length > 5).sort((a, b) => segmentDistance(ROTATORIA, a.a, a.b) - segmentDistance(ROTATORIA, b.a, b.b))[0]
      const dx = frontage.b[0] - frontage.a[0], dz = frontage.b[1] - frontage.a[1], length = frontage.length
      const out: P2 = ccw ? [dz / length, -dx / length] : [-dz / length, dx / length]
      const level = ground((frontage.a[0]+frontage.b[0])/2,(frontage.a[1]+frontage.b[1])/2)
      if (block.id === G22) {
        const p = (t: number, depth = 0): P2 => [frontage.a[0] + dx * t + out[0] * depth, frontage.a[1] + dz * t + out[1] * depth]
        const sill = (t: number) => ground(...p(t, 0.4)) + .11
        const bays = 3
        for (let bay = 0; bay < bays; bay++) {
          const a = bay / bays, b = (bay + 1) / bays
          const base = sill((a + b) / 2), top = base + 2.75
          const jamb = .22 / length, half = (b - a) / 2, middle = (a + b) / 2
          kit.panel(glass, p(a + jamb), p(b - jamb), base, top, out, .18)
          kit.panel(concrete, p(a), p(a + jamb), base, top, out, .25)
          kit.panel(concrete, p(b - jamb), p(b), base, top, out, .25)
          kit.panel(concrete, p(a), p(b), top - .08, top + .17, out, .25)
          for (const t of [middle - half / 2, middle, middle + half / 2]) {
            kit.panel('metal', p(t - .028 / length), p(t + .028 / length), base, top, out, .21)
          }
          const threshold = (t: number, depth: number, offset: number): P3 => {
            const [x, z] = p(t, depth)
            return [x, ground(x, z) + offset, z]
          }
          const height = (t: number) => .04 + .07 * Math.min(1, t * 11, (1 - t) * 11)
          const edgeA = threshold(a, 1.24, height(a)), edgeB = threshold(b, 1.24, height(b))
          kit.face(concrete, [0, 1, 0], threshold(a, .12, height(a)), edgeA, edgeB, threshold(b, .12, height(b)))
          kit.face(concrete, [out[0], 0, out[1]], threshold(a, 1.24, -.02), threshold(b, 1.24, -.02), edgeB, edgeA)
        }
      } else if (corner) {
        const p = (s:number):P2 => [frontage.b[0]-dx*s/length, frontage.b[1]-dz*s/length]
        kit.panel('sign', p(7.7), p(0), level+3.13, level+3.97, out, .18)
        const width = length/7
        for (let i=0; i<7; i++) {
          const s = width*i, y0 = ground(...p(s+width/2))
          kit.panel(concrete,p(s+width),p(s),y0-.3,level+3.11,out,.15)
          kit.panel(glass,p(s+width-.32),p(s+.32),y0+.13,level+2.84,out,.17)
          kit.panel('metal',p(s+width/2+.05),p(s+width/2-.05),y0+.13,level+2.84,out,.2)
          kit.panel('metal',p(s+width-.32),p(s+.32),level+2.23,level+2.31,out,.2)
        }
      } else {
        kit.panel(glass, frontage.a, frontage.b, level, level + 2.8, out, 0.16)
        const units = Math.max(1, Math.floor(length / 5))
        for (let unit = 0; unit < units; unit++) {
          const a: P2 = [frontage.a[0] + dx * (unit + 0.08) / units, frontage.a[1] + dz * (unit + 0.08) / units]
          const b: P2 = [frontage.a[0] + dx * (unit + 0.92) / units, frontage.a[1] + dz * (unit + 0.92) / units]
          const ex: P2 = [out[0] * 0.75, out[1] * 0.75]
          kit.face('awning', [0, 1, 0], [a[0], level + 2.8, a[1]], [b[0], level + 2.8, b[1]], [b[0] + ex[0], level + 2.8, b[1] + ex[1]], [a[0] + ex[0], level + 2.8, a[1] + ex[1]])
          const frontA: P2 = [a[0] + ex[0], a[1] + ex[1]], frontB: P2 = [b[0] + ex[0], b[1] + ex[1]]
          kit.panel('awning', frontA, frontB, level + 2.52, level + 2.8, out, 0)
        }
      }
      if (block.id === G22) {
        const f=frame(-1365.8,-2265.3,-73), h=ground(...f.p2(0,0))
        const facing:P2=[-.956,-.292]
        kit.prism('sign',f.rect(-.08,.08,-1.25,1.25),h+3.15,h+4.48)
        kit.add('metal',new THREE.CylinderGeometry(.055,.078,3.3,8).translate(-1365.8,h+1.6,-2265.3))
        sign(details,f.p2(.105,0),facing,h+3.82,2.4,1.28,'G22','#b5222f')
      }
    }
    if (survey) {
      obstacles.push(...survey.obstacles())
      continue
    }
    obstacles.push({ring,holes:source.holes,top:roof+.79})
    if (block.id === G22) {
      const wings = [
        [-1364,-2309, -1.6,29.9,7.15],[-1359,-2286,-1.6,9,7.8],
        [-1332,-2277,88,13.2,6.42],[-1305,-2294,-1.4,25.2,7.25]
      ]
      for (const [x,z,az,a,b] of wings) {
        const f=frame(x,z,az), ring=f.rect(-a,a,-b,b)
        kit.prism(concrete,ring,roof-.15,roof+.73)
        kit.roof('tile',wall,f,[-a,a,-b,b],roof+.73,roof+3.06,{hip0:b,hip1:b,over:.22})
        obstacles.push({ring,top:roof+3.06})
      }
      continue
    }
    const roofVertices = [...ring, ...(source.holes ?? []).flat()]
    const triangles = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(...p)), (source.holes ?? []).map(hole => hole.map(p => new THREE.Vector2(...p))))
    const trianglesByArea = triangles.map(triangle => {
      const [a,b,c] = triangle.map(index => roofVertices[index])
      const area = Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))
      const weights = [dist(b,c),dist(a,c),dist(a,b)]
      const perimeter = weights.reduce((s,d)=>s+d)
      const incenter = (i:number) => (a[i]*weights[0]+b[i]*weights[1]+c[i]*weights[2])/perimeter
      return {area,r:area/perimeter,x:incenter(0),z:incenter(1)}
    }).sort((a,b)=>b.area-a.area)
    const used:P2[]=[]
    for (const {r,x,z} of trianglesByArea) {
      if (used.length===3 || r<2.1 || used.some(p=>dist(p,[x,z])<18)) continue
      used.push([x,z])
      const a=Math.min(2.7,r*.7), b=Math.min(1.95,r*.7)
      const stair:P2[]=[[x-a,z-b],[x+a,z-b],[x+a,z+b],[x-a,z+b]]
      kit.prism(wall,stair,roof-.15,roof+2.05,concrete)
      kit.band(concrete,stair,roof+1.82,roof+2.05,.15)
      kit.panel('metal',stair[2],stair[3],roof+.6,roof+1.3,[0,1])
      obstacles.push({ring:stair,top:roof+2.05})
    }
  }
  const materials: Record<string, THREE.Material> = {
    roof: paint(0x969184),
    tile: paint(0xd0b8a4,'roof'),
    leaf: paint(0x365132,'smooth'),
    planter: paint(0x894637,'smooth'),
    metal: paint(0x514f48, 'smooth'),
    glass: paint(0x3d4c51, 'smooth'),
    concrete: paint(0xd0cbbf, 'smooth'),
    sign: paint(0xf4eee4, 'smooth'),
    awning: paint(0x4c9eb1, 'smooth'),
  }
  for (const [i, block] of blocks.entries()) {
    materials[`wall${i}`] = block.id === G22 ? paint(block.primary, 'smooth') : paint(block.primary)
    materials[`trim${i}`] = paint(block.secondary, 'smooth')
    materials[`shutter${i}`] = paint([0x777e7f,0x939087,0x737a73,0xa69b8a,0x828684][i], 'smooth')
  }
  const object = kit.build(materials)
  object.add(details)
  return {object,obstacles}
}

export default { name: 'Condomini di Città 2000', replace: blocks.map(block => block.id), build } satisfies Place
