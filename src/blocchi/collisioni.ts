import { clamp, mix, sampleGrid } from '../numeri.ts'
import { riverGround, type Lattice } from '../riverbed.ts'
import { rampGround, underpass } from '../westRamp.ts'
import { deckProfile, deckSurface, type Deck } from '../walk/deck.ts'
import { footway, treadMargin } from '../walk/footway.ts'
import type { Channel, Ground, Point, Wall } from '../geo.ts'

/**
 * What stops the drone and whoever walks, as the build writes it (src/blocchi/impacchetta.ts) and the game reads it: the functions of x and z
 * of the `Solids` of src/citta.ts, within a centimetre, from a file of under a megabyte once gzipped. The file is a tree of columns of
 * bytes, each of one kind of number, ordered so that gzip finds the redundancy: deltas of centimetres, or of decimetres for the terrain and
 * the trunks, along a Hilbert curve for the obstacles. Only the residuals of the terrain are a bit stream. This module imports only what is
 * small and pure: it must stay free of builders, elevation data and three.
 *
 * `ground` and `floor` are the terrain, with and without the water, as the 5 m survey and the rivers make it; `obstacle` is what stops the
 * drone, 1.3 m around; `footway` the height at which a walker stands, or -Infinity where they cannot. The tables, in the order of the file:
 * the outlines of what stops whom, then the holes of their courts, the nodes of the treads, the trunks, the sidewalks and the decks.
 */
/** `prepare` reads what only whoever walks needs. Without it the first question would, in the middle of a flight. */
export type Opened={floor:Ground, obstacle:Ground, footway:Ground, ground:Ground, prepare:()=>void}

export const version=1
/** Tables of obstacles in the order of the file, and what each stops: 1 the drone, 2 whoever walks, 4 whoever climbs steps, 8 the banks. */
export const tables=['plain','overhead','tread','barrier','furniture','posts'] as const
export const stops=[3,1,5,9,2,2]
/** The sections of the file after its description, each a tree of columns. */
export const layout=['terrain','riverbed','water',...tables,'holes','rasters','trunks','pavements','decks'] as const
/** The tables whose rings are alike quadrilaterals. */
export const regular=[false,false,false,true,true,true]
/** Context classes of the residuals of the terrain, from the size of the residuals around. */
const limits=[1,2,3,4,6,8,10,13,17,22,30,40,60,90]
export const contexts=Uint8Array.from({length:1021},(_,m)=>1+limits.filter(l=>m>=l).length)
export const empty=-0x8000
/** Sides of the squares of the indices of the obstacles, of the trunks and of the sidewalks. */
export const squares=[32,8,8]
/** The nodes of a raster hold this where the tread is not defined. */
export const hole=32767
export const kerb=.25

export class Cursor {
  p=0
  constructor(readonly b:Uint8Array) {}
  get done() { return this.p>=this.b.length }
  byte() { return this.b[this.p++] }
  varint() {
    let v=0, s=1, c:number
    while ((c=this.b[this.p++])>127) { v+=(c&127)*s; s*=128 }
    return v+c*s
  }
  zig() { const v=this.varint(); return v%2 ? -(v+1)/2 : v/2 }
}

export function split(bytes:Uint8Array):Uint8Array[] {
  const head=new Cursor(bytes), n=head.varint(), sizes=Array.from({length:n},()=>head.varint())
  let at=head.p
  return sizes.map(size=>bytes.subarray(at,at+=size))
}

export type Grid={x:number,z:number,cols:number,rows:number,step:number}
export type Bounds=[east:number,south:number,side:number]
export type Meta={version:number, grid:Grid, weights:number[], rice:number[], area:[number,number,number,number][], counts:Record<string,number>}

/** A signed number written as two planes, with an overflow column for the rare large ones. */
export class Planes {
  constructor(readonly lo:Cursor, readonly hi:Cursor, readonly overflow:Cursor) {}
  static of(lo:Uint8Array,hi:Uint8Array,overflow:Cursor) { return new Planes(new Cursor(lo),new Cursor(hi),overflow) }
  next() {
    const z=this.lo.byte()|this.hi.byte()<<8, v=z>=65280 ? this.overflow.varint() : z
    return v%2 ? -(v+1)/2 : v/2
  }
}

