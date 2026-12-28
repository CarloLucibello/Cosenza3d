import * as THREE from 'three'
import { mix, random, type Ground, type Point } from './geo.ts'
import { weather } from './materials.ts'
import { freeAfterUpload } from './telefono.ts'
import type { Markings } from './roadSurface.ts'

export type Sidewalks=Markings & {strips:number[][]}

const tileSize=.25
const tileColor=[168,157,142], jointColor='#857c70', kerbColor=[178,172,161]

const kerbWidth=.25, depth=.25
// The texture spans `period` metres both ways: the kerb stone in the first `band`, the tiles above it.
const period=4, band=.4
const sector=250, cell=4, step=5
const floating=.08

/** x, z and height of the kerb, the inner edge of the kerbstone and the edge towards the houses. */
type Section={k:Point, c:Point, b:Point, y:[number,number,number], h:number}

/**
 * Pavements differ from street to street: tiles of concrete, slabs of stone, old worn concrete, asphalt. The colour multiplies the
 * texture of the tiles, and the length of the tiles is a multiple of its first coordinate.
 */
const kinds:{tint:[number,number,number], stretch:number, weight:number}[]=[
  {tint:[1,1,1],stretch:1,weight:.38},{tint:[1.12,1.03,.86],stretch:.5,weight:.2},
  {tint:[.78,.77,.73],stretch:1,weight:.27},{tint:[.4,.41,.43],stretch:7,weight:.15}]
function kindOf(x:number,z:number) {
  const rand=random(Math.round(x*3)*7919+Math.round(z*3)*104729+17)
  let pick=rand()
  const kind=kinds.find(k=>(pick-=k.weight)<0) ?? kinds[0]
  const shade=.9+.2*rand()
  return {...kind,tint:kind.tint.map(v=>v*shade) as [number,number,number]}
}

/** Height of the terrain as landscape.ts draws it: 5 m triangles, split in three along the banks. */
function drawn(ground:Ground,dense?:(x:number,z:number)=>boolean):Ground {
  const cache=new Map<number,number>()
  const node=(i:number,j:number)=>{
    const key=i+65536*j
    let y=cache.get(key)
    if (y===undefined) cache.set(key,y=ground(i*step,j*step))
    return y
  }
  const split=(i:number,j:number)=>dense?.((i+.5)*step,(j+.5)*step) ?? false
  const triangle=(tx:number,tz:number,a:number,b:number,c:number,d:number)=>
    tx+tz<=1 ? a*(1-tx-tz)+b*tx+c*tz : d*(tx+tz-1)+b*(1-tz)+c*(1-tx)
  return (x,z)=>{
    const i=Math.floor(x/step), j=Math.floor(z/step)
    let tx=x/step-i, tz=z/step-j
    if (!split(i,j)) return triangle(tx,tz,node(i,j),node(i+1,j),node(i,j+1),node(i+1,j+1))
    const u=Math.min(2,Math.floor(tx*3)), v=Math.min(2,Math.floor(tz*3))
    const at=(a:number,b:number)=>{
      if (b===0 && !split(i,j-1) || b===3 && !split(i,j+1)) {
        const n=j+b/3
        return mix(node(i,n),node(i+1,n),a/3)
      }
      if (a===0 && !split(i-1,j) || a===3 && !split(i+1,j)) {
        const m=i+a/3
        return mix(node(m,j),node(m,j+1),b/3)
      }
      return ground((i+a/3)*step,(j+b/3)*step)
    }
    tx=tx*3-u
    tz=tz*3-v
    return triangle(tx,tz,at(u,v),at(u+1,v),at(u,v+1),at(u+1,v+1))
  }
}

function decode(flat:number[]) {
  const samples:number[][]=[], sum=[0,0,0,0,0]
  for (let i=0;i<flat.length;i+=5) samples.push(sum.map((_,j)=>(sum[j]+=flat[i+j])/100))
  return samples
}

