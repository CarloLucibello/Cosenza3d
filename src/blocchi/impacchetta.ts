import type { Solids } from '../citta.ts'
import { city, contains, type Area } from '../areas.ts'
import { deckPlans } from '../impalcati.ts'
import type { Channel, Obstacle, Point } from '../geo.ts'
import { sampleGrid } from '../numeri.ts'
import type { Lattice } from '../riverbed.ts'
import { contexts, corners, empty, hole, kerb, layout, lay, openSurvey, rasterAt, regular, stops, tables, unary, version, wide, type Grid, type Meta, type Raster } from './collisioni.ts'
import { corner, square, type Region } from './settore.ts'

/** Writes a number sequence as bytes. */
export class Bytes {
  a:number[]=[]
  get length() { return this.a.length }
  byte(v:number) { this.a.push(v) }
  varint(v:number) {
    while (v>127) { this.a.push((v%128)|128); v=Math.floor(v/128) }
    this.a.push(v)
  }
  zig(v:number) { this.varint(v<0 ? -2*v-1 : 2*v) }
  get bytes() { return Uint8Array.from(this.a) }
}

/** Writes a signed number as two planes, with an overflow column for the rare large ones. */
function planes(lo:Bytes,hi:Bytes,overflow:Bytes,v:number) {
  const z=v<0 ? -2*v-1 : 2*v
  if (z>=65280) { lo.byte(255); hi.byte(255); overflow.varint(z) }
  else { lo.byte(z&255); hi.byte(z>>8) }
}

export function join(columns:Uint8Array[]):Uint8Array {
  const head=new Bytes()
  head.varint(columns.length)
  for (const c of columns) head.varint(c.length)
  const out=new Uint8Array(head.length+columns.reduce((n,c)=>n+c.length,0))
  out.set(head.bytes)
  let at=head.length
  for (const c of columns) { out.set(c,at); at+=c.length }
  return out
}

/** Row by row, the first and the last vertex coded of the lattice: the play area with a margin. */
export function spans(grid:Grid,area:Area,margin:number):[number,number][] {
  const parts=area.parts ?? [area]
  return Array.from({length:grid.rows},(_,r)=>{
    const z=grid.z+r*grid.step
    let from=Infinity, to=-Infinity
    for (const p of parts) {
      if (Math.abs(z-p.z)>p.depth/2+margin) continue
      from=Math.min(from,Math.ceil((p.x-p.width/2-margin-grid.x)/grid.step))
      to=Math.max(to,Math.floor((p.x+p.width/2+margin-grid.x)/grid.step))
    }
    return from>to ? [0,-1] : [Math.max(0,from),Math.min(grid.cols-1,to)]
  })
}

/** The weights, in 64ths, with which the neighbours of a vertex predict it, as least squares gives them on the vertices coded. */
function fit(D:Int32Array,grid:Grid,rows:[number,number][]) {
  const {cols}=grid, K=5, offsets=[-cols,-cols-1,-cols+1,-2,-2*cols]
  const A=Array.from({length:K},()=>new Array(K).fill(0)), b=new Array(K).fill(0)
  for (let r=2;r<grid.rows;r+=2) for (let c=Math.max(rows[r][0],2);c<=Math.min(rows[r][1],cols-3);c+=2) {
    const i=r*cols+c, a=D[i-1], v=offsets.map(o=>D[i+o])
    if (a===empty || v.some(x=>x===empty)) continue
    const d=v.map(x=>x-a), y=D[i]-a
    for (let j=0;j<K;j++) { b[j]+=d[j]*y; for (let k=0;k<K;k++) A[j][k]+=d[j]*d[k] }
  }
  for (let i=0;i<K;i++) {
    let p=i
    for (let j=i+1;j<K;j++) if (Math.abs(A[j][i])>Math.abs(A[p][i])) p=j
    ;[A[i],A[p]]=[A[p],A[i]]
    ;[b[i],b[p]]=[b[p],b[i]]
    for (let j=i+1;j<K;j++) {
      const f=A[j][i]/A[i][i]
      for (let k=i;k<K;k++) A[j][k]-=f*A[i][k]
      b[j]-=f*b[i]
    }
  }
  const w=new Array(K).fill(0)
  for (let i=K-1;i>=0;i--) {
    let s=b[i]
    for (let j=i+1;j<K;j++) s-=A[i][j]*w[j]
    w[i]=s/A[i][i]
  }
  return w.map(x=>Math.round(x*64))
}