/** Longest run of ones in a Rice code before the residual is written whole, in `wide` bits. */
export const unary=18, wide=20

/**
 * Heights of the survey: decimetres predicted from the vertices before, each residual in a Rice code (a bit stream, since a stream of bytes
 * costs gzip a seventh more) whose parameter follows the size of the residuals around, and the millimetres by which a few depart from them.
 */
function terrain(grid:Grid,weights:number[],rice:number[],c:Uint8Array[]):Float32Array {
  const {cols,rows}=grid, stride=cols+4, spans=new Cursor(c[0]), bits=c[1]
  const D=new Int16Array(stride*(rows+2)).fill(empty), mag=new Uint8Array(stride*(rows+2)), heights=new Float32Array(cols*rows)
  const gaps=new Cursor(c[2]), values=new Cursor(c[3])
  const [wn,wnw,wne,www,wnn]=weights
  const first:number[]=[], last:number[]=[]
  let c0=0, c1=-1, count=0, next=gaps.done?-1:gaps.varint(), at=0, window=0, held=0
  for (let r=0;r<rows;r++) {
    c0+=spans.zig()
    c1+=spans.zig()
    first.push(c0)
    last.push(c1)
    const base=(r+2)*stride+2
    for (let col=c0;col<=c1;col++) {
      const i=base+col, a=D[i-1], n=D[i-stride], nw=D[i-stride-1], ne=D[i-stride+1], ww=D[i-2], nn=D[i-2*stride]
      let k=0, p:number
      if (a>empty && n>empty && nw>empty && ne>empty && ww>empty && nn>empty) {
        k=contexts[mag[i-1]+mag[i-stride]+mag[i-stride+1]+mag[i-2]]
        p=a+((wn*(n-a)+wnw*(nw-a)+wne*(ne-a)+www*(ww-a)+wnn*(nn-a)+32)>>6)
      } else p=a>empty ? a : n>empty ? n : 0
      while (held<=24) { window|=bits[at++]<<(24-held); held+=8 }
      const ones=Math.clz32(~window)
      let z:number
      if (ones<unary) {
        const low=rice[k]
        window<<=ones+1
        z=(ones<<low)|(low ? window>>>(32-low) : 0)
        window<<=low
        held-=ones+1+low
      } else {
        window<<=unary
        held-=unary
        while (held<=24) { window|=bits[at++]<<(24-held); held+=8 }
        z=window>>>(32-wide)
        window<<=wide
        held-=wide
      }
      const q=(z>>>1)^-(z&1)
      D[i]=p+q
      mag[i]=Math.min(255,Math.abs(q))
      let e=0
      if (count++===next) {
        e=values.zig()
        next=gaps.done?-1:next+1+gaps.varint()
      }
      heights[r*cols+col]=(D[i]*100+e)/1000
    }
  }
  // Beyond the coded region the survey goes on as its nearest point.
  const known=first.map((from,r)=>from<=last[r])
  const nearest=(r:number)=>{ for (let d=0;;d++) { if (r-d>=0 && known[r-d]) return r-d; if (r+d<rows && known[r+d]) return r+d } }
  for (let r=0;r<rows;r++) {
    const s=nearest(r)
    if (s!==r) heights.copyWithin(r*cols,s*cols,s*cols+cols)
    else {
      heights.fill(heights[r*cols+first[r]],r*cols,r*cols+first[r])
      heights.fill(heights[r*cols+last[r]],r*cols+last[r]+1,r*cols+cols)
    }
  }
  return heights
}

/** The vertices of the cells of the banks, once each and in order. */
export function corners(cells:number[],cols:number) {
  const sorted=Int32Array.from(cells.flatMap(i=>[i,i+1,i+cols,i+cols+1])).sort(), list:number[]=[]
  for (const v of sorted) if (v!==list.at(-1)) list.push(v)
  return list
}

