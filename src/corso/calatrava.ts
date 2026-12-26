import * as THREE from 'three'
import { makeBatch, quad, type Vec } from '../buildings.ts'
import { mix, type Ground, type Point } from '../geo.ts'
import type { Place } from '../places.ts'

/** Ponte San Francesco di Paola. OSM gives the axis; mast, back stay and cables are scaled from a photo of March 2026 on the 104 m of the mast. */
const west:Point=[-3.6,-1007.9], east:Point=[233.3,-958.9], length=Math.hypot(east[0]-west[0],east[1]-west[1])
const along:Point=[(east[0]-west[0])/length,(east[1]-west[1])/length], across:Point=[-along[1],along[0]]
const mast={foot:76,lean:78,height:104,stay:37}, half=12

function build(ground:Ground,_:unknown,mobile=false) {
  const batch=makeBatch(), white=new THREE.Color('#eceae4'), grey=new THREE.Color('#77777a'), pale=new THREE.Color('#c9c6be')
  const ends=[ground(...west),ground(...east)]
  const deck=(s:number)=>mix(ends[0],ends[1],s/length)+.35+3*Math.sin(Math.PI*Math.min(1,Math.max(0,s/length)))
  const at=(s:number,t:number,y:number):Vec=>[west[0]+along[0]*s+across[0]*t,y,west[1]+along[1]*s+across[1]*t]
  const steps=40, outward=(t:number):Vec=>[across[0]*Math.sign(t),0,across[1]*Math.sign(t)]
  for (let i=0;i<steps;i++) {
    const a=length*i/steps, b=length*(i+1)/steps, [ya,yb]=[deck(a),deck(b)]
    for (const [t0,t1,color,rise] of [[-half,-9.6,pale,.18],[-9.6,-2.6,grey,0],[-2.6,2.6,pale,.18],[2.6,9.6,grey,0],[9.6,half,pale,.18]] as [number,number,THREE.Color,number][])
      quad(batch,at(a,t0,ya+rise),at(b,t0,yb+rise),at(b,t1,yb+rise),at(a,t1,ya+rise),color,[0,1,0])
    for (const t of [-half,half]) {
      quad(batch,at(a,t,ya+.18),at(b,t,yb+.18),at(b,t,yb-.7),at(a,t,ya-.7),white,outward(t))
      quad(batch,at(a,t,ya-.7),at(b,t,yb-.7),at(b,t*.45,yb-2.1),at(a,t*.45,ya-2.1),pale,[0,-1,0])
      quad(batch,at(a,t,ya+1.02),at(b,t,yb+1.02),at(b,t,yb+1.16),at(a,t,ya+1.16),white,outward(t))
    }
    quad(batch,at(a,-half*.45,ya-2.1),at(b,-half*.45,yb-2.1),at(b,half*.45,yb-2.1),at(a,half*.45,ya-2.1),pale,[0,-1,0])
  }
  const beam=(path:Vec[],width:number[],thick:number[],color:THREE.Color)=>{
    for (let i=1;i<path.length;i++) {
      const [p,q]=[path[i-1],path[i]], u=new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize()
      const side=new THREE.Vector3(across[0],0,across[1]), front=u.clone().cross(side).normalize()
      const corner=(o:Vec,k:number,s:number,f:number):Vec=>{
        const v=side.clone().multiplyScalar(s*width[k]/2).addScaledVector(front,f*thick[k]/2)
        return [o[0]+v.x,o[1]+v.y,o[2]+v.z]
      }
      for (const [s0,f0,s1,f1] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]]) {
        const n=side.clone().multiplyScalar(s0+s1).addScaledVector(front,f0+f1)
        quad(batch,corner(p,i-1,s0,f0),corner(p,i-1,s1,f1),corner(q,i,s1,f1),corner(q,i,s0,f0),color,[n.x,n.y,n.z])
      }
    }
  }
  const base=deck(mast.foot)
  const spine=(t:number):Vec=>at(mast.foot-mast.lean*(t-.05*Math.sin(Math.PI*t)),0,base-1+(mast.height+1)*t)
  const rings=[0,.15,.3,.45,.6,.75,.9,1]
  beam(rings.map(spine),rings.map(t=>mix(4.6,1.1,t**1.2)),rings.map(t=>mix(4,1.2,t)),white)
  beam([at(mast.foot-mast.stay,0,deck(mast.foot-mast.stay)-1),spine(.8)],[1.5,1],[1.5,1],white)
  for (const [s,w,t] of [[mast.foot,7,2.4],[mast.foot-mast.stay,9,5]]) {
    const y=ground(...(([x,,z])=>[x,z] as Point)(at(s,0,0)))-2
    beam([at(s,0,y),at(s,0,deck(s)-1.9)],[w*.7,w],[t,t],pale)
  }
  const cables:number[]=[], count=mobile?20:40
  for (let i=0;i<count;i++) for (const side of [-1,1]) {
    const k=i/(count-1), s=mast.foot+22+k*(length-mast.foot-34)
    cables.push(...spine(.3+.68*k),...at(s,side*1.8,deck(s)+.2))
  }
  const object=new THREE.Group(), geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(batch.positions,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(batch.colors,3))
  geo.computeVertexNormals()
  const solid=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}))
  solid.castShadow=solid.receiveShadow=true
  const lines=new THREE.BufferGeometry()
  lines.setAttribute('position',new THREE.Float32BufferAttribute(cables,3))
  const thread=new THREE.LineBasicMaterial({color:0xe4e6e6,transparent:true,depthWrite:false}), fan=new THREE.LineSegments(lines,thread)
  lines.computeBoundingSphere()
  // Lines stay one pixel wide, so they must fade with distance or the fan becomes a solid sheet.
  fan.onBeforeRender=(_,__,camera)=>{ thread.opacity=Math.min(.6,75/camera.position.distanceTo(lines.boundingSphere!.center)) }
  object.add(solid,fan)
  const rect=(s0:number,s1:number,w:number):Point[]=>[[s0,-w],[s1,-w],[s1,w],[s0,w]].map(([s,t])=>{const [x,,z]=at(s,t,0); return [x,z]})
  const top=Math.max(...Array.from({length:steps+1},(_,i)=>deck(length*i/steps)))+1.3
  const obstacles=[{ring:rect(0,length,half+.5),top}]
  for (let i=1;i<=8;i++) obstacles.push({ring:rect(mast.foot-mast.lean*i/8-1,mast.foot-mast.lean*(i-1)/8+1,2.6),top:base+mast.height*i/8+1})
  return {object,obstacles}
}

export default {name:'ponte-calatrava',replace:[],build} satisfies Place