/** Writes bits. */
class Bits {
  a:number[]=[]
  private acc=0
  private held=0
  put(value:number,count:number) {
    for (let i=count-1;i>=0;i--) {
      this.acc=(this.acc<<1)|((value>>>i)&1)
      if (++this.held===8) { this.a.push(this.acc); this.acc=0; this.held=0 }
    }
  }
  get bytes() { return Uint8Array.from(this.held ? [...this.a,this.acc<<(8-this.held)] : this.a) }
}

/** Heights of the lattice: the Rice codes of the residuals, the vertices where the millimetres depart from the decimetres, and the spans of the coded rows. */
export function terrain(lattice:Lattice,range:[number,number][]) {
  const {cols,rows,heights}=lattice, stride=cols+4
  const D=new Int16Array(stride*(rows+2)).fill(empty), mag=new Uint8Array(stride*(rows+2))
  const plain=new Int32Array(cols*rows).fill(empty)
  for (let r=0;r<rows;r++) for (let c=range[r][0];c<=range[r][1];c++) plain[r*cols+c]=Math.round(heights[r*cols+c]*10)
  const weights=fit(plain,lattice,range), [wn,wnw,wne,www,wnn]=weights
  const gaps=new Bytes(), values=new Bytes(), span=new Bytes(), classes:number[]=[], codes:number[]=[]
  let c0=0, c1=-1, count=0, last=-1
  for (let r=0;r<rows;r++) {
    const [from,to]=range[r]
    span.zig(from-c0)
    span.zig(to-c1)
    c0=from
    c1=to
    const base=(r+2)*stride+2
    for (let col=from;col<=to;col++,count++) {
      const i=base+col, a=D[i-1], n=D[i-stride], nw=D[i-stride-1], ne=D[i-stride+1], ww=D[i-2], nn=D[i-2*stride]
      let k=0, p:number
      if (a>empty && n>empty && nw>empty && ne>empty && ww>empty && nn>empty) {
        k=contexts[mag[i-1]+mag[i-stride]+mag[i-stride+1]+mag[i-2]]
        p=a+((wn*(n-a)+wnw*(nw-a)+wne*(ne-a)+www*(ww-a)+wnn*(nn-a)+32)>>6)
      } else p=a>empty ? a : n>empty ? n : 0
      const h=heights[r*cols+col], d=Math.round(h*10), q=d-p
      if (Math.abs(d)>30000) throw new Error('Quota fuori scala: '+h)
      classes.push(k)
      codes.push(q<0 ? -2*q-1 : 2*q)
      D[i]=d
      mag[i]=Math.min(255,Math.abs(q))
      const e=Math.round(h*1000)-100*d
      if (e) { gaps.varint(count-last-1); values.zig(e); last=count }
    }
  }
  // The parameter of each class that makes its codes shortest.
  const size=(z:number,low:number)=>(z>>low)<unary ? (z>>low)+1+low : unary+wide
  const cost=Array.from({length:16},()=>new Array(8).fill(0))
  codes.forEach((z,i)=>{ for (let low=0;low<8;low++) cost[classes[i]][low]+=size(z,low) })
  const rice=cost.map(list=>list.indexOf(Math.min(...list)))
  const out=new Bits()
  codes.forEach((z,i)=>{
    const low=rice[classes[i]], ones=z>>low
    if (ones<unary) {
      out.put(2**(ones+1)-2,ones+1)
      out.put(z&((1<<low)-1),low)
    } else {
      out.put(2**unary-1,unary)
      out.put(z,wide)
    }
  })
  return {weights,rice,columns:[span.bytes,out.bytes,gaps.bytes,values.bytes]}
}