/** The cells of the banks, the rivers that shape them and, in millimetres, the points of those rivers that the cells use. */
function riverbed(grid:Grid,c:Uint8Array[]) {
  const {cols,rows}=grid, cells=new Cursor(c[0]), own=new Cursor(c[1]), idx=new Cursor(c[2])
  const banks=new Uint8Array(cols*rows), owner=new Uint8Array(cols*rows), index=new Uint16Array(cols*rows)
  const bank:number[]=[]
  let cell=-1
  while (!cells.done) { cell+=1+cells.varint(); banks[cell]=1; bank.push(cell) }
  let previous=0
  for (const i of corners(bank,cols)) {
    const o=own.varint()
    owner[i]=o
    if (o) index[i]=previous=previous+idx.zig()
  }
  const [head,xs,zs,ys,halves,alongs,sides,faces,tops,shelves]=c.slice(3).map(b=>new Cursor(b))
  const channels:Channel[]=[]
  for (let paths=head.varint();paths>0;paths--) {
    const length=head.varint(), last=head.zig()/1000, path=Object.assign(new Array(length),{weirs:[]}) as Channel
    let x=0, z=0, y=0, half=0, along=0, left=0, leftTop=0, right=0, rightTop=0, shelf=0, end=0
    for (let runs=head.varint();runs>0;runs--) {
      const start=end+head.varint(), n=head.varint()
      end=start+n
      for (let j=start;j<end;j++) {
        x+=xs.zig()
        z+=zs.zig()
        y+=ys.zig()
        half+=halves.zig()
        along+=alongs.zig()
        const s=sides.varint(), walls:[Wall|undefined,Wall|undefined]=[undefined,undefined]
        if (s&1) { left+=faces.zig(); leftTop+=tops.zig(); walls[0]=[left/1000,leftTop/1000]; if (s&4) { shelf+=shelves.zig(); walls[0][2]=shelf/1000 } }
        if (s&2) { right+=faces.zig(); rightTop+=tops.zig(); walls[1]=[right/1000,rightTop/1000]; if (s&8) { shelf+=shelves.zig(); walls[1][2]=shelf/1000 } }
        path[j]={x:x/1000,z:z/1000,y:y/1000,half:half/1000,along:along/1000,walls}
      }
    }
    if (!path[length-1]) path[length-1]={x:0,z:0,y:0,half:0,along:last}
    channels.push(path)
  }
  return {banks,owner,index,channels}
}

/** Where the water stands over the survey, in millimetres. */
function water(grid:Grid,c:Uint8Array[]) {
  const above=new Float32Array(grid.cols*grid.rows), gaps=new Cursor(c[0]), values=new Cursor(c[1])
  let i=-1, value=0
  while (!gaps.done) { i+=1+gaps.varint(); value+=values.zig(); above[i]=value/1000 }
  return above
}

/** The survey of the rivers and the ground made from it. */
export function openSurvey(meta:Meta,sections:Uint8Array[][]) {
  const {grid}=meta, heights=terrain(grid,meta.weights,meta.rice,sections[0])
  const lattice:Lattice={...grid,heights,waterAbove:water(grid,sections[2]),...riverbed(grid,sections[1])}
  const x1=grid.x+(grid.cols-1)*grid.step, z1=grid.z+(grid.rows-1)*grid.step
  const survey=riverGround(lattice,(x,z)=>survey.ground(clamp(x,grid.x,x1),clamp(z,grid.z,z1)),(x,z)=>x>=grid.x && x<=x1 && z>=grid.z && z<=z1)
  const ground=underpass(rampGround(survey.ground)).floor
  return {lattice,survey,ground,floor:((x,z)=>Math.max(ground(x,z),survey.floor(x,z))) as Ground}
}

/**
 * The vertices of the rings of one table. A vertex is written as a delta, or as the distance back to an equal vertex. In a table of `regular`
 * rings, which are quadrilaterals like the others before them, the second and third corners are predicted by the edges of the ring before
 * and the fourth is that of a parallelogram, with its residual.
 */
