import * as THREE from 'three'
import { random, type Point } from './geo.ts'
import { leaves } from './verde-basso.ts'

/** A clipped hedge or, with `round`, a shrub: outline, height of its foot, height above it, colour of the leaves. */
export type Bush={ ring:Point[], base:number, height:number, color?:number, round?:boolean }

/** Hedges and shrubs of a place in one mesh: a soft body with the leaves of the hedges of the city and sprigs that break its outline. */
export function cespugli(list:Bush[],mobile:boolean,range=mobile?90:260) {
  const position:number[]=[], color:number[]=[], uv:number[]=[], index:number[]=[], skin:number[]=[]
  for (const {ring,base,height,color:hue=0x5b7038,round=false} of list) {
    const xs=ring.map(p=>p[0]), zs=ring.map(p=>p[1]), cx=xs.reduce((a,b)=>a+b)/xs.length, cz=zs.reduce((a,b)=>a+b)/zs.length, rand=random(Math.round(Math.abs(cx*31+cz*17))+7), tint=new THREE.Color(hue)
    const length=ring.reduce((s,p,i)=>{ const q=ring[(i+1)%ring.length]; return s+Math.hypot(q[0]-p[0],q[1]-p[1]) },0), n=Math.max(8,Math.round(length/(mobile?.8:.32))), rows=mobile?3:6
    // Points along the outline, then rings that climb and close towards the middle.
    const around=Array.from({length:n},(_,i):Point=>{
      let s=length*i/n
      for (let k=0;;k++) { const p=ring[k%ring.length], q=ring[(k+1)%ring.length], l=Math.hypot(q[0]-p[0],q[1]-p[1]); if (s<=l || k>ring.length) return [p[0]+(q[0]-p[0])*s/l,p[1]+(q[1]-p[1])*s/l]; s-=l }
    })
    const short=Math.min(...ring.map((p,i)=>{ const q=ring[(i+1)%ring.length]; return Math.hypot(q[0]-p[0],q[1]-p[1]) })), start=position.length/3
    const profile=(t:number):[inset:number,h:number]=>round?[1-Math.cos(t*1.35)*(t<.2?.82+.9*t:1),Math.sin(t*Math.PI/2)]:t<.6?[.05*t,t/.6*.93]:[.03+(t-.6)*.9,.93+.07*Math.min(1,(t-.6)/.15)]
    for (let j=0;j<=rows;j++) for (const [x,z] of around) {
      const [inset,h]=profile(j/rows), k=round?1-Math.min(.97,inset):1-Math.min(.97,inset*short/Math.max(short,Math.hypot(x-cx,z-cz)*2)), wild=.045+.05*rand(), a=rand()*6.28
      position.push(cx+(x-cx)*k+Math.cos(a)*wild,base+height*h+(j?(rand()-.5)*.09:-.05),cz+(z-cz)*k+Math.sin(a)*wild)
      const light=(.5+.5*h)*(.8+.34*rand())
      color.push(tint.r*light,tint.g*light,tint.b*light); uv.push(-1,0)
    }
    const flip=ring.reduce((s,p,i)=>{ const q=ring[(i+1)%ring.length]; return s+p[0]*q[1]-q[0]*p[1] },0)>0
    const face=(a:number,b:number,c:number)=>flip?index.push(a,c,b):index.push(a,b,c)
    for (let j=0;j<rows;j++) for (let i=0;i<n;i++) { const k=(i+1)%n, a=start+j*n+i, b=start+j*n+k; face(a,b,b+n); face(a,b+n,a+n) }
    const top=start+rows*n
    for (const t of THREE.ShapeUtils.triangulateShape(around.map((_,i)=>new THREE.Vector2(position[3*(top+i)],position[3*(top+i)+2])),[])) index.push(top+t[0],top+t[2],top+t[1])
    // Sprigs on the skin, thicker along the upper edge.
    const count=Math.round((length*height+length*short*.3)*(mobile?4:44)*(round?1.2:1))
    for (let k=0;k<count;k++) {
      const j=Math.min(rows,Math.floor((.25+.8*rand())*rows)), i=Math.floor(rand()*n), v=3*(start+j*n+i), size=(mobile?.3:.15)+.13*rand(), a=rand()*Math.PI, lean=(rand()-.5)*.5
      const [x,y,z]=[position[v],position[v+1]-size*.45,position[v+2]], dx=Math.cos(a)*size*.5, dz=Math.sin(a)*size*.5, s=position.length/3, light=.95+.5*rand(), warm=1+.16*rand()
      position.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dx-dz*lean,y+size,z+dz+dx*lean,x-dx-dz*lean,y+size,z-dz+dx*lean)
      uv.push(0,0,1,0,1,1,0,1); skin.push(s,v/3)
      for (const q of [.7,.7,1.1,1.1]) color.push(tint.r*light*q*warm,tint.g*light*q,tint.b*light*q)
      index.push(s,s+1,s+2,s,s+2,s+3)
    }
  }
  const geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(position,3)).setAttribute('color',new THREE.Float32BufferAttribute(color,3)).setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geometry.setIndex(index); geometry.computeVertexNormals(); geometry.computeBoundingBox()
  // The sprigs take the light of the skin they grow from, not of their own plane.
  const normal=geometry.getAttribute('normal'), n=new THREE.Vector3()
  for (let k=0;k<skin.length;k+=2) { n.fromBufferAttribute(normal,skin[k+1]); n.y+=.35; n.normalize(); for (let i=0;i<4;i++) normal.setXYZ(skin[k]+i,n.x,n.y,n.z) }
  const mesh=new THREE.Mesh(geometry,leaves(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),false,true))
  mesh.name='Cespugli'
  mesh.receiveShadow=true; mesh.castShadow=true
  mesh.userData={zone:geometry.boundingBox,range}
  return mesh
}
