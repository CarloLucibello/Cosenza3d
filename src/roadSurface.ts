import { classTile, contains } from './areas.ts'
import type { GroundKind } from './classi.ts'
import { clamp, dist, type Ground, type Network, type Point } from './geo.ts'
import { pavingBounds, pavingRecord, type Paving } from './piazzali.ts'
import { cell, columns, marginStep, north, roadKindBits, roadKinds, rows, rowSize, west } from './roadShader.ts'

/** Axis of the row from the first separator to the last. */
export type StallRow={x:number,z:number,dx:number,dz:number,length:number,half:number,pitch:number}

type Road=Network['roads'][number]
export type RoadKind=typeof roadKinds[number]
export type Markings={styles:RoadKind[],crossings:[index:number,distance:number][],surfaces?:[index:number,surface:RoadKind][]}
type Roadside={surface?: (x:number,z:number)=>GroundKind,sidewalk:Ground,ground?:Ground}

const record=8
const paved=(kind:GroundKind|undefined)=>kind==='asfalto' || kind==='lastre' || kind==='cemento'

// Where a winding road crosses a bank on the 5 m grid, pull the edge back from the steep part, in decimetres.
function setback(ground:Ground,x:number,z:number,nx:number,nz:number,half:number) {
  // Sample a strip, so a diagonal of the triangulation cannot make the painted edge jump sideways.
  const at=(d:number)=>{
    const u=x+nx*d, v=z+nz*d
    return .5*ground(u,v)+.25*(ground(u+nz*1.6,v-nx*1.6)+ground(u-nz*1.6,v+nx*1.6))
  }
  let cut=0
  for (let d=half;d>=.3*half;d-=.5) {
    const grade=Math.abs(at(d+.5)-at(d-.5))
    cut=Math.max(cut,(half-d+.5)*clamp((grade-.24)/.28,0,1))
  }
  return Math.round(10*Math.min(cut,half*.7,6.3))
}

// The raised pavement is already a mesh. A paved yard must meet the road at grade.
function verge({surface,sidewalk}:Roadside,x:number,z:number,nx:number,nz:number,half:number) {
  for (const gap of [-.08,.22,.52,.78])
    if (Number.isFinite(sidewalk(x+nx*(half+gap),z+nz*(half+gap)))) return 3
  if (!surface) return 0
  const near=surface(x+nx*(half+1.05),z+nz*(half+1.05))
  const middle=surface(x+nx*(half+2.05),z+nz*(half+2.05))
  const far=surface(x+nx*(half+3.05),z+nz*(half+3.05))
  if (near==='ignoto' || (middle==='ignoto' && far==='ignoto')) return 2
  if (near==='asfalto' && (middle==='asfalto' || far==='asfalto')) return 1
  return near==='lastre' || near==='cemento' || (paved(near) && paved(middle)) ? 2 : 0
}

export function* roadSpans([path]:Road,marks:number[]=[]) {
  let along=0, next=0
  for (let i=1;i<path.length;i++) {
    const [x,z]=path[i-1], [ex,ez]=path[i], length=dist(path[i-1],path[i])
    if (!length) continue
    const dx=(ex-x)/length, dz=(ez-z)/length
    const crossings:number[]=[]
    while (next<marks.length && marks[next]<=along+length+.005)
      crossings.push(clamp(marks[next++]-along,0,length))
    yield {x,z,dx,dz,length,along,crossings}
    along+=length
  }
}