export function rings(c:Uint8Array[],count:number,regular:boolean) {
  const counts=new Cursor(c[0]), refs=new Cursor(c[1]), overflow=new Cursor(c[6]), first=Planes.of(c[2],c[3],overflow), edge=Planes.of(c[4],c[5],overflow)
  const start=new Int32Array(count+1)
  let xs=new Int32Array(1024), zs=new Int32Array(1024), n=0, ox=0, oz=0, before=0
  for (let o=0;o<count;o++) {
    const size=counts.varint()
    start[o]=n
    if (n+size>xs.length) {
      const grown=new Int32Array(Math.max(xs.length*2,n+size)), other=new Int32Array(grown.length)
      grown.set(xs)
      other.set(zs)
      xs=grown
      zs=other
    }
    for (let i=0;i<size;i++,n++) {
      const back=refs.varint()
      if (back) { xs[n]=xs[n-back]; zs[n]=zs[n-back]; continue }
      const plane=i===0 ? first : edge, dx=plane.next(), dz=plane.next()
      if (i===0) { xs[n]=ox+dx; zs[n]=oz+dz }
      else if (regular && i===3) { xs[n]=xs[n-3]+xs[n-1]-xs[n-2]+dx; zs[n]=zs[n-3]+zs[n-1]-zs[n-2]+dz }
      else if (regular && i<3 && start[o]-before>i) { xs[n]=xs[n-1]+xs[before+i]-xs[before+i-1]+dx; zs[n]=zs[n-1]+zs[before+i]-zs[before+i-1]+dz }
      else { xs[n]=xs[n-1]+dx; zs[n]=zs[n-1]+dz }
    }
    before=start[o]
    ox=xs[before]
    oz=zs[before]
  }
  start[count]=n
  return {start,xs:xs.subarray(0,n),zs:zs.subarray(0,n)}
}

/** The heights of a tread on a grid of nodes `r` metres apart from the corner of the box of the obstacle; `nearest` takes the closest node. */
export type Raster={x:number,z:number,r:number,cols:number,rows:number,nearest:boolean,heights:Float32Array}

/** Height of a raster at a point, or -Infinity where the nodes around it hold none. */
export function rasterAt({x:x0,z:z0,r,cols,rows,nearest,heights}:Raster,x:number,z:number):number {
  const u=clamp((x-x0)/r,0,cols-1), v=clamp((z-z0)/r,0,rows-1)
  if (nearest) {
    const h=heights[Math.round(v)*cols+Math.round(u)]
    return h===h ? h : -Infinity
  }
  const column=Math.min(Math.floor(u),cols-2), row=Math.min(Math.floor(v),rows-2), i=row*cols+column, tx=u-column, tz=v-row
  const h=tx+tz<=1 ? heights[i]*(1-tx-tz)+heights[i+1]*tx+heights[i+cols]*tz
    : heights[i+cols+1]*(tx+tz-1)+heights[i+1]*(1-tz)+heights[i+cols]*(1-tx)
  return h===h ? h : -Infinity
}

/** The grid of the raster of an obstacle, from its box in centimetres and the code: 1, plus 8 for the nearest node, plus the power of two of `r` in 32nds of a metre. */
export function lay(box:number[],code:number) {
  const e=(code-1)&7, nearest=(code-1)>>3===1, r=2**e/32
  const x=box[0]/100, z=box[1]/100
  return {x,z,r,nearest,cols:Math.ceil((box[2]/100-x)/r)+1,rows:Math.ceil((box[3]/100-z)/r)+1}
}

/** Obstacles of all the tables in typed arrays, with an index of the squares that they touch. */
function localGrid(grid:Grid,side:number,bounds?:Bounds) {
  const cols=Math.ceil((grid.cols-1)*grid.step/side)+1, rows=Math.ceil((grid.rows-1)*grid.step/side)+1
  if (!bounds) return {gx:grid.x,gz:grid.z,cols,rows}
  const [x,z,width]=bounds
  const left=Math.max(0,Math.floor((x-grid.x)/side)-1), top=Math.max(0,Math.floor((z-grid.z)/side)-1)
  const right=Math.min(cols,Math.ceil((x+width-grid.x)/side)+1), bottom=Math.min(rows,Math.ceil((z+width-grid.z)/side)+1)
  return {gx:grid.x+left*side,gz:grid.z+top*side,cols:right-left,rows:bottom-top}
}