function section(ground:Ground,[kx,kz,bx,bz,h]:number[]):Section {
  const width=Math.hypot(bx-kx,bz-kz), t=Math.min(kerbWidth/width,.5)
  const k:Point=[kx,kz], c:Point=[mix(kx,bx,t),mix(kz,bz,t)], b:Point=[bx,bz]
  return {k,c,b,h,y:[ground(...k)+h,ground(...c)+h,ground(...b)+h]}
}

/** How far the two quads between two sections sink below the minimum clearance over the terrain, and how far they float. */
function gaps(ground:Ground,p:Section,q:Section) {
  let below=0, above=0
  const clearance=Math.min(.05,(p.h+q.h)/4)
  for (const [from,to,a,b] of [['k','c',0,1],['c','b',1,2]] as const) {
    for (const s of [0,.5,1]) for (const t of [.25,.5,.75]) {
      // Same diagonal as the drawn quad.
      const low=s+t<=1
      const w=low ? [1-s-t,t,s,0] : [0,1-s,1-t,s+t-1]
      const corners=[p[from],q[from],p[to],q[to]]
      const x=corners.reduce((sum,v,i)=>sum+w[i]*v[0],0)
      const z=corners.reduce((sum,v,i)=>sum+w[i]*v[1],0)
      const y=w[0]*p.y[a]+w[1]*q.y[a]+w[2]*p.y[b]+w[3]*q.y[b]
      const g=ground(x,z)
      below=Math.max(below,g+clearance-y)
      above=Math.max(above,y-g-Math.max(p.h,q.h))
    }
  }
  return {below,above}
}

/** Sections of a strip: extra ones only where a straight stretch would let the terrain through or hang over it. */
function sections(ground:Ground,samples:number[][]) {
  const raw=samples.map(s=>section(ground,s))
  const lift=(p:Section,by:number)=>{ for (let i=0;i<3;i++) p.y[i]+=by }
  // A bulge across the width cannot be followed by splitting along the strip: lift the section.
  for (const p of raw) {
    const x=(p.c[0]+p.b[0])/2, z=(p.c[1]+p.b[1])/2
    lift(p,Math.max(0,ground(x,z)+Math.min(.05,p.h/2)-(p.y[1]+p.y[2])/2))
  }
  const result=[raw[0]]
  function join(p:Section,q:Section,s:number[],t:number[]) {
    const {below,above}=gaps(ground,p,q), length=Math.hypot(t[0]-s[0],t[1]-s[1])
    if (below>0 && length>1.2 || above>floating && length>.6) {
      const m=s.map((v,i)=>(v+t[i])/2), middle=section(ground,m)
      join(p,middle,s,m)
      join(middle,q,m,t)
      return
    }
    if (below>0) {
      lift(p,below)
      lift(q,below)
    }
    result.push(q)
  }
  // Straight and even stretches need no section at every sample.
  const chord=(i:number,j:number)=>{
    const p=raw[i], q=raw[j], length=Math.hypot(q.k[0]-p.k[0],q.k[1]-p.k[1])
    if (length>10) return false
    for (let n=i+1;n<j;n++) {
      const m=raw[n], t=Math.hypot(m.k[0]-p.k[0],m.k[1]-p.k[1])/length
      for (const [key,a] of [['k',0],['b',2]] as const) {
        if (Math.hypot(mix(p[key][0],q[key][0],t)-m[key][0],mix(p[key][1],q[key][1],t)-m[key][1])>.03 ||
          Math.abs(mix(p.y[a],q.y[a],t)-m.y[a])>.025) return false
      }
      if (Math.abs(m.h-mix(p.h,q.h,t))>.005) return false
    }
    const {below,above}=gaps(ground,p,q)
    return below===0 && above<=floating
  }
  for (let i=0,j=0;i<raw.length-1;i=j) {
    j=i+1
    while (j+1<raw.length && chord(i,j+1)) j++
    join(result.at(-1)!,raw[j],samples[i],samples[j])
  }
  return result
}