// A cell lists all intersecting segments, including the verges. Distances are
// evaluated on the terrain itself so the markings stay flush even on a steep bend.
export function roadSurface(roads:Road[],{styles,crossings,surfaces=[]}:Markings,roadside?:Roadside,paving:Paving[]=[]) {
  if (roads.length!==styles.length || styles.some(kind=>!roadKinds.includes(kind)))
    throw new Error('Dati stradali incompleti')
  // What a street is made of changes how it is drawn, not what stands along it: `kinds` keeps the style.
  const kinds=new Map<Road,RoadKind>(), stone=new Map(surfaces)
  const marks:number[][]=[]
  for (const [i,s] of crossings) (marks[i]??=[]).push(s)
  const cells:number[][]=new Array(columns*rows)
  const data:number[]=[], margins:number[]=[], addresses:number[]=[], owners:(Road|undefined)[]=[]
  function insert(road:Road|undefined,style:RoadKind,x:number,z:number,dx:number,dz:number,length:number,half:number,along:number,
      profile=0) {
    const kind=road?roadKinds.indexOf(length?style:'base'):-1
    const index=data.length/4
    owners.push(road)
    data.push(Math.fround(x),Math.fround(z),Math.fround(dx),Math.fround(dz),Math.fround(length),Math.fround(half),kind+(profile<<roadKindBits),along)
    if (profile>=16) addresses.push(index*4+6)
    const reach=length?half+(style==='magna'?5:2.5):Math.hypot(half+2.5,1.6+2.5)
    const endX=x+dx*length, endZ=z+dz*length
    const x0=Math.max(0,Math.floor((Math.min(x,endX)-reach-west)/cell))
    const z0=Math.max(0,Math.floor((Math.min(z,endZ)-reach-north)/cell))
    const x1=Math.min(columns-1,Math.floor((Math.max(x,endX)+reach-west)/cell))
    const z1=Math.min(rows-1,Math.floor((Math.max(z,endZ)+reach-north)/cell))
    for (let j=z0;j<=z1;j++) for (let i=x0;i<=x1;i++) {
      const u=west+(i+.5)*cell-x, v=north+(j+.5)*cell-z
      const t=clamp(u*dx+v*dz,0,length)
      if ((u-dx*t)**2+(v-dz*t)**2<=(reach+cell*Math.SQRT1_2)**2) (cells[j*columns+i]??=[]).push(index)
    }
  }
  for (const [i,road] of roads.entries()) {
    kinds.set(road,styles[i])
    const kind=stone.get(i) ?? styles[i]
    if (kind==='base') continue
    const half=kind==='mancini'?1.35:road[1]/2
    const spans=[...roadSpans(road,marks[i])]
    const useMargin=roadside && roadKinds.indexOf(kind)<roadKinds.indexOf('bus') && kind!=='motorway'
    for (const [j,{x,z,dx,dz,length,along,crossings}] of spans.entries()) {
      const start=margins.length, steps=useMargin?Math.ceil(Math.fround(length)/marginStep):0
      if (roadside && steps) for (let k=0;k<=steps;k++) {
        // Both segments use the bisector at a shared vertex.
        const adjacent=k===0?spans[j-1]:k===steps?spans[j+1]:undefined
        const tx=dx+(adjacent?.dx??0), tz=dz+(adjacent?.dz??0), norm=Math.hypot(tx,tz)
        const nx=norm>1e-5?-tz/norm:-dz, nz=norm>1e-5?tx/norm:dx
        const d=length*k/steps, sx=x+dx*d, sz=z+dz*d
        const left=verge(roadside,sx,sz,-nx,-nz,half), right=verge(roadside,sx,sz,nx,nz,half)
        let pair=left | right<<2
        if (roadside.ground && !contains(classTile,sx,sz) && (kind==='street' || kind==='avenue' || kind==='single' || kind==='service')) {
          if (left!==3) pair|=setback(roadside.ground,sx,sz,-nx,-nz,half)<<4
          if (right!==3) pair|=setback(roadside.ground,sx,sz,nx,nz,half)<<10
        }
        margins.push(pair)
      }
      const constant=(!steps || margins[start]<16) && margins.slice(start).every(sample=>sample===margins[start])
      const profile=steps?(constant?margins[start]:start+16):0
      if (constant) margins.length=start
      insert(road,kind,x,z,dx,dz,length,half,along,profile)
      for (const t of crossings) insert(road,kind,x+dx*t,z+dz*t,dx,dz,0,half,0)
    }
  }

  function addParking(parking:StallRow[]) {
    for (const {x,z,dx,dz,length,half,pitch} of parking) insert(undefined,'base',x,z,dx,dz,length,half,pitch)
  }
  function clear(road:Road|undefined,[x,z]:Point,gap:number,avoidParking=false) {
    const col=Math.floor((x-west)/cell), row=Math.floor((z-north)/cell)
    if (col<0 || col>=columns || row<0 || row>=rows) return false
    const bucket=row*columns+col
    for (const index of cells[bucket]??[]) {
      const i=index*4, length=data[i+4], half=data[i+5]
      if (road && length && owners[i/record]===road) continue
      const u=x-data[i], v=z-data[i+1], dx=data[i+2], dz=data[i+3]
      const s=u*dx+v*dz, t=clamp(s,0,length)
      if (data[i+6]<0) {
        if (avoidParking && s>-gap && s<length+gap && Math.abs(dx*v-dz*u)<half+gap) return false
      } else if (!length) {
        if (Math.abs(s)<1.6+gap && Math.abs(dx*v-dz*u)<half+gap) return false
      } else if ((u-dx*t)**2+(v-dz*t)**2<(half+gap)**2) return false
    }
    return true
  }
  // Offsets and record indices share one table. Negative entries are paving, drawn before road markings.
  return {clear,kinds,stone:new Set([...stone.keys()].map(i=>roads[i])),addParking,get tables() {
    const table=(n:number,channels=1)=>new Float32Array(rowSize*Math.max(1,Math.ceil(n/(rowSize*channels)))*channels)
    const firstPaving=Math.ceil((data.length+margins.length)/4), pavingData:number[]=[], courts:number[][]=[]
    for (const piece of paving) {
      const bounds=pavingBounds(piece), [left,top,right,bottom]=bounds
      const x0=Math.max(0,Math.floor((left-1-west)/cell)), x1=Math.min(columns-1,Math.floor((right+1-west)/cell))
      const z0=Math.max(0,Math.floor((top-1-north)/cell)), z1=Math.min(rows-1,Math.floor((bottom+1-north)/cell))
      for (let j=z0;j<=z1;j++) {
        const address=-1-firstPaving-pavingData.length/4
        pavingData.push(...pavingRecord(piece,bounds,north+j*cell-1,north+(j+1)*cell+1))
        for (let i=x0;i<=x1;i++) (courts[j*columns+i]??=[]).push(address)
      }
    }
    const offsets=table(cells.length+1+cells.reduce((sum,c)=>sum+c.length,0)+courts.reduce((sum,c)=>sum+c.length,0))
    // Above the road kind: a constant pair of verges, or the address of the variable profile past the records.
    if (data.length+margins.length+16>=2**(24-roadKindBits)) throw new Error('Profili stradali oltre la precisione della tabella')
    const segments=table(paving.length?firstPaving*4+pavingData.length:data.length+margins.length,4)
    segments.set(data)
    segments.set(margins,data.length)
    if (paving.length) segments.set(pavingData,firstPaving*4)
    for (const i of addresses) segments[i]+=data.length<<roadKindBits
    let cursor=cells.length+1
    for (let i=0;i<cells.length;i++) {
      offsets[i]=cursor
      for (const list of [courts[i],cells[i]]) if (list) {
        offsets.set(list,cursor)
        cursor+=list.length
      }
    }
    offsets[cells.length]=cursor
    return {offsets,segments}
  }}
}