/** Cells of the banks, closest river of the vertices around them, and the points of the rivers that are within reach of the cells. */
export function riverbed(lattice:Lattice) {
  const {cols,banks,owner,index,channels}=lattice
  const cells=new Bytes(), own=new Bytes(), idx=new Bytes()
  let last=-1
  for (let i=0;i<banks.length;i++) if (banks[i]) { cells.varint(i-last-1); last=i }
  const need=channels.map(path=>new Uint8Array(path.length))
  let previous=0
  for (const i of corners(Array.from(banks.keys()).filter(i=>banks[i]),cols)) {
    own.varint(owner[i])
    if (!owner[i]) continue
    idx.zig(index[i]-previous)
    previous=index[i]
    const path=channels[owner[i]-1]
    for (let j=Math.max(0,index[i]-5);j<=Math.min(path.length-1,index[i]+5);j++) need[owner[i]-1][j]=1
  }
  const [head,xs,zs,ys,halves,alongs,sides,faces,tops,shelves]=Array.from({length:10},()=>new Bytes())
  head.varint(channels.length)
  const mm=(v:number)=>Math.round(v*1000)
  channels.forEach((path:Channel,p)=>{
    head.varint(path.length)
    const along=path.at(-1)!.along
    head.zig(along===0 ? 0 : mm(along)||1)
    const runs:[number,number][]=[]
    for (let j=0;j<path.length;j++) if (need[p][j]) {
      if (runs.length && runs.at(-1)![0]+runs.at(-1)![1]===j) runs.at(-1)![1]++
      else runs.push([j,1])
    }
    head.varint(runs.length)
    let end=0, x=0, z=0, y=0, half=0, al=0, left=0, leftTop=0, right=0, rightTop=0, shelf=0
    for (const [from,n] of runs) {
      head.varint(from-end)
      head.varint(n)
      end=from+n
      for (let j=from;j<from+n;j++) {
        const q=path[j]
        xs.zig(mm(q.x)-x); x=mm(q.x)
        zs.zig(mm(q.z)-z); z=mm(q.z)
        ys.zig(mm(q.y)-y); y=mm(q.y)
        halves.zig(mm(q.half)-half); half=mm(q.half)
        alongs.zig(mm(q.along)-al); al=mm(q.along)
        const [l,r]=q.walls ?? [undefined,undefined]
        // Bits 4 and 8: the wall has a shelf at its foot, whose height is in a column of its own.
        sides.varint((l?1:0)|(r?2:0)|(l?.[2]!==undefined?4:0)|(r?.[2]!==undefined?8:0))
        if (l) { faces.zig(mm(l[0])-left); left=mm(l[0]); tops.zig(mm(l[1])-leftTop); leftTop=mm(l[1]); if (l[2]!==undefined) { shelves.zig(mm(l[2])-shelf); shelf=mm(l[2]) } }
        if (r) { faces.zig(mm(r[0])-right); right=mm(r[0]); tops.zig(mm(r[1])-rightTop); rightTop=mm(r[1]); if (r[2]!==undefined) { shelves.zig(mm(r[2])-shelf); shelf=mm(r[2]) } }
      }
    }
  })
  return [cells,own,idx,head,xs,zs,ys,halves,alongs,sides,faces,tops,shelves].map(b=>b.bytes)
}

/** Vertices where the water stands over the survey. */
export function water(lattice:Lattice) {
  const gaps=new Bytes(), values=new Bytes()
  let last=-1, previous=0
  lattice.waterAbove.forEach((v,i)=>{
    if (!(v>0)) return
    gaps.varint(i-last-1)
    last=i
    const mm=Math.max(1,Math.round(v*1000))
    values.zig(mm-previous)
    previous=mm
  })
  return [gaps,values].map(b=>b.bytes)
}

/** Position along a Hilbert curve of the squares of 8 m, to keep neighbours together. */
function hilbert(x:number,z:number) {
  let u=Math.floor((x+3500)/8)&1023, v=Math.floor((z+7000)/8)&1023, d=0
  for (let s=512;s>0;s>>=1) {
    const rx=(u&s)>0 ? 1 : 0, ry=(v&s)>0 ? 1 : 0
    d+=s*s*((3*rx)^ry)
    if (ry===0) {
      if (rx===1) { u=1023-u; v=1023-v }
      ;[u,v]=[v,u]
    }
  }
  return d
}
const hilbertOf=(ring:Point[])=>{
  const xs=ring.map(p=>p[0]), zs=ring.map(p=>p[1])
  return hilbert((Math.min(...xs)+Math.max(...xs))/2,(Math.min(...zs)+Math.max(...zs))/2)
}