function paving() {
  if (typeof document==='undefined') return null
  const rand=random(31907), size=512, scale=size/period
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const g=canvas.getContext('2d')!
  const shade=([r,gr,b]:number[],spread:number)=>{
    const d=(rand()-.5)*spread
    return 'rgb('+[r+d,gr+d,b+d].map(Math.round)+')'
  }
  g.fillStyle=jointColor
  g.fillRect(0,0,size,size)
  const count=Math.round(period/tileSize), side=size/count, base=size-band*scale
  for (let row=0;base-row*side>0;row++) for (let col=0;col<count;col++) {
    g.fillStyle=shade(tileColor,15)
    g.fillRect(col*side+.75,base-(row+1)*side+.75,side-1.5,side-1.5)
  }
  // Dirt that gathers along the kerb.
  const dirt=g.createLinearGradient(0,base,0,base-.35*scale)
  dirt.addColorStop(0,'rgba(58,48,36,.42)')
  dirt.addColorStop(1,'rgba(58,48,36,0)')
  g.fillStyle=dirt
  g.fillRect(0,base-.35*scale,size,.35*scale)
  for (let i=0;i<period;i++) {
    g.fillStyle=shade(kerbColor,14)
    g.fillRect(i*scale+.75,base,scale-1.5,size-base)
  }
  for (let i=0;i<9000;i++) {
    g.fillStyle=rand()<.5?'#3a342b1c':'#fffaf01c'
    g.fillRect(rand()*size,rand()*size,1+rand()*2,1+rand()*2)
  }
  const texture=freeAfterUpload(new THREE.CanvasTexture(canvas),canvas)
  texture.wrapS=THREE.RepeatWrapping
  texture.colorSpace=THREE.SRGBColorSpace
  return texture
}

/** `triangles` are the corners [x, y, z] of the triangles of the surface, nine numbers each. */
export type Surface=Ground & {triangles:number[]}