function obstacles(meta:Meta,sections:Uint8Array[][],bounds?:Bounds) {
  const count=tables.map(t=>meta.counts[t]), total=count.reduce((a,b)=>a+b,0)
  const tops=new Float64Array(total), stop=new Uint8Array(total), box=new Float64Array(4*total), start=new Int32Array(total+1), codes=new Uint8Array(total)
  const parts=tables.map((_,t)=>rings(sections[t],count[t],regular[t])), holes=rings(sections[tables.length],meta.counts.holes,false)
  const offset=parts.reduce((a,p)=>a+p.xs.length,0)
  const X=new Float64Array(offset+holes.xs.length), Z=new Float64Array(X.length)
  for (let i=0;i<holes.xs.length;i++) { X[offset+i]=holes.xs[i]/100; Z[offset+i]=holes.zs[i]/100 }
  const holesOf=new Map<number,[number,number][]>()
  let o=0, n=0, h=0
  tables.forEach((_,t)=>{
    const {xs,zs,start:from}=parts[t], c=sections[t], top=Planes.of(c[7],c[8],new Cursor(c[9])), holeCount=new Cursor(c[10]), code=new Cursor(c[11])
    let previous=0
    for (let i=0;i<count[t];i++,o++) {
      start[o]=n
      let x0=xs[from[i]], z0=zs[from[i]], x1=x0, z1=z0
      for (let k=from[i];k<from[i+1];k++,n++) {
        const x=xs[k], z=zs[k]
        X[n]=x/100
        Z[n]=z/100
        if (x<x0) x0=x
        else if (x>x1) x1=x
        if (z<z0) z0=z
        else if (z>z1) z1=z
      }
      box[4*o]=x0/100
      box[4*o+1]=z0/100
      box[4*o+2]=x1/100
      box[4*o+3]=z1/100
      if (stops[t]&5) tops[o]=(previous+=top.next())/100
      stop[o]=stops[t]
      for (let m=holeCount.varint();m>0;m--,h++) {
        const list=holesOf.get(o) ?? []
        list.push([offset+holes.start[h],offset+holes.start[h+1]])
        holesOf.set(o,list)
      }
      if (t===2) codes[o]=code.varint()
    }
  })
  start[total]=n
  // The nodes of the treads are read when somebody first walks.
  let rasters:(Raster|undefined)[]|undefined
  const read=()=>{
    if (rasters) return rasters
    const found:(Raster|undefined)[]=new Array(total), bytes=sections[tables.length+1][0], escape=new Cursor(sections[tables.length+1][1])
    let at=0
    for (let o=0;o<total;o++) {
      if (!codes[o]) continue
      const grid=lay([0,1,2,3].map(k=>Math.round(box[4*o+k]*100)),codes[o]), {cols,rows}=grid
      const heights=new Float32Array(cols*rows), depth=new Int32Array(heights.length), top=tops[o]
      for (let j=0,q=0;j<rows;j++) for (let k=0;k<cols;k++,q++) {
        let z=bytes[at++]
        if (z===255) z=escape.varint()
        depth[q]=(k>0 && j>0 ? depth[q-1]+depth[q-cols]-depth[q-cols-1] : k>0 ? depth[q-1] : j>0 ? depth[q-cols] : 0)+((z>>>1)^-(z&1))
        heights[q]=depth[q]===hole ? NaN : top-depth[q]/100
      }
      found[o]={...grid,heights}
    }
    return rasters=found
  }
  // The squares of 32 m that the obstacles touch, with the widest margin that is asked of them.
  const side=squares[0], {gx,gz,cols,rows}=localGrid(meta.grid,side,bounds)
  const begin=new Int32Array(cols*rows+1)
  const visit=(each:(i:number,cell:number)=>void)=>{
    for (let i=0;i<total;i++) {
      const a=Math.max(0,Math.floor((box[4*i]-1.3-gx)/side)), b=Math.min(cols-1,Math.floor((box[4*i+2]+1.3-gx)/side))
      const c=Math.max(0,Math.floor((box[4*i+1]-1.3-gz)/side)), d=Math.min(rows-1,Math.floor((box[4*i+3]+1.3-gz)/side))
      for (let v=c;v<=d;v++) for (let u=a;u<=b;u++) each(i,v*cols+u)
    }
  }
  visit((_,cell)=>begin[cell+1]++)
  for (let i=0;i<cols*rows;i++) begin[i+1]+=begin[i]
  const list=new Int32Array(begin[cols*rows]), fill=begin.slice(0,cols*rows)
  visit((i,cell)=>{ list[fill[cell]++]=i })

  function ring(s:number,e:number,x:number,z:number,margin:number) {
    let hit=false
    for (let i=s,j=e-1;i<e;j=i++) {
      const a=X[j], b=Z[j], c=X[i], d=Z[i]
      if ((b>z)!==(d>z) && x < (c-a)*(z-b)/(d-b)+a) hit=!hit
      const u=c-a, v=d-b
      const t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v || 1))
      if ((x-a-t*u)**2+(z-b-t*v)**2<margin**2) return margin>0
    }
    return hit
  }
  /** The highest top among the obstacles of the kinds in `mask` that hold the point or come closer to it than `margin`; for steps, the height of the treads. */
  const highest=(x:number,z:number,mask:number,margin:number,steps=false)=>{
    const u=Math.floor((x-gx)/side), v=Math.floor((z-gz)/side)
    if (u<0 || v<0 || u>=cols || v>=rows) return -Infinity
    const grids=steps ? read() : undefined
    let top=-Infinity
    for (let k=begin[v*cols+u];k<begin[v*cols+u+1];k++) {
      const i=list[k]
      if (!(stop[i]&mask) || x<box[4*i]-margin || x>box[4*i+2]+margin || z<box[4*i+1]-margin || z>box[4*i+3]+margin) continue
      const raster=grids?.[i], y=raster ? rasterAt(raster,x,z) : tops[i]
      if (y>top && ring(start[i],start[i+1],x,z,margin) && !holesOf.get(i)?.some(([s,e])=>ring(s,e,x,z,-margin))) top=y
    }
    return top
  }
  return {highest,read}
}