/** Rings in centimetres as columns: counts, distances back to an equal vertex, deltas of first and other vertices and their overflow. */
export function ringColumns(rings:[number,number][][],regular:boolean) {
  const [counts,refs,firstLo,firstHi,edgeLo,edgeHi,overflow]=Array.from({length:7},()=>new Bytes())
  const seen=new Map<number,number>(), key=(x:number,z:number)=>(x+0x200000)*0x400000+z+0x200000
  let n=0, ox=0, oz=0, before=0, size=0
  const at:[number,number][]=[]
  for (const ring of rings) {
    counts.varint(ring.length)
    const base=n
    ring.forEach(([x,z],i)=>{
      const j=seen.get(key(x,z)), back=j!==undefined && n-j<=127 ? n-j : 0
      refs.varint(back)
      if (!back) {
        let px=0, pz=0
        if (i===0) { px=ox; pz=oz }
        else if (regular && i===3) { px=at[n-3][0]+at[n-1][0]-at[n-2][0]; pz=at[n-3][1]+at[n-1][1]-at[n-2][1] }
        else if (regular && i<3 && size>i) { px=at[n-1][0]+at[before+i][0]-at[before+i-1][0]; pz=at[n-1][1]+at[before+i][1]-at[before+i-1][1] }
        else { px=at[n-1][0]; pz=at[n-1][1] }
        const [lo,hi]=i===0 ? [firstLo,firstHi] : [edgeLo,edgeHi]
        planes(lo,hi,overflow,x-px)
        planes(lo,hi,overflow,z-pz)
      }
      seen.set(key(x,z),n)
      at.push([x,z])
      n++
    })
    before=base
    size=ring.length
    ;[ox,oz]=ring[0]
  }
  return [counts,refs,firstLo,firstHi,edgeLo,edgeHi,overflow].map(b=>b.bytes)
}

const cm=(v:number)=>Math.round(v*100)

function inside(x:number,z:number,ring:Point[]) {
  let hit=false
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [a,b]=ring[j], [c,d]=ring[i]
    if ((b>z)!==(d>z) && x < (c-a)*(z-b)/(d-b)+a) hit=!hit
  }
  return hit
}

/** The raster of a tread function: the coarsest grid, with linear or nearest nodes, where the rest of the obstacle sees it within a centimetre. */
function rasterize(o:Obstacle,f:(x:number,z:number)=>number,top:number,box:number[]) {
  const area=Math.abs(o.ring.reduce((s,p,i)=>{ const q=o.ring[(i+1)%o.ring.length]; return s+p[0]*q[1]-q[0]*p[1] },0))/2
  const step=Math.max(.04,Math.sqrt(area/20000)), x0=box[0]/100, z0=box[1]/100
  const truth:[number,number,number][]=[]
  for (let z=z0;z<=box[3]/100;z+=step) for (let x=x0;x<=box[2]/100;x+=step) if (inside(x,z,o.ring)) truth.push([x,z,f(x,z)])
  // From the coarsest to the finest; if none is exact, the one that fails least.
  const candidates=[[0,6],[0,5],[0,4],[0,3],[1,3],[0,2],[1,2],[0,1],[1,1]]
  const made=new Map<number,{code:number,depth:Int32Array,raster:Raster}>()
  const build=(k:number)=>{
    if (made.has(k)) return made.get(k)!
    const [nearest,e]=candidates[k], code=1+nearest*8+e, grid=lay(box,code), depth=new Int32Array(grid.cols*grid.rows), heights=new Float32Array(depth.length)
    for (let j=0;j<grid.rows;j++) for (let i=0;i<grid.cols;i++) {
      const h=f(grid.x+i*grid.r,grid.z+j*grid.r), q=Number.isFinite(h) ? Math.min(hole-1,Math.round((top-h)*100)) : hole
      depth[j*grid.cols+i]=q
      heights[j*grid.cols+i]=q===hole ? NaN : top-q/100
    }
    const made_={code,depth,raster:{...grid,heights} as Raster}
    made.set(k,made_)
    return made_
  }
  const misses=(raster:Raster,limit:number)=>{
    let fails=0
    for (const [x,z,h] of truth) {
      const r=rasterAt(raster,x,z)
      if (Number.isFinite(h) ? !(Math.abs(r-h)<=.01) : r!==-Infinity) if (++fails>limit) break
    }
    return fails
  }
  for (let k=0;k<candidates.length;k++) if (misses(build(k).raster,0)===0) return build(k)
  return [7,8].map(k=>({...build(k),fails:misses(build(k).raster,Infinity)})).sort((a,b)=>a.fails-b.fails || a.depth.length-b.depth.length)[0]
}