export function sidewalks(scene:THREE.Scene,data:Sidewalks,ground:Ground,mobile:boolean,dense?:(x:number,z:number)=>boolean):{surface:Surface} {
  const terrain=drawn(ground,dense)
  const sectors=new Map<string,{position:number[],normal:number[],uv:number[],color:number[],index:number[]}>()
  const triangles:number[]=[], cells=new Map<number,number[]>()
  const key=(x:number,z:number)=>Math.floor(x/cell)+8192*Math.floor(z/cell)

  function walkable(a:number[],b:number[],c:number[]) {
    const id=triangles.length
    for (const p of [a,b,c]) triangles.push(p[0],p[1],p[2])
    const xs=[a[0],b[0],c[0]], zs=[a[2],b[2],c[2]]
    for (let x=Math.floor(Math.min(...xs)/cell);x<=Math.floor(Math.max(...xs)/cell);x++)
      for (let z=Math.floor(Math.min(...zs)/cell);z<=Math.floor(Math.max(...zs)/cell);z++) {
        const k=x+8192*z
        if (!cells.has(k)) cells.set(k,[])
        cells.get(k)!.push(id)
      }
  }

  for (const flat of data.strips) {
    const samples=decode(flat)
    if (samples.length<2) continue
    const first=samples[0], last=samples.at(-1)!
    const closed=first.every((v,i)=>Math.abs(v-last[i])<.001)
    const variant=kindOf(first[0],first[1])
    const list=sections(terrain,samples)
    let along=0
    for (let i=1;i<list.length;i++) {
      const p=list[i-1], q=list[i]
      const start=along
      along+=Math.hypot(q.k[0]-p.k[0],q.k[1]-p.k[1])
      const id=Math.floor((p.k[0]+q.k[0])/2/sector)+','+Math.floor((p.k[1]+q.k[1])/2/sector)
      let mesh=sectors.get(id)
      if (!mesh) sectors.set(id,mesh={position:[],normal:[],uv:[],color:[],index:[]})
      const {position,normal,uv,color,index}=mesh
      // Corners as [x, y, z, u, v], counterclockwise seen from the visible side.
      const quad=(a:number[],b:number[],c:number[],d:number[])=>{
        const base=position.length/3
        const e=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], f=[d[0]-a[0],d[1]-a[1],d[2]-a[2]]
        const n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]]
        const length=Math.hypot(...n)||1
        for (const [x,y,z,u,v] of [a,b,c,d]) {
          position.push(x,y,z)
          normal.push(...n.map(v=>Math.round(127*v/length)))
          uv.push(u/period*variant.stretch,v/period)
          color.push(...variant.tint)
        }
        index.push(base,base+1,base+3,base+1,base+2,base+3)
      }
      const top=(s:Section,edge:'k'|'c'|'b',at:number,v:number)=>
        [s[edge][0],s.y[edge==='k'?0:edge==='c'?1:2],s[edge][1],at,v]
      const foot=(s:Section,edge:'k'|'c'|'b',at:number)=>
        [s[edge][0],terrain(...s[edge])-depth,s[edge][1],at,.01]
      const inner=(s:Section)=>band+Math.hypot(s.b[0]-s.c[0],s.b[1]-s.c[1])
      const k0=top(p,'k',start,band-kerbWidth), k1=top(q,'k',along,band-kerbWidth)
      const c0=top(p,'c',start,band-.01), c1=top(q,'c',along,band-.01)
      const t0=top(p,'c',start,band+.01), t1=top(q,'c',along,band+.01)
      const b0=top(p,'b',start,inner(p)), b1=top(q,'b',along,inner(q))
      quad(k0,c0,c1,k1)
      quad(t0,b0,b1,t1)
      walkable(k0,c0,k1)
      walkable(k1,c0,c1)
      walkable(t0,b0,t1)
      walkable(t1,b0,b1)
      const edge=(v:number[])=>[v[0],v[1],v[2],v[3],band-kerbWidth-.01]
      quad(edge(k1),foot(q,'k',along),foot(p,'k',start),edge(k0))
      quad(edge(b0),foot(p,'b',start),foot(q,'b',along),edge(b1))
      for (const [s,end] of [[p,false],[q,true]] as const) {
        if (closed || s!==(end?list.at(-1):list[0])) continue
        for (const [from,to] of [['k','c'],['c','b']] as const) {
          const [a,b]=end?[to,from]:[from,to]
          const u=(e:'k'|'c'|'b')=>e==='k'?0:e==='c'?kerbWidth:inner(s)
          quad(top(s,a,u(a),.15),foot(s,a,u(a)),foot(s,b,u(b)),top(s,b,u(b),.15))
        }
      }
    }
  }

  const material=weather(new THREE.MeshLambertMaterial({map:paving(),vertexColors:true}),'render')
  if (material.map) material.map.anisotropy=mobile?4:8
  else material.color.setRGB(.42,.39,.34)
  for (const [id,{position,normal,uv,color,index}] of sectors) {
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3))
    geometry.setAttribute('normal',new THREE.BufferAttribute(Int8Array.from(normal),3,true))
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3))
    geometry.setIndex(index)
    const mesh=new THREE.Mesh(geometry,material)
    mesh.name='Marciapiedi '+id
    mesh.receiveShadow=true
    mesh.userData.range=mobile?350:900
    scene.add(mesh)
  }

  const surface=Object.assign((x:number,z:number)=>{
    let top=-Infinity
    for (const i of cells.get(key(x,z)) ?? []) {
      const ax=triangles[i], ay=triangles[i+1], az=triangles[i+2], bx=triangles[i+3], by=triangles[i+4],
        bz=triangles[i+5], cx=triangles[i+6], cy=triangles[i+7], cz=triangles[i+8]
      const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz)
      if (!det) continue
      const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det, v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det
      if (u>=-1e-6 && v>=-1e-6 && u+v<=1+1e-6) top=Math.max(top,u*ay+v*by+(1-u-v)*cy)
    }
    return top
  },{triangles})
  return {surface}
}