/** Trunks of the trees: positions in decimetres, and the centimetres by which a few depart from them; heights in half metres, which the width of the trunk follows within a centimetre. */
function trunks(meta:Meta,c:Uint8Array[],bounds?:Bounds) {
  const count=meta.counts.trunks, x=new Float64Array(count), z=new Float64Array(count), height=new Float64Array(count)
  const overflow=new Cursor(c[2]), east=Planes.of(c[0],c[1],overflow), south=Planes.of(c[3],c[4],overflow), heights=new Cursor(c[5]), gaps=new Cursor(c[6]), moves=new Cursor(c[7])
  let tx=0, tz=0, th=0, next=gaps.done?-1:gaps.varint()
  for (let i=0;i<count;i++) {
    tx+=east.next()
    tz+=south.next()
    th+=heights.zig()
    let dx=0, dz=0
    if (i===next) { dx=moves.zig(); dz=moves.zig(); next=gaps.done?-1:next+1+gaps.varint() }
    x[i]=(tx*10+dx)/100
    z[i]=(tz*10+dz)/100
    height[i]=th/2
  }
  const side=squares[1], {gx,gz,cols,rows}=localGrid(meta.grid,side,bounds)
  const begin=new Int32Array(cols*rows+1), where=new Int32Array(count)
  for (let i=0;i<count;i++) { where[i]=Math.floor((z[i]-gz)/side)*cols+Math.floor((x[i]-gx)/side); begin[where[i]+1]++ }
  for (let i=0;i<cols*rows;i++) begin[i+1]+=begin[i]
  const items=new Int32Array(count), fill=begin.slice(0,cols*rows)
  for (let i=0;i<count;i++) items[fill[where[i]]++]=i
  return (px:number,pz:number)=>{
    const u=Math.floor((px-gx)/side), v=Math.floor((pz-gz)/side)
    for (let j=Math.max(0,v-1);j<=Math.min(rows-1,v+1);j++) for (let i=Math.max(0,u-1);i<=Math.min(cols-1,u+1);i++) {
      for (let k=begin[j*cols+i];k<begin[j*cols+i+1];k++) {
        const t=items[k]
        if ((px-x[t])**2+(pz-z[t])**2<(.29+.024*height[t])**2) return true
      }
    }
    return false
  }
}

