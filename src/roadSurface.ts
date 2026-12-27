import * as THREE from 'three'
import { cityTile } from './areas.ts'
import { clamp, dist, type Network, type Point } from './geo.ts'
import { surface } from './materials.ts'
import { roadShader } from './roadShader.ts'

type Road=Network['roads'][number]
// The shader groups the non-motorised paths together from 'paving' onwards.
const roadKinds=['base','service','street','roundabout','single','avenue','motorway','magna','umberto','stadi',
  'paving','steps','mancini'] as const
export type RoadKind=typeof roadKinds[number]
export type Markings={styles:RoadKind[],crossings:[index:number,distance:number][]}

const cell=16, rowSize=1024
const west=cityTile.x-cityTile.width/2, north=cityTile.z-cityTile.depth/2
const columns=Math.ceil(cityTile.width/cell), rows=Math.ceil(cityTile.depth/cell)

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

function lookup(data:Float32Array,channels:1|4) {
  const format=channels===1?THREE.RedFormat:THREE.RGBAFormat
  const map=new THREE.DataTexture(data,rowSize,data.length/(rowSize*channels),format,THREE.FloatType)
  map.needsUpdate=true
  return map
}

// A cell lists all intersecting segments, including the verges. Distances are
// evaluated on the terrain itself so the markings stay flush even on a steep bend.
export function roadSurface(roads:Road[],{styles,crossings}:Markings) {
  if (roads.length!==styles.length || styles.some(kind=>!roadKinds.includes(kind)))
    throw new Error('Dati stradali incompleti')
  const kinds=new Map<Road,RoadKind>()
  const marks:number[][]=[]
  for (const [i,s] of crossings) (marks[i]??=[]).push(s)
  const cells:number[][]=new Array(columns*rows)
  const data:number[]=[], owners:Road[]=[]
  function insert(road:Road,style:RoadKind,x:number,z:number,dx:number,dz:number,length:number,half:number,along:number) {
    const kind=roadKinds.indexOf(length?style:'base')
    const index=data.length/4
    owners.push(road)
    data.push(x,z,dx,dz,length,half,kind,along)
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
    const kind=styles[i]
    kinds.set(road,kind)
    if (kind==='base') continue
    const half=kind==='mancini'?1.35:road[1]/2
    for (const {x,z,dx,dz,length,along,crossings} of roadSpans(road,marks[i])) {
      insert(road,kind,x,z,dx,dz,length,half,along)
      for (const t of crossings) insert(road,kind,x+dx*t,z+dz*t,dx,dz,0,half,0)
    }
  }

  // Offsets and segment indices share one table. Floats here are exact integer texel addresses.
  const table=(n:number,channels=1)=>new Float32Array(rowSize*Math.max(1,Math.ceil(n/(rowSize*channels)))*channels)
  const offsets=table(cells.length+1+cells.reduce((sum,c)=>sum+c.length,0))
  const segments=table(data.length,4)
  segments.set(data)
  let cursor=cells.length+1
  for (let i=0;i<cells.length;i++) {
    offsets[i]=cursor
    if (!cells[i]) continue
    offsets.set(cells[i],cursor)
    cursor+=cells[i].length
  }
  offsets[cells.length]=cursor
  function clear(road:Road,[x,z]:Point,gap:number) {
    const col=Math.floor((x-west)/cell), row=Math.floor((z-north)/cell)
    if (col<0 || col>=columns || row<0 || row>=rows) return false
    const bucket=row*columns+col
    for (let j=offsets[bucket];j<offsets[bucket+1];j++) {
      const i=offsets[j]*4, length=segments[i+4], half=segments[i+5]
      if (length && owners[i/8]===road) continue
      const u=x-segments[i], v=z-segments[i+1], dx=segments[i+2], dz=segments[i+3]
      const s=u*dx+v*dz, t=clamp(s,0,length)
      if (!length) {
        if (Math.abs(s)<1.6+gap && Math.abs(dx*v-dz*u)<half+gap) return false
      } else if ((u-dx*t)**2+(v-dz*t)**2<(half+gap)**2) return false
    }
    return true
  }
  return {
    clear,kinds,
    uniforms:{
      streetIndex:{value:lookup(offsets,1)}, streetData:{value:lookup(segments,4)},
      asphaltMap:{value:surface('asphalt')}
    },
    shader:roadKinds.map((name,i)=>`const int road_${name} = ${i};`).join('\n')+`
      const int streetStride=${rowSize};
      const ivec2 streetGrid=ivec2(${columns},${rows});
      const vec2 streetOrigin=vec2(${west}.,${north}.);
      const float streetCell=${cell}.;
      `+roadShader
  }
}
