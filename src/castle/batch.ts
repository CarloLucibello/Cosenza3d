import * as THREE from 'three'
import { masonry, surface, weather } from '../materials.ts'
import { paintStone, type Stone } from './stone.ts'
import { freeAfterUpload, onPhone } from '../telefono.ts'
import { localPhoto } from '../places/foto.ts'
import { sullaTavola, type Riquadro } from './tavola.ts'

export type Vec = [number,number,number]
export type Key = Stone|'roof'|'plain'|'soil'|'rubble'|'intonaco'|'foto'
const repeat:Record<Key,number|[number,number]>={foto:1,rubble:5,intonaco:[8,3.5],ashlar:3.2,banded:5,cobble:3.2,roof:4.8,plain:1,soil:6}
const keys=Object.keys(repeat) as Key[]
const maps=new Map<Stone,THREE.CanvasTexture|null>()

function stoneMap(kind:Stone) {
  if (!maps.has(kind)) {
    const canvas=paintStone(kind)
    let texture:THREE.CanvasTexture|null=null
    if (canvas) {
      texture=freeAfterUpload(new THREE.CanvasTexture(canvas),canvas)
      texture.wrapS=texture.wrapT=THREE.RepeatWrapping
      texture.colorSpace=THREE.SRGBColorSpace
      texture.anisotropy=4
    }
    maps.set(kind,texture)
  }
  return maps.get(kind)!
}

/** Phones keep the masonry they already hold for the river banks. */
const pietrame=()=>{
  if (onPhone()) {
    const material=masonry()
    material.color.setRGB(3.5,4.2,5.1)
    return material
  }
  return fotografato('castello-muro',1.5)
}
const fotografato=(nome:string,luce:number)=>{
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,map:localPhoto(nome)})
  material.color.setScalar(luce)
  return material
}
/** The photographs of the court were taken in full sun, those of the north side under clouds. */
const luce:Record<Riquadro,number>={nord:1,torre:1,rudere:1,corte:.69,ottagonoE:1,ottagonoSE:1}

const sub=(a:Vec,b:Vec):Vec=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a:Vec,b:Vec):Vec=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot=(a:Vec,b:Vec)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]

// Triangles collected per material; faces are wound counter-clockwise seen from outside, normals are flat.
export class Batch {
  private pos=new Map<Key,number[]>(keys.map(k=>[k,[]]))
  private col=new Map<Key,number[]>(keys.map(k=>[k,[]]))
  private uv:number[]=[]
  private tint=new THREE.Color()
  private light:(y:number)=>number
  constructor(light:(y:number)=>number=()=>1) { this.light=light }

  get triangles() { return [...this.pos.values()].reduce((s,p)=>s+p.length/9,0) }

