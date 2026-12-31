import * as THREE from 'three'
import { tileRect, tiles } from './foglie.ts'
import { type Ground, type Obstacle, type Point, random } from './geo.ts'
import { spatialIndex } from './ostacoli.ts'
import { offset } from './places/kit.ts'
import { patch, uniform } from './ricette.ts'

export type LowGrowth={
  kind:'siepe'|'arbusti'|'ripa'|'bordura', height:number, measured:boolean, ring:Point[], holes:Point[][]
}

const palette={
  siepe:0x526540, arbusti:0x58683f, ripa:0x737b44, bordura:0x829176
}

export const leaves=patch('verde-basso',(material:THREE.MeshLambertMaterial,reed:boolean,shoots=false)=>{
  const [u,v,s,t]=tileRect((reed?tiles.reed:tiles.laurel)[0])
  material.onBeforeCompile=shader=>{
    shader.uniforms.greenLeaves=uniform('verde-rami')
    const vary='varying vec3 vThicket; varying vec2 vSprig;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>\n vThicket=(modelMatrix*vec4(position,1.)).xyz; vSprig=${shoots?'uv':'vec2(-1.,0.)'};`)
    shader.fragmentShader=vary+'uniform sampler2D greenLeaves;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 corner=vec2(${u},${v}), tile=vec2(${s-u},${t-v});
        vec2 twig=vec2(dot(vThicket.xz,vec2(.93,.37))+.31*vThicket.y,
          dot(vThicket.xz,vec2(-.37,.93))+.69*vThicket.y)*${reed?'2.2':'3.0'};
        vec4 foliage=textureGrad(greenLeaves,corner+tile*fract(twig),tile*dFdx(twig),tile*dFdy(twig));
        float detail=1.-smoothstep(18.,100.,length(vViewPosition));
        if (vSprig.x>=0.) {
          vec4 sprig=textureGrad(greenLeaves,corner+tile*vSprig,tile*dFdx(vSprig),tile*dFdy(vSprig));
          if (sprig.a<.43) discard;
          diffuseColor.rgb*=.85+.22*sprig.g;
        } else {
          diffuseColor.rgb*=mix(1.,.85+.23*foliage.a+.22*foliage.g,detail);
        }
      `)
  }
  material.customProgramCacheKey=()=>`${reed?'verde-ripa':'verde-basso'}${shoots?'-rami':''}`
})

type Batch={vertices:number[], colors:number[], uvs:number[], indices:number[]}
const squared=(p:Point,q:Point)=>(p[0]-q[0])**2+(p[1]-q[1])**2

/** Rings are oriented so their sides face out, including the sides inside an opening. */
function ringsOf({ring,holes}:LowGrowth) {
  return [ring,...holes].map((r,i)=>{
    const ring=r.map(p=>new THREE.Vector2(...p))
    return THREE.ShapeUtils.isClockWise(ring)===(i===0)?ring:ring.reverse()
  })
}

function fits(rings:THREE.Vector2[][],free:(x:number,z:number)=>boolean,ground:Ground) {
  for (const ring of rings) for (let i=0;i<ring.length;i++) {
    const a=ring[i], b=ring[(i+1)%ring.length], n=Math.max(1,Math.ceil(a.distanceTo(b)))
    for (let j=0;j<n;j++)
      if (!free(a.x+(b.x-a.x)*j/n,a.y+(b.y-a.y)*j/n)) return false
  }
  const points=rings.flat()
  for (const face of THREE.ShapeUtils.triangulateShape(rings[0],rings.slice(1))) {
    const [a,b,c]=face.map(i=>points[i])
    const x=(a.x+b.x+c.x)/3, z=(a.y+b.y+c.y)/3
    if (!free(x,z) || Math.abs(ground(x,z)-(ground(a.x,a.y)+ground(b.x,b.y)+ground(c.x,c.y))/3)>.55) return false
  }
  return true
}

function resample(ring:Point[], inner:Point[], every:number,rand:()=>number) {
  const original:Point[]=[], cap:THREE.Vector2[]=[]
  for (const [i,[x,z]] of ring.entries()) {
    const next=(i+1)%ring.length, [a,b]=ring[next], [u,v]=inner[i], [w,t]=inner[next]
    const n=Math.ceil(Math.hypot(a-x,b-z)/every)
    for (let j=0;j<n;j++) {
      const s=j/n, p=x+(a-x)*s, q=z+(b-z)*s, tuck=.68+.3*rand()
      original.push([p,q])
      cap.push(new THREE.Vector2(p+(u+(w-u)*s-p)*tuck,q+(v+(t-v)*s-q)*tuck))
    }
  }
  return {original,cap}
}

function sprig(batch:Batch,x:number,y:number,z:number,scale:number,angle:number,color:THREE.Color,inside:Ground) {
  let dx=Math.cos(angle)*scale*.4, dz=Math.sin(angle)*scale*.4
  if (inside(x-dx,z-dz)<0 || inside(x+dx,z+dz)<0) {
    dx*=.45
    dz*=.45
    if (inside(x-dx,z-dz)<0 || inside(x+dx,z+dz)<0) return
  }
  const u=batch.vertices.length/3
  batch.vertices.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dx*.7,y+scale,z+dz*.7,x-dx*.7,y+scale,z-dz*.7)
  batch.uvs.push(0,0,1,0,1,1,0,1)
  for (const shade of [.62,.62,1,1]) batch.colors.push(color.r*shade,color.g*shade,color.b*shade)
  batch.indices.push(u,u+1,u+2,u,u+2,u+3)
}

function planting(batch:Batch,piece:LowGrowth,ground:Ground,box:THREE.Box2,rand:()=>number,color:THREE.Color,mobile:boolean) {
  const inside=spatialIndex([{...piece,top:0}],0)
  const step={bordura:.28,ripa:.34,siepe:.5,arbusti:mobile?1.35:1.04}[piece.kind]
  for (let z=box.min.y;z<box.max.y;z+=step) for (let x=box.min.x;x<box.max.x;x+=step) {
    const u=x+step*rand(), v=z+step*rand()
    if (inside(u,v)<0) continue
    const h=piece.height*(.62+.48*rand()), angle=Math.PI*rand()
    const tint=color.clone().multiplyScalar(.73+.34*rand()), y=ground(u,v)-.04
    sprig(batch,u,y,v,h,angle,tint,inside)
    sprig(batch,u,y,v,h*.82,angle+Math.PI*.5,tint,inside)
  }
}

function hedge(batch:Batch,rings:THREE.Vector2[][],height:number,ground:Ground,rand:()=>number,color:THREE.Color) {
  const width=height*.18, spacing=1.05
  const base=batch.vertices.length/3, caps:THREE.Vector2[][]=[]
  let start=0, top=-Infinity
  for (const [k,r] of rings.entries()) {
    const outline=r.map(p=>[p.x,p.y] as Point), inner=offset(outline,k?width:-width)
    const rounded=inner.some((p,i)=>squared(p,outline[i])>9*width*width)?outline:inner
    const {original,cap}=resample(outline,rounded,spacing,rand)
    caps.push(cap)
    for (const [i,[x,z]] of original.entries()) {
      const {x:a,y:b}=cap[i], floor=ground(x,z)
      const h=height*(.79+.28*rand())
      top=Math.max(top,floor+h)
      batch.vertices.push(x,floor-.13,z,x+(a-x)*.28,floor+h*.44,z+(b-z)*.28,a,floor+h,b)
      const tint=.87+.23*rand()
      for (const shade of [.56,.77,1.01]) batch.colors.push(color.r*shade*tint,color.g*shade*tint,color.b*shade*tint)
      const u=base+3*(start+i), v=base+3*(start+(i+1)%original.length)
      batch.indices.push(u,v,v+1,u,v+1,u+1,u+1,v+1,v+2,u+1,v+2,u+2)
    }
    start+=original.length
  }
  const points=caps.flat()
  for (const [i,j,k] of THREE.ShapeUtils.triangulateShape(caps[0],caps.slice(1))) {
    const a=points[i], b=points[j], c=points[k]
    const positive=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)>0
    batch.indices.push(base+i*3+2,base+(positive?k:j)*3+2,base+(positive?j:k)*3+2)
  }
  return top
}

/** Adds the plants seen from above, giving tall hedges the same footprint for sight and movement. */
export function lowGrowth(scene:THREE.Scene,pieces:LowGrowth[],ground:Ground,free:(x:number,z:number)=>boolean,mobile:boolean) {
  const patches:LowGrowth[]=[], hedges:Obstacle[]=[], batches=new Map<number,Batch>()
  for (const piece of pieces) {
    const rings=ringsOf(piece)
    if (!fits(rings,free,ground)) continue
    const [x,z]=piece.ring[0], solid=piece.kind==='siepe' && piece.measured
    const kind=solid?0:piece.kind==='ripa'?2:1, sector=(Math.floor(x/96)+1024*Math.floor(z/96))*4+kind
    let batch=batches.get(sector)
    if (!batch) batches.set(sector,batch={vertices:[],colors:[],uvs:[],indices:[]})
    const rand=random(Math.round(2963+x*419+z*753)), color=new THREE.Color(palette[piece.kind]).multiplyScalar(.88+.21*rand())
    const before=batch.indices.length
    if (solid) {
      const top=hedge(batch,rings,piece.height,ground,rand,color)
      if (piece.height>=.9) hedges.push({ring:piece.ring,holes:piece.holes,top})
    } else planting(batch,piece,ground,new THREE.Box2().setFromPoints(rings[0]),rand,color,mobile)
    if (batch.indices.length===before) continue
    patches.push(piece)
  }
  const materials=[0,1,2].map(kind=>leaves(new THREE.MeshLambertMaterial({
    vertexColors:true,side:kind?THREE.DoubleSide:THREE.FrontSide
  }),kind===2,!!kind))
  for (const [key,{vertices,colors,uvs,indices}] of batches) {
    if (!indices.length) continue
    const kind=key&3
    const meshGeo=new THREE.BufferGeometry()
    meshGeo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
    meshGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    if (kind) meshGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2))
    meshGeo.setIndex(indices)
    meshGeo.computeVertexNormals()
    meshGeo.computeBoundingBox()
    const mesh=new THREE.Mesh(meshGeo,materials[kind])
    mesh.name='Verde basso'
    mesh.castShadow=kind===0
    mesh.receiveShadow=true
    mesh.userData={zone:meshGeo.boundingBox,range:mobile?84:175}
    scene.add(mesh)
  }
  const at=spatialIndex(patches.map(p=>({...p,top:0})),0)
  return {patches,hedges,contains:(x:number,z:number)=>at(x,z)===0}
}