/** The obstacles of the five tables, the holes of their rings and the rasters of the treads. */
export function obstacles(solids:Solids,range:Area) {
  const parts=range.parts ?? [range]
  const near=(ring:Point[])=>{
    const xs=ring.map(p=>p[0]), zs=ring.map(p=>p[1])
    return parts.some(p=>Math.min(...xs)<=p.x+p.width/2+3 && Math.max(...xs)>=p.x-p.width/2-3 && Math.min(...zs)<=p.z+p.depth/2+3 && Math.max(...zs)>=p.z-p.depth/2-3)
  }
  const {structures,barriers,furniture}=solids
  const small=(o:Obstacle)=>Math.hypot(o.ring[1][0]-o.ring[0][0],o.ring[1][1]-o.ring[0][1])<.4
  const lists:Obstacle[][]=[
    structures.filter(o=>!o.tread && !o.overhead), structures.filter(o=>!o.tread && o.overhead), structures.filter(o=>o.tread), barriers,
    furniture.filter(o=>!small(o)), furniture.filter(small)
  ].map(list=>list.filter(o=>near(o.ring)).map(o=>({o,key:hilbertOf(o.ring)})).sort((a,b)=>a.key-b.key).map(({o})=>o))
  const holeRings:[number,number][][]=[]
  const raster=new Bytes(), escape=new Bytes()
  const counts:Record<string,number>={}
  const columns=lists.map((list,t)=>{
    counts[tables[t]]=list.length
    const top=[new Bytes(),new Bytes(),new Bytes()], holeCount=new Bytes(), codes=new Bytes()
    let previous=0
    for (const o of list) {
      const q=cm(o.top)
      if (stops[t]&5) { planes(top[0],top[1],top[2],q-previous); previous=q }
      holeCount.varint(o.holes?.length ?? 0)
      for (const h of o.holes ?? []) holeRings.push(h.map(([x,z])=>[cm(x),cm(z)]))
      if (t===2) {
        const xs=o.ring.map(p=>cm(p[0])), zs=o.ring.map(p=>cm(p[1]))
        if (typeof o.tread==='function') {
          const box=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)], {code,depth}=rasterize(o,o.tread,q/100,box)
          codes.varint(code)
          const {cols,rows}=lay(box,code)
          for (let j=0;j<rows;j++) for (let i=0;i<cols;i++) {
            const k=j*cols+i, a=i>0 ? depth[k-1] : 0, b=j>0 ? depth[k-cols] : 0, d=i>0 && j>0 ? depth[k-cols-1] : 0
            const e=depth[k]-(i>0 && j>0 ? a+b-d : i>0 ? a : b), z=e<0 ? -2*e-1 : 2*e
            if (z>=255) { raster.byte(255); escape.varint(z) } else raster.byte(z)
          }
        } else codes.varint(0)
      }
    }
    return [...ringColumns(list.map(o=>o.ring.map(([x,z])=>[cm(x),cm(z)] as [number,number])),regular[t]),...top.map(b=>b.bytes),holeCount.bytes,codes.bytes]
  })
  counts.holes=holeRings.length
  return {counts,sections:[...columns,ringColumns(holeRings,false),[raster.bytes,escape.bytes]]}
}

/** Trunks that can stop whoever walks in the area, in decimetres. */
export function trunks(solids:Solids,range=city) {
  const list=solids.trunks.filter(([x,,z])=>contains(city,x,z,1) && contains(range,x,z,3))
    .map(p=>({p,key:hilbert(p[0],p[2])})).sort((a,b)=>a.key-b.key).map(({p})=>p)
  const [xLo,xHi,overflow,zLo,zHi,heights,gaps,moves]=Array.from({length:8},()=>new Bytes())
  let tx=0, tz=0, th=0, last=-1
  list.forEach(([x,,z,,h],i)=>{
    const X=Math.round(x*10), Z=Math.round(z*10), H=Math.round(h*2)
    planes(xLo,xHi,overflow,X-tx)
    planes(zLo,zHi,overflow,Z-tz)
    heights.zig(H-th)
    tx=X; tz=Z; th=H
    const dx=cm(x)-X*10, dz=cm(z)-Z*10
    if (dx || dz) { gaps.varint(i-last-1); moves.zig(dx); moves.zig(dz); last=i }
  })
  return {count:list.length,columns:[xLo,xHi,overflow,zLo,zHi,heights,gaps,moves].map(b=>b.bytes)}
}