  tri(key:Key,color:number|number[],a:Vec,b:Vec,c:Vec,gain=1) {
    if (key==='intonaco' && onPhone()) key='rubble'
    const p=this.pos.get(key)!, q=this.col.get(key)!
    ;[a,b,c].forEach((v,i)=>{
      p.push(...v)
      this.tint.setHex(Array.isArray(color)?color[i]:color)
      const l=this.light(v[1])*gain
      q.push(this.tint.r*l,this.tint.g*l,this.tint.b*l)
    })
  }
  quad(key:Key,color:number|number[],a:Vec,b:Vec,c:Vec,d:Vec) {
    const k=Array.isArray(color)
    this.tri(key,k?[color[0],color[1],color[2]]:color,a,b,c)
    this.tri(key,k?[color[0],color[2],color[3]]:color,a,c,d)
  }
  /** Convex or fan-shaped polygon turned so that its normal has a positive component along `out`. */
  face(key:Key,color:number|number[],out:Vec,...p:Vec[]) {
    const flip=dot(cross(sub(p[1],p[0]),sub(p[2],p[0])),out)<0
    const q=flip?[...p].reverse():p
    const c=Array.isArray(color)?(flip?[...color].reverse():color):null
    for (let i=1;i<q.length-1;i++) this.tri(key,c?[c[0],c[i],c[i+1]]:color,q[0],q[i],q[i+1])
  }
  /** Triangle of a wall that shows its photograph: `st` are the metres along the wall and the local height of the three corners. */
  foto(nome:Riquadro,out:Vec,p:[Vec,Vec,Vec],st:[[number,number],[number,number],[number,number]]) {
    const flip=dot(cross(sub(p[1],p[0]),sub(p[2],p[0])),out)<0, order=flip?[0,2,1]:[0,1,2]
    this.tri('foto',0xffffff,p[order[0]],p[order[1]],p[order[2]],luce[nome])
    for (const i of order) this.uv.push(...sullaTavola(nome,st[i]))
  }
  /** Any Three.js geometry, already in place. */
  mesh(key:Key,color:number,g:THREE.BufferGeometry) {
    const p=g.getAttribute('position'), index=g.index
    const at=(i:number):Vec=>[p.getX(i),p.getY(i),p.getZ(i)]
    const n=index?index.count:p.count
    for (let i=0;i<n;i+=3) {
      const t=[0,1,2].map(j=>at(index?index.getX(i+j):i+j))
      this.tri(key,color,t[0],t[1],t[2])
    }
    g.dispose()
  }

  flush() {
    const group=new THREE.Group()
    for (const key of keys) {
      const p=this.pos.get(key)!, c=this.col.get(key)!
      if (!p.length) continue
      const n=new Float32Array(p.length), uv=new Float32Array(p.length/3*2)
      const [R,V]=[repeat[key]].flat(), H=V??R
      for (let i=0;i<p.length;i+=9) {
        const a:Vec=[p[i],p[i+1],p[i+2]], b:Vec=[p[i+3],p[i+4],p[i+5]], d:Vec=[p[i+6],p[i+7],p[i+8]]
        const m=cross(sub(b,a),sub(d,a)), len=Math.hypot(...m)||1
        const normal:Vec=[m[0]/len,m[1]/len,m[2]/len]
        const flat=Math.abs(normal[1])>.985
        const t:Vec=flat?[1,0,0]:(()=>{const l=Math.hypot(normal[2],normal[0])||1;return [normal[2]/l,0,-normal[0]/l] as Vec})()
        const s=flat?[0,0,1] as Vec:cross(normal,t)
        for (let j=0;j<3;j++) {
          n.set(normal,i+j*3)
          const v:Vec=[p[i+j*3],p[i+j*3+1],p[i+j*3+2]]
          uv[(i/3+j)*2]=dot(v,t)/R
          uv[(i/3+j)*2+1]=dot(v,s)/H
        }
      }
      if (key==='foto') uv.set(this.uv)
      const g=new THREE.BufferGeometry()
      g.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
      g.setAttribute('normal',new THREE.BufferAttribute(n,3))
      g.setAttribute('color',new THREE.Float32BufferAttribute(c,3))
      g.setAttribute('uv',new THREE.BufferAttribute(uv,2))
      const map=key==='roof'||key==='soil'?surface(key):key==='plain'||key==='rubble'||key==='intonaco'||key==='foto'?null:stoneMap(key)
      const material=key==='rubble'?pietrame():key==='intonaco'?fotografato('castello-intonaco',1.35):key==='foto'?fotografato('castello',1.65):new THREE.MeshLambertMaterial({vertexColors:true,map,side:THREE.DoubleSide})
      if (key==='roof') weather(material,'tiles')
      if (key==='ashlar'||key==='banded') weather(material,'plaster')
      if (key==='ashlar') material.color.setScalar(1.45)
      if (key==='soil') material.color.setRGB(3.25,4.3,4.65)
      const mesh=new THREE.Mesh(g,material)
      mesh.name='castello-'+key
      mesh.castShadow=mesh.receiveShadow=true
      group.add(mesh)
    }
    return group
  }
}