/** The strips of the sidewalks: the kerb, the inner edge of the kerbstone and the edge towards the houses of sections that follow one another. */
function pavements(meta:Meta,heights:Float32Array,c:Uint8Array[],bounds?:Bounds):Ground {
  const count=meta.counts.sections, relief=sampleGrid(heights,meta.grid)
  const lengths=new Cursor(c[0]), shift=new Cursor(c[3]), widen=new Cursor(c[8])
  const kx=Planes.of(c[1],c[2],shift), kz=Planes.of(c[4],c[5],shift), wx=Planes.of(c[6],c[7],widen), wz=Planes.of(c[9],c[10],widen)
  const dy=[new Cursor(c[11]),new Cursor(c[12]),new Cursor(c[13])]
  const K=new Float64Array(2*count), C=new Float64Array(2*count), B=new Float64Array(2*count), Y=new Float64Array(3*count), joined=new Uint8Array(count)
  let x=0, z=0, w0=0, w1=0, i=0
  while (i<count) {
    for (let n=lengths.varint(), j=0;j<n;j++,i++) {
      x+=kx.next()
      z+=kz.next()
      w0+=wx.next()
      w1+=wz.next()
      joined[i]=j>0 ? 1 : 0
      const ax=x/100, az=z/100, bx=(x+w0)/100, bz=(z+w1)/100, t=Math.min(kerb/Math.hypot(bx-ax,bz-az),.5), cx=mix(ax,bx,t), cz=mix(az,bz,t)
      K[2*i]=ax; K[2*i+1]=az
      C[2*i]=cx; C[2*i+1]=cz
      B[2*i]=bx; B[2*i+1]=bz
      Y[3*i]=relief(ax,az)+dy[0].zig()/100
      Y[3*i+1]=relief(cx,cz)+dy[1].zig()/100
      Y[3*i+2]=relief(bx,bz)+dy[2].zig()/100
    }
  }
  const side=squares[2], {gx,gz,cols,rows}=localGrid(meta.grid,side,bounds)
  const begin=new Int32Array(cols*rows+1)
  const visit=(each:(i:number,cell:number)=>void)=>{
    for (let i=1;i<count;i++) {
      if (!joined[i]) continue
      const a=Math.floor((Math.min(K[2*i-2],C[2*i-2],B[2*i-2],K[2*i],C[2*i],B[2*i])-gx)/side), b=Math.floor((Math.max(K[2*i-2],C[2*i-2],B[2*i-2],K[2*i],C[2*i],B[2*i])-gx)/side)
      const c=Math.floor((Math.min(K[2*i-1],C[2*i-1],B[2*i-1],K[2*i+1],C[2*i+1],B[2*i+1])-gz)/side), d=Math.floor((Math.max(K[2*i-1],C[2*i-1],B[2*i-1],K[2*i+1],C[2*i+1],B[2*i+1])-gz)/side)
      for (let v=Math.max(0,c);v<=Math.min(rows-1,d);v++)
        for (let u=Math.max(0,a);u<=Math.min(cols-1,b);u++) each(i,v*cols+u)
    }
  }
  visit((_,cell)=>begin[cell+1]++)
  for (let i=0;i<cols*rows;i++) begin[i+1]+=begin[i]
  const items=new Int32Array(begin[cols*rows]), fill=begin.slice(0,cols*rows)
  visit((i,cell)=>{ items[fill[cell]++]=i })
  const triangle=(x:number,z:number,ax:number,ay:number,az:number,bx:number,by:number,bz:number,cx:number,cy:number,cz:number)=>{
    const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz)
    if (!det) return -Infinity
    const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det, v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det
    return u>=-1e-6 && v>=-1e-6 && u+v<=1+1e-6 ? u*ay+v*by+(1-u-v)*cy : -Infinity
  }
  return (x,z)=>{
    const u=Math.floor((x-gx)/side), v=Math.floor((z-gz)/side)
    if (u<0 || v<0 || u>=cols || v>=rows) return -Infinity
    let top=-Infinity
    for (let k=begin[v*cols+u];k<begin[v*cols+u+1];k++) {
      const b=items[k], a=b-1
      top=Math.max(top,
        triangle(x,z,K[2*a],Y[3*a],K[2*a+1],C[2*a],Y[3*a+1],C[2*a+1],K[2*b],Y[3*b],K[2*b+1]),
        triangle(x,z,K[2*b],Y[3*b],K[2*b+1],C[2*a],Y[3*a+1],C[2*a+1],C[2*b],Y[3*b+1],C[2*b+1]),
        triangle(x,z,C[2*a],Y[3*a+1],C[2*a+1],B[2*a],Y[3*a+2],B[2*a+1],C[2*b],Y[3*b+1],C[2*b+1]),
        triangle(x,z,C[2*b],Y[3*b+1],C[2*b+1],B[2*a],Y[3*a+2],B[2*a+1],B[2*b],Y[3*b+2],B[2*b+1]))
    }
    return top
  }
}