/** Sections of the strips of the sidewalks, from their triangles: the kerb, the inner edge of the kerbstone and the edge towards the houses. */
export function pavements(solids:Solids,heights:Float32Array,grid:Grid,range?:Area) {
  const t=solids.sidewalk.triangles, relief=sampleGrid(heights,grid)
  const P=(i:number,k:number)=>[t[i*9+3*k],t[i*9+3*k+1],t[i*9+3*k+2]]
  const same=(a:number[],b:number[])=>a[0]===b[0] && a[1]===b[1] && a[2]===b[2]
  type Section={k:number[],c:number[],b:number[]}
  const ribbons:Section[][]=[]
  let last:Section|undefined
  for (let g=0;g<t.length/36;g++) {
    const a:Section={k:P(4*g,0),c:P(4*g,1),b:P(4*g+2,1)}, b:Section={k:P(4*g,2),c:P(4*g+1,2),b:P(4*g+3,2)}
    if (range) {
      const points=[a.k,a.b,b.k,b.b], xs=points.map(p=>p[0]), zs=points.map(p=>p[2])
      if (Math.min(...xs)>range.x+range.width/2+.02 || Math.max(...xs)<range.x-range.width/2-.02 ||
          Math.min(...zs)>range.z+range.depth/2+.02 || Math.max(...zs)<range.z-range.depth/2-.02) continue
    }
    if (!same(P(4*g+1,0),b.k) || !same(P(4*g+1,1),a.c) || !same(P(4*g+2,0),a.c) || !same(P(4*g+2,2),b.c) || !same(P(4*g+3,0),b.c) || !same(P(4*g+3,1),a.b))
      throw new Error('Marciapiedi: triangoli in un ordine inatteso')
    if (last && same(last.k,a.k) && same(last.c,a.c) && same(last.b,a.b)) ribbons.at(-1)!.push(b)
    else ribbons.push([a,b])
    last=b
  }
  const [lengths,kxLo,kxHi,shift,kzLo,kzHi,wxLo,wxHi,widen,wzLo,wzHi,y0,y1,y2]=Array.from({length:14},()=>new Bytes())
  let x=0, z=0, w0=0, w1=0, count=0
  for (const ribbon of ribbons) {
    lengths.varint(ribbon.length)
    for (const s of ribbon) {
      const X=cm(s.k[0]), Z=cm(s.k[2]), W0=cm(s.b[0])-X, W1=cm(s.b[2])-Z
      planes(kxLo,kxHi,shift,X-x)
      planes(kzLo,kzHi,shift,Z-z)
      planes(wxLo,wxHi,widen,W0-w0)
      planes(wzLo,wzHi,widen,W1-w1)
      x=X; z=Z; w0=W0; w1=W1
      // The same arithmetic as the game, to leave the same residuals.
      const ax=X/100, az=Z/100, bx=(X+W0)/100, bz=(Z+W1)/100, q=Math.min(kerb/Math.hypot(bx-ax,bz-az),.5), cx=ax+(bx-ax)*q, cz=az+(bz-az)*q
      y0.zig(cm(s.k[1]-relief(ax,az)))
      y1.zig(cm(s.c[1]-relief(cx,cz)))
      y2.zig(cm(s.b[1]-relief(bx,bz)))
      count++
    }
  }
  return {count,columns:[lengths,kxLo,kxHi,shift,kzLo,kzHi,wxLo,wxHi,widen,wzLo,wzHi,y0,y1,y2].map(b=>b.bytes)}
}

