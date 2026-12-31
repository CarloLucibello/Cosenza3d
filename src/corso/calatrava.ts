import * as THREE from 'three'
import { makeBatch, quad, type Vec } from '../buildings.ts'
import { mix, type Ground, type Obstacle, type Point } from '../geo.ts'
import { accendi, campata } from '../lampade.ts'
import { threads } from '../superfici.ts'
import type { Place } from '../places.ts'

/** Ponte San Francesco di Paola. Distances along the OSM axis from the western roundabout. */
const west:Point=[-3.6,-1007.9], east:Point=[233.3,-958.9], length=Math.hypot(east[0]-west[0],east[1]-west[1])
const along:Point=[(east[0]-west[0])/length,(east[1]-west[1])/length], across:Point=[-along[1],along[0]]
const mast={foot:105,lean:64,height:82,anchor:75}, half=12
const pairs=20, spacing=5.5, first=mast.foot+9, last=first+(pairs-1)*spacing, upper=.93

function build(ground:Ground) {
  const batch=makeBatch(), white=new THREE.Color('#eceae4'), grey=new THREE.Color('#77777a'), pale=new THREE.Color('#c9c6be')
  const ends=[ground(...west),ground(...east)]
  const deck=(s:number)=>mix(ends[0],ends[1],s/length)+.35+8*Math.sin(Math.PI*s/length)
  const at=(s:number,t:number,y:number):Vec=>[west[0]+along[0]*s+across[0]*t,y,west[1]+along[1]*s+across[1]*t]
  const rect=(s0:number,s1:number,w:number):Point[]=>[[s0,-w],[s1,-w],[s1,w],[s0,w]].map(([s,t])=>{const [x,,z]=at(s,t,0); return [x,z]})
  const obstacles:Obstacle[]=[]
  const steps=40, outward=(t:number):Vec=>[across[0]*Math.sign(t),0,across[1]*Math.sign(t)]
  for (let i=0;i<steps;i++) {
    const a=length*i/steps, b=length*(i+1)/steps, [ya,yb]=[deck(a),deck(b)]
    obstacles.push({ring:rect(a,b,half+.1),top:Math.max(ya,yb)+1.2})
    for (const [t0,t1,color,rise] of [[-half,-10.1,pale,.18],[-10.1,-3.1,grey,0],[-3.1,3.1,pale,.18],[3.1,10.1,grey,0],[10.1,half,pale,.18]] as [number,number,THREE.Color,number][])
      quad(batch,at(a,t0,ya+rise),at(b,t0,yb+rise),at(b,t1,yb+rise),at(a,t1,ya+rise),color,[0,1,0])
    for (const t of [-10.1,-3.1,3.1,10.1])
      quad(batch,at(a,t,ya),at(b,t,yb),at(b,t,yb+.18),at(a,t,ya+.18),pale,outward(t))
    for (const t of [-6.6,6.6]) {
      const m=(a+b)/2, y=(ya+yb)/2
      quad(batch,at(a,t-.06,ya+.015),at(m,t-.06,y+.015),at(m,t+.06,y+.015),at(a,t+.06,ya+.015),white,[0,1,0])
    }
    for (const t of [-half,half]) {
      quad(batch,at(a,t,ya+.18),at(b,t,yb+.18),at(b,t,yb-.7),at(a,t,ya-.7),white,outward(t))
      quad(batch,at(a,t,ya-.7),at(b,t,yb-.7),at(b,t*.45,yb-2.1),at(a,t*.45,ya-2.1),pale,[0,-1,0])
    }
    for (const t of [-half,-3.1,3.1,half]) {
      quad(batch,at(a,t,ya+1.02),at(b,t,yb+1.02),at(b,t,yb+1.16),at(a,t,ya+1.16),white,outward(t))
      for (const s of [a,(a+b)/2]) {
        const y=deck(s)
        quad(batch,at(s,t,y+.17),at(s+.09,t,y+.17),at(s+.09,t,y+1.06),at(s,t,y+1.06),white,outward(t))
      }
    }
    quad(batch,at(a,-half*.45,ya-2.1),at(b,-half*.45,yb-2.1),at(b,half*.45,yb-2.1),at(a,half*.45,ya-2.1),pale,[0,-1,0])
  }
  const beam=(path:Vec[],width:number[],thick:number[],color:THREE.Color)=>{
    const side=new THREE.Vector3(across[0],0,across[1])
    const fronts=path.map((_,i)=>{
      const p=path[Math.max(0,i-1)], q=path[Math.min(i+1,path.length-1)]
      return new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]).cross(side).normalize()
    })
    const corner=(k:number,s:number,f:number):Vec=>{
      const v=side.clone().multiplyScalar(s*width[k]/2).addScaledVector(fronts[k],f*thick[k]/2)
      return [path[k][0]+v.x,path[k][1]+v.y,path[k][2]+v.z]
    }
    for (let i=1;i<path.length;i++) {
      for (const [s0,f0,s1,f1] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]]) {
        const n=side.clone().multiplyScalar(s0+s1).addScaledVector(fronts[i],f0+f1)
        quad(batch,corner(i-1,s0,f0),corner(i-1,s1,f1),corner(i,s1,f1),corner(i,s0,f0),color,[n.x,n.y,n.z])
      }
    }
    const i=path.length-1, n=side.clone().cross(fronts[i])
    quad(batch,corner(i,-1,-1),corner(i,1,-1),corner(i,1,1),corner(i,-1,1),color,[n.x,n.y,n.z])
  }
  const base=deck(mast.foot)
  const station=(t:number)=>mast.foot-mast.lean*t*(1.09-.09*t**11)
  const spine=(t:number,offset=0):Vec=>at(station(t),offset,base+mast.height*t)
  const rings=[-.02,.35,.55,.65,.72,.78,.84,.9,.94,.96,.98,1]
  beam(rings.map(t=>spine(t)),rings.map(t=>t===1?.06:4.6-3.1*t),rings.map(t=>t===1?.06:t>.93?2.1:4.2-2.2*t),white)
  for (const [s,w,t] of [[mast.foot,7,2.4],[mast.anchor,9,5]]) {
    const [x,,z]=at(s,0,0)
    beam([at(s,0,ground(x,z)-2),at(s,0,deck(s)-1.9)],[w*.7,w],[t,t],pale)
  }
  // Spotlights at the foot of the mast, a band of light in the railings of the deck, and what of it falls on the river.
  campata({west,along,length,half,ends:[ends[0]+.35,ends[1]+.35],crown:8,foot:mast.foot,height:mast.height})
  accendi('beacon',spine(1.01),{tint:'red'})
  for (let s=2;s<length;s+=6) for (const t of [-half,half]) accendi('globe',at(s,t,deck(s)+1),{radius:0,strength:.6,tint:'white'})
  for (let s=20;s<length-10;s+=18) { const [x,,z]=at(s,0,0); accendi('flood',[x,ground(x,z),z],{radius:30,strength:.2}) }
  const cables:number[]=[]
  for (const side of [-1,1]) {
    const offset=side*.48
    const heel=at(mast.anchor,offset,deck(mast.anchor)), head=spine(.95,offset)
    beam([heel,head],[.36,.36],[.36,.36],white)
    const brace=spine(.76,offset)
    const k=(brace[1]-heel[1])/(head[1]-heel[1])
    beam([[mix(heel[0],head[0],k),brace[1],mix(heel[2],head[2],k)],brace],[.6,1],[.55,3.6],white)
    for (let i=0;i<pairs;i++) {
      const s=first+i*spacing, t=mix(.7,upper,i/(pairs-1))
      const start=at(s,side*2.95,deck(s)+.18), end=spine(t,offset)
      cables.push(...start,...end)
      const fraction=1.6/Math.hypot(end[0]-start[0],end[1]-start[1],end[2]-start[2])
      const socket=start.map((v,j)=>mix(v,end[j],fraction)) as Vec
      beam([start,socket],[.36,.18],[.36,.18],white)
    }
  }
  // The highest pair bounds the whole fan. Keep the lanes on either side clear.
  const high=station(upper), crest=spine(upper)[1]
  obstacles.push({ring:rect(station(1)-1.2,high+1.2,1.3),top:base+mast.height+.1})
  for (let s=high;s<last;s+=spacing) {
    obstacles.push({ring:rect(s,Math.min(s+spacing,last+.3),3.15),top:mix(crest,deck(last)+.18,(s-high)/(last-high))+.5})
  }
  const object=new THREE.Group(), geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(batch.positions,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(batch.colors,3))
  geo.computeVertexNormals()
  const solid=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}))
  solid.castShadow=solid.receiveShadow=true
  const lines=new THREE.BufferGeometry()
  lines.setAttribute('position',new THREE.Float32BufferAttribute(cables,3))
  lines.computeBoundingSphere()
  const fan=new THREE.LineSegments(lines,threads(new THREE.LineBasicMaterial({color:0xe4e6e6,transparent:true,depthWrite:false}),lines.boundingSphere!.center.toArray()))
  object.add(solid,fan)
  return {object,obstacles}
}

export default {name:'ponte-calatrava',replace:[],build} satisfies Place