/** Decks of the bridges that can be walked: axis and sizes in centimetres, the profile as a few points in millimetres. */
function decks(c:Uint8Array[]):Deck[] {
  const d=new Cursor(c[0]), result:Deck[]=[]
  for (let n=d.varint();n>0;n--) {
    const axis:Point[]=[]
    let x=0, z=0
    for (let m=d.varint();m>0;m--) { x+=d.zig(); z+=d.zig(); axis.push([x/100,z/100]) }
    const [w,start,end,ya,yb,ha,hb]=Array.from({length:7},()=>d.zig()/100)
    const knots:Point[]=[]
    let s=0, h=0
    for (let m=d.varint();m>0;m--) { s+=d.zig(); h+=d.zig(); knots.push([s/1000,h/1000]) }
    let length=0
    for (let i=1;i<axis.length;i++) length+=Math.hypot(axis[i][0]-axis[i-1][0],axis[i][1]-axis[i-1][1])
    result.push({axis,w,length,start,end,ya,yb,ha,hb,profile:deckProfile(knots)})
  }
  return result
}

/** What is built when somebody first walks: the trunks, the sidewalks and the decks of the bridges. */
const once=<T>(make:()=>T)=>{ let value:T|undefined; return ()=>value ??= make() }

function sectionsOf(bytes:Uint8Array) {
  const [head,...sections]=split(bytes), meta=JSON.parse(new TextDecoder().decode(head)) as Meta
  if (meta.version!==version) throw new Error('Collisioni scritte in un altro formato: '+meta.version)
  return {meta,parts:sections.map(split)}
}

function surface(meta:Meta,parts:Uint8Array[][],survey:ReturnType<typeof openSurvey>,deck:Ground,bounds?:Bounds):Opened {
  const {ground,floor,lattice}=survey
  const obstacleParts=tables.length+2, {highest,read}=obstacles(meta,parts.slice(0,obstacleParts),bounds)
  const [treeParts,pavementParts]=parts.slice(obstacleParts)
  const walking=once(()=>({trunk:trunks(meta,treeParts,bounds),sidewalk:pavements(meta,lattice.heights,pavementParts,bounds)}))
  const inside=(x:number,z:number)=>meta.area.some(([px,pz,w,d])=>Math.min(w/2-Math.abs(x-px),d/2-Math.abs(z-pz))>=0)
  return {ground,floor,prepare:()=>{ walking(); read() },obstacle:(x,z)=>highest(x,z,1,1.3),
    footway:footway({inside,blocked:(x,z)=>highest(x,z,2,.45),deck,floor,ground,banks:(x,z)=>highest(x,z,8,.35),
      trunk:(x,z)=>walking().trunk(x,z),steps:(x,z)=>highest(x,z,4,treadMargin,true),sidewalk:(x,z)=>walking().sidewalk(x,z)})}
}

export function openSolids(bytes:Uint8Array):Opened {
  const {meta,parts}=sectionsOf(bytes)
  return surface(meta,parts.slice(3),openSurvey(meta,parts.slice(0,3)),deckSurface(decks(parts.at(-1)!)))
}

export function openRelief(bytes:Uint8Array) {
  const {meta,parts}=sectionsOf(bytes), survey=openSurvey(meta,parts), deck=deckSurface(decks(parts[3]))
  return {
    floor:survey.floor,
    open(bytes:Uint8Array,bounds:Bounds) {
      const [head,...local]=split(bytes)
      const counts=JSON.parse(new TextDecoder().decode(head)) as Meta['counts']
      return surface({...meta,counts},local.map(split),survey,deck,bounds)
    }
  }
}