/** Points that keep a profile within `tolerance` of a straight line between them. */
function simplify(points:Point[],tolerance:number):Point[] {
  const keep=new Set([0,points.length-1])
  const visit=(a:number,b:number)=>{
    let worst=0, at=-1
    for (let i=a+1;i<b;i++) {
      const t=(points[i][0]-points[a][0])/(points[b][0]-points[a][0]), e=Math.abs(points[a][1]+(points[b][1]-points[a][1])*t-points[i][1])
      if (e>worst) { worst=e; at=i }
    }
    if (worst>tolerance) { keep.add(at); visit(a,at); visit(at,b) }
  }
  visit(0,points.length-1)
  return [...keep].sort((a,b)=>a-b).map(i=>points[i])
}

export function decks(solids:Solids) {
  const out=new Bytes(), plans=deckPlans(solids.bridges,solids.ground)
  out.varint(plans.length)
  for (const d of plans) {
    out.varint(d.axis.length)
    let x=0, z=0
    for (const [px,pz] of d.axis) { out.zig(cm(px)-x); out.zig(cm(pz)-z); x=cm(px); z=cm(pz) }
    for (const v of [d.w,d.start,d.end,d.ya,d.yb,d.ha,d.hb]) out.zig(cm(v))
    const samples:Point[]=Array.from({length:Math.ceil(d.length/.1)+1},(_,i)=>{ const s=Math.min(d.length,i*.1); return [s,d.profile(s)] })
    const knots=simplify(samples,.0015)
    out.varint(knots.length)
    let s=0, h=0
    for (const [ks,kh] of knots) { out.zig(Math.round(ks*1000)-s); out.zig(Math.round(kh*1000)-h); s=Math.round(ks*1000); h=Math.round(kh*1000) }
  }
  return [out.bytes]
}

function surveyOf(solids:Solids) {
  const lattice=solids.lattice, grid:Grid={x:lattice.x,z:lattice.z,cols:lattice.cols,rows:lattice.rows,step:lattice.step}
  const range=spans(grid,city,20), t=terrain(lattice,range)
  const survey=[t.columns,riverbed(lattice),water(lattice)]
  const meta:Meta={version,grid,weights:t.weights,rice:t.rice,area:(city.parts??[city]).map(p=>[p.x,p.z,p.width,p.depth]),counts:{}}
  return {meta,survey,heights:openSurvey(meta,survey).lattice.heights,bridges:decks(solids)}
}

function packParts(info:object,sections:Uint8Array[][]) {
  return join([new TextEncoder().encode(JSON.stringify(info)),...sections.map(join)])
}

function solidParts(solids:Solids,heights:Float32Array,grid:Grid,range?:Area) {
  const o=obstacles(solids,range??city), tr=trunks(solids,range), pv=pavements(solids,heights,grid,range)
  return {counts:{...o.counts,trunks:tr.count,sections:pv.count},parts:[...o.sections,tr.columns,pv.columns]}
}

/** When requested, writes the single file for older apps from the same survey. */
export function packCollisionSectors(solids:Solids,legacy=false) {
  const {meta,survey,heights,bridges}=surveyOf(solids)
  const region:Region={side:640,origin:[-320,-320],files:{}}, keys=new Set<string>()
  for (const {x,z,width,depth} of city.parts??[city]) {
    const [left,top]=square(region,x-width/2,z-depth/2), [right,bottom]=square(region,x+width/2,z+depth/2)
    for (let row=top;row<=bottom;row++) for (let col=left;col<=right;col++) keys.add([col,row].join())
  }
  const tiles=new Map<string,Uint8Array>(), {side}=region
  for (const key of keys) {
    const [x,z]=corner(region,key.split(',').map(Number) as [number,number])
    const {counts,parts}=solidParts(solids,heights,meta.grid,{x:x+side/2,z:z+side/2,width:side,depth:side})
    tiles.set(key,packParts(counts,parts))
  }
  return {region,tiles,relief:packParts(meta,[...survey,bridges]),legacy:legacy?assembleSolids(solids,{meta,survey,heights,bridges}):undefined}
}

function assembleSolids(solids:Solids,{meta,survey,heights,bridges}:ReturnType<typeof surveyOf>) {
  const {counts,parts}=solidParts(solids,heights,meta.grid)
  const sections=[...survey,...parts,bridges]
  if (sections.length!==layout.length) throw new Error('Sezioni inattese')
  return packParts({...meta,counts},sections)
}

export function packSolids(solids:Solids):Uint8Array {
  return assembleSolids(solids,surveyOf(solids))
}
