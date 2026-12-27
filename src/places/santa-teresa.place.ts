import type { Ground, Obstacle } from '../geo.ts'
import type { Building } from '../buildings.ts'
import type { Place } from '../places.ts'
import { lift, planeHeight, roofBreaks, roofTriangles, type Plane } from '../roofs.ts'
import { Kit, offset, paint, type P2 } from './kit.ts'

const ids = ['e9560df3869547a5-0', 'e9560df3869547a5-1', 'e9560df3869547a5-2']
const facadeX = (z: number) => -709.03 + .045 * (z + 991)

function build(ground: Ground, buildings: Building[]) {
  const k = new Kit(), obstacles: Obstacle[] = []
  const replacement = buildings.filter(b => ids.includes(b.id.split(':')[0]))
  const churchBase = ground(facadeX(-991), -991) + .65
  for (const b of replacement) {
    const bottom = Math.min(...b.ring.map(p => ground(...p))) - 0.25
    const outline = offset(b.ring, 0.28)
    const holes = b.holes?.map(h => offset(h, -0.28))
    const [[x0, z0]] = b.ring
    const eave = b.roof?.length
      ? Math.min(...b.ring.map(p => lift(b.roof!, [p[0] - x0, p[1] - z0])))
      : Math.max(...b.ring.map(p => ground(...p))) + b.h
    const planes: Plane[] = b.roof?.length ? b.roof.map(([a,c,d])=>[a,c,d-a*x0-c*z0-eave]) : [[0,0,0]]
    const roofs = roofTriangles(outline, holes ?? [], planes)
    const top = roofs.length ? Math.max(...roofs.flatMap(({ plane, triangle }) => triangle.map(p => eave + planeHeight(plane, p)))) : eave
    const dense=(ring:P2[])=>ring.flatMap((p,i)=>{
      const q=ring[(i+1)%ring.length]
      return roofBreaks(p,q,planes).slice(0,-1).map((t):P2=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])
    })
    const height=(x:number,z:number)=>eave+lift(planes,[x,z])
    k.walls('brick', dense(outline), bottom, height)
    for (const hole of holes ?? []) k.walls('brick', dense(hole), bottom, height, true)
    if (roofs.length) for (const { plane, triangle } of roofs)
      k.face('roof', [0, 1, 0], ...triangle.map(([x, z]) => [x, eave + planeHeight(plane, [x, z]), z] as [number, number, number]))
    else k.cap('roof', outline, top, holes ?? [])
    obstacles.push({ ring: outline, holes, top })
  }
  const y = churchBase

  const panel = (m: string, a: number, b: number, y0: number, y1: number, lift = 0.08, arch = 0) =>
    k.panel(m, [facadeX(a), a], [facadeX(b), b], y0, y1, [1, -.045], lift, arch)

  const tower = (a: number, b: number) => {
    panel('stone', a, b, y + 21.3, y + 21.55, 0.2)
    panel('stone', a, b, y + 22.05, y + 22.28, 0.2)
    for (let z = a + 0.3; z < b; z += 0.65) panel('stone', z - 0.04, z + 0.04, y + 21.4, y + 22.2, 0.22)
    for (const z of [a + 1.6, (a + b) / 2, b - 1.6]) {
      panel('ashlar', z - 0.8, z + 0.8, y + 21.3, y + 30.1, 0.1, 0.95)
      panel('dark', z - 0.67, z + 0.67, y + 21.45, y + 30.0, 0.16, 0.88)
    }
  }
  tower(-988.1, -980.1)
  tower(-1006.3, -998.4)

  panel('stone', -999.0, -983.0, y + 20.5, y + 20.78, 0.12)
  panel('stone', -999.0, -983.0, y + 21.18, y + 21.42, 0.12)
  for (let z = -998.7; z < -983.3; z += 0.55) panel('stone', z - 0.045, z + 0.045, y + 20.7, y + 21.25, 0.14)

  // Tall central arched window, divided into narrow glazed bays.
  const archA = -996.5, archB = -985.5, archY = y + 8.2, archTop = y + 18.3, radius=(archB-archA)/2
  panel('ashlar', archA - 0.35, archB + 0.35, archY - 0.2, archTop + 0.2, 0.11, radius+.2)
  panel('glass', archA, archB, archY, archTop, 0.14, radius)
  for (let i = 1; i < 7; i++) {
    const z = archA + (archB - archA) * i / 7
    const head=archTop-radius+Math.sqrt(radius**2-(z+991)**2)
    panel('gold', z - 0.06, z + 0.06, archY + 0.06, head-.06, 0.17)
  }
  panel('gold', archA + 0.1, archB - 0.1, archY + 2.45, archY + 2.58, 0.18)

  // Three recessed entries, with the taller central portal.
  for (const center of [-982.2, -1000.2]) {
    panel('shade', center - 2.3, center + 2.3, y + .03, y + 7.7, .09, 2.3)
    panel('portal', center - 2.1, center + 2.1, y + .05, y + 6.95, .12, 2.1)
  }
  panel('portal',-995.4,-986.6,y+.02,y+8.5,.23)
  k.face('portal', [1, 0, -.045], [facadeX(-995.4)+.23,y+8.5,-995.4], [facadeX(-986.6)+.23,y+8.5,-986.6], [facadeX(-991)+.23,y+11.8,-991])
  const door = (center: number, width: number, height: number) => {
    panel('ashlar', center - width / 2 - .34, center + width / 2 + .34, y + .05, y + height + .44, .27)
    panel('dark', center - width / 2, center + width / 2, y + .08, y + height, .31)
    panel('gold', center - .045, center + .045, y + .08, y + height - .05, .34)
  }
  door(-982.2,3.0,5.1)
  door(-991.0,4.7,6.3)
  door(-1000.2,3.0,5.1)

  // Broad stone stair with nine full-width risers between the lower square and the church landing.
  const stairZ0=-978.3, stairZ1=-1007.8, count=9, run=.85, nz=Math.ceil((stairZ0-stairZ1)/.4)
  const zs=Array.from({length:nz+1},(_,j)=>stairZ0+(stairZ1-stairZ0)*j/nz)
  const depths=Array.from({length:count},(_,i)=>.1+(count-1-i)*run)
  const levels=zs.map(z=>{
    const x=facadeX(z), toe=ground(x+.1+count*run,z)+.1, landing=churchBase+.18
    let previous=toe
    return depths.map((s,i)=>{
      const nominal=toe+(landing-toe)*(i+1)/count
      const terrain=Math.max(ground(x+s,z),ground(x+s+run/2,z),ground(x+s+run,z))+.08
      return previous=Math.max(nominal,terrain,previous+.045)
    })
  })
  for (let i = 0; i < count; i++) {
    const s=depths[i],t=s+run+.015, at=(z:number,d:number):P2=>[facadeX(z)+d,z]
    const ring=[at(stairZ0,s),at(stairZ0,t),at(stairZ1,t),at(stairZ1,s)]
    const heights=levels.map(row=>row[i])
    const tread=(_x:number,z:number)=>{
      const v=Math.max(0,Math.min(nz-1e-6,(z-stairZ0)/(stairZ1-stairZ0)*nz)), j=Math.floor(v), f=v-j
      return heights[j]*(1-f)+heights[j+1]*f
    }
    const boundary=[...zs.map(z=>at(z,s)),...zs.slice().reverse().map(z=>at(z,t))]
    k.walls('riser',boundary,(x,z)=>ground(x,z)-.2,tread)
    for(let j=0;j<nz;j++) {
      const a=zs[j],b=zs[j+1], p=(z:number,d:number):[number,number,number]=>[facadeX(z)+d,tread(0,z),z]
      k.face('stone',[0,1,0],p(a,s),p(a,t),p(b,t),p(b,s))
    }
    obstacles.push({ring,top:Math.max(...heights),tread})
  }

  const object = k.build({
    brick: paint(0xc58a4e,'stone'), stone: paint(0xdacba9,'stone'), riser:paint(0xa6a29a,'stone'), portal: paint(0xd0beb0,'smooth'),
    roof: paint(0x65594d,'roof'), glass: paint(0x52564a,'smooth'), ashlar:paint(0x967c69), shade:paint(0x6f5848,'smooth'),
    dark: paint(0x322d29,'smooth'), gold: paint(0xb69b77,'smooth'),
  })
  return { object, obstacles }
}

export default { name: 'santa-teresa', replace: ids, build } satisfies Place
