import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { type Ground, type Obstacle, type Point, rad, random } from './geo.ts'
import { projectSurface, surface } from './materials.ts'

type Vec = [number,number,number]
type Finish = 'wall'|'roof'|'plain'

function blocks() {
  const batches:Record<Finish,THREE.BufferGeometry[]>={wall:[],roof:[],plain:[]}
  const colors = new THREE.Color()
  function piece(geo:THREE.BufferGeometry, color:number, finish:Finish='wall') {
    const g=geo.index ? geo.toNonIndexed() : geo
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    const pos=g.getAttribute('position'), tint=new Float32Array(pos.count*3)
    colors.setHex(color)
    for (let i=0;i<pos.count;i++) {
      const light=.84+.16*THREE.MathUtils.smoothstep(pos.getY(i),-3,3)
      tint[i*3]=colors.r*light
      tint[i*3+1]=colors.g*light
      tint[i*3+2]=colors.b*light
    }
    g.setAttribute('color',new THREE.BufferAttribute(tint,3))
    projectSurface(g,finish==='roof'?4.5:6.4)
    batches[finish].push(g)
    if (g!==geo) geo.dispose()
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,finish:Finish='wall',angle=0) {
    piece(new THREE.BoxGeometry(w,h,d).rotateY(angle).translate(x,y+h/2,z),color,finish)
  }
  function face(points:Vec[],color:number,finish:Finish='wall') {
    const g=new THREE.BufferGeometry()
    const vertices:number[]=[]
    for(let i=1;i<points.length-1;i++) vertices.push(...points[0],...points[i],...points[i+1])
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
    piece(g,color,finish)
  }
  function flush() {
    const group=new THREE.Group()
    for (const key of ['wall','roof','plain'] as const) {
      const parts=batches[key]
      const g=mergeGeometries(parts)
      const map=key==='plain'?null:surface(key==='roof'?'roof':'stone')
      const mesh=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,map,side:THREE.DoubleSide}))
      mesh.castShadow=mesh.receiveShadow=true
      group.add(mesh)
      for (const part of parts) part.dispose()
    }
    return group
  }
  return {piece,box,face,flush}
}

export function addCastle(scene: THREE.Scene,ground: Ground):Obstacle[] {
  const origin:Point=[-77,346], yaw=11*rad, base=ground(...origin)+4.8
  const toWorld=([x,z]:Point):Point=>[origin[0]+x*Math.cos(yaw)+z*Math.sin(yaw),origin[1]-x*Math.sin(yaw)+z*Math.cos(yaw)]
  const {piece,box,face,flush}=blocks()
  const solids:Obstacle[]=[]
  const block=(x1:number,z1:number,x2:number,z2:number,h:number)=>{
    const loop:Point[]=[[x1,z1],[x1,z2],[x2,z2],[x2,z1]]
    solids.push({ring:loop.map(toWorld),top:base+h})
  }
  const rng=random(1953)
  const tuff=0xd6b788, stone=0xb69b77, trim=0xe6ca9e, dark=0x342f28, clay=0xcf7853
  const paving=0xceb997, iron=0x5a5b56, glass=0x36434a

  // The battered wall runs down into the measured slope on every side.
  const court:Point[]=[[-23.8,-37.4],[.2,-39.2],[20,-39.2],[20,-21],[17.6,-21],[17.6,27.7],[22.7,30],[22.7,37.3],[15.2,38],[12.5,33],[-22.7,33],[-23.7,14],[-25.2,-9]]
  const rim:Point[]=court.map(([x,z])=>[x*1.22,z*1.1])
  const s=new THREE.Shape(court.map(([x,z])=>new THREE.Vector2(x,-z)))
  piece(new THREE.ExtrudeGeometry(s,{depth:.28,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,-.28,0),paving)
  for (let i=0;i<court.length;i++) {
    const j=(i+1)%court.length
    const a=court[i], b=court[j], c=rim[j], d=rim[i]
    const bottom=(p:Point):Vec=>[p[0],Math.min(-8,ground(...toWorld(p))-base-4),p[1]]
    const at=(p:Point,y:number):Vec=>[p[0],y,p[1]]
    face([at(a,0),at(b,0),bottom(c),bottom(d)],i%3?stone:0xab9570)
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.3)
    for (let k=0;k<n;k++) {
      const f=(k+rng())/n, v=.12+rng()*.49
      const x=THREE.MathUtils.lerp(a[0],b[0],f)*(1+v*.22)
      const z=THREE.MathUtils.lerp(a[1],b[1],f)*(1+v*.1)
      if (rng()>.57) continue
      const radius=.28+rng()
      piece(new THREE.IcosahedronGeometry(1,0).scale(radius,radius*.65,radius).translate(x,-8*v,z),rng()<.4?0x667339:0x868541,'plain')
    }
  }
  solids.push({ring:rim.map(toWorld),top:base+.6})
  box(-8.6,0,1.3,25.9,.05,30.2,0xbcaa8d)
  box(-9,.055,1,18,.035,22,0xcab899)
  for(const x of [-18.15,.15]) box(x,.08,1,.28,.05,22.5,trim)
  for(const z of [-10.2,12.2]) box(-9,.08,z,18.3,.05,.28,trim)

  function windowAt(x:number,y:number,z:number,w:number,h:number,angle=0) {
    const offset=(v:number):Point=>[x+Math.sin(angle)*v,z+Math.cos(angle)*v]
    box(x,y,z,w+.32,h+.33,.12,trim,'wall',angle)
    const [ex,ez]=offset(.09)
    box(ex,y+.12,ez,w,h,.09,dark,'plain',angle)
    const [gx,gz]=offset(.15)
    box(gx,y+.2,gz,w*.86,h-.15,.05,glass,'plain',angle)
    box(gx,y+.03,gz,w+.42,.15,.4,trim,'wall',angle)
    if (w>1) box(gx,y+.14,gz,.055,h,.1,iron,'plain',angle)
  }

  function gable(x:number,z:number,y:number,w:number,d:number,rise:number) {
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2
    face([[a,y,l],[a,y,r],[x,y+rise,r],[x,y+rise,l]],clay,'roof')
    face([[x,y+rise,l],[x,y+rise,r],[b,y,r],[b,y,l]],clay,'roof')
    face([[a,y,l],[x,y+rise,l],[b,y,l]],stone)
    face([[a,y,r],[b,y,r],[x,y+rise,r]],stone)
    box(x,y+rise-.06,z,.23,.17,d+.06,0xb86a44,'plain')
    for (const u of [a,b]) box(u,y-.19,z,.19,.2,d,0x927951)
  }

  // Three open arches at the north portico, with a recessed door and spandrels.
  const front=-37.25
  box(-17.05,-.8,-26.1,12.1,12.4,22.3,0xb89c75)
  box(10.2,-1,-30.5,19,14.4,16.3,0xc1aa83)
  box(-5.3,-.4,-24.3,11.55,10.6,20.7,stone)
  box(-5.3,5.55,-35.8,11.55,4.65,3,stone)
  for(let i=0;i<=3;i++) {
    const x=-11+i*3.86
    box(x,0,front+1.3,.86,4.3,2.7,tuff)
    box(x,0,front+1.3,1.06,.36,2.9,trim)
    box(x,3.8,front+1.3,1.06,.27,2.9,trim)
    if(i===3) continue
    const center=x+1.93
    const point=(k:number,r:number,z:number):Vec=>[center+Math.cos(k*Math.PI/14)*r,4+Math.sin(k*Math.PI/14)*r,z]
    for(let k=0;k<14;k++) {
      const a=point(k,1.5,front-.05), b=point(k+1,1.5,front-.05)
      face([a,b,[b[0],5.65,front],[a[0],5.65,front]],stone)
      face([a,b,point(k+1,1.5,front+3),point(k,1.5,front+3)],0x897052)
      face([point(k,1.49,front-.09),point(k+1,1.49,front-.09),point(k+1,1.8,front-.09),point(k,1.8,front-.09)],k%2?trim:tuff)
    }
    box(center,0,front+2.56,2.1,3.45,.12,dark,'plain')
    windowAt(center,6.45,front-.05,1.06,2.67,Math.PI)
  }
  for(const x of [6.8,12.9]) for(const y of [2.4,8.15]) windowAt(x,y,-38.7,1.67,2.52,Math.PI)
  for(const z of [-33.5,-27.9]) windowAt(19.73,6.2,z,1.02,2.34,Math.PI/2)
  windowAt(-15.1,6.3,-37.3,.45,2,Math.PI)
  gable(-17.05,-26.1,11.6,12.25,22.6,1.65)
  gable(10.2,-30.5,13.4,19.3,16.6,1.95)
  gable(-5.3,-25.5,10.2,11.68,23.7,1.37)
  box(-17,.1,-14.3,12,10.4,1.15,stone)
  for(const x of [-19.9,-14.5,-9,-3.6]) windowAt(x,4.5,x< -11?-13.7:-13.93,1.13,2.5)
  box(-5.2,.03,-41,3.75,.29,8,paving)
  for(let j=0;j<30;j++) {
    const z=-45.05-j*.35
    const depth=base-ground(...toWorld([-5.2,z]))+1.5
    box(-5.2,-depth,z,4,Math.max(.15,depth+.22-.18*j),.37,tuff)
    if (j%3===0) for(const x of [-7,-3.4]) box(x,.21-.18*j,z,.07,1.13,.07,iron,'plain')
  }
  for(const x of [-7,-3.4]) {
    for(let j=0;j<6;j++) box(x,.22,-37.5-j*1.45,.07,1.1,.07,iron,'plain')
    for(const y of [.53,.84,1.3]) box(x,y,-41,.07,.07,7.44,iron,'plain')
    for (const y of [-1.25,-1.7,-2.05]) {
      piece(new THREE.BoxGeometry(.08,.08,11.8).rotateX(-Math.atan(.18/.35)).translate(x,y,-50),iron,'plain')
    }
  }
  block(-23.3,-37.4,1,-13.5,13.35)
  block(.6,-39.1,20,-21.6,15.55)
  block(-7.3,-49.4,-3.1,-37.2,1.5)
  block(-7.3,-55.5,-3.1,-49.4,-.7)

  // The small northern annex joins the platform at the lower entrance level.
  box(13.25,-9,-53.45,11.1,7.8,12.7,stone)
  box(13.25,-1.2,-53.45,11.3,.28,12.9,tuff)
  for(const x of [7.9,18.55]) box(x,-.92,-53.45,.46,.54,12.8,stone)
  for(const z of [-59.55,-47.3]) box(13.25,-.92,z,10.6,.54,.42,stone)
  box(17,-9,-43,2.6,8.35,8.66,stone)
  box(7.7,-5.75,-53.55,.14,3.2,2.35,dark,'plain')
  for (const x of [10.5,15.9]) windowAt(x,-4.6,-59.86,.8,1.6,Math.PI)
  block(7.55,-60,19,-46.9,-.35)
  block(15.7,-47,18.3,-38.7,-.6)

  // Long eastern range and surviving stone wall opposite the open courtyard.
  box(10.45,-1.05,3,13,9.65,51.3,0xcab08a)
  box(10.45,8.61,3,12.6,.15,51.25,0xad977a)
  for(const x of [4.1,16.88]) {
    box(x,8.6,3,.67,1.08,51.5,stone)
    box(x,9.65,3,.81,.19,51.6,tuff)
  }
  for(let i=0;i<6;i++) {
    const z=-17.5+i*7.9
    windowAt(17,4.6,z,.59,2.16,Math.PI/2)
    if (i===0) continue
    box(3.88,.18,z, .22,4.86,2.7,tuff)
    box(3.73,.19,z,.14,4.22,2.21,dark,'plain')
    box(3.59,4.44,z,.38,.28,3.03,trim)
  }
  for(let i=0;i<18;i++) {
    const z=-21.8+i*2.7
    box(17.09,7.7,z,.45,.48,.47,i%2?0xa38a67:stone)
  }
  for(const x of [5.1,14.9]) for (let j=0;j<4;j++) {
    box(x,8.72,-9+j*8,1.03,.22,2.7,0x766956)
    box(x,8.95,-9+j*8,.89,.06,2.5,0x526372,'plain')
  }
  block(3.5,-22.9,17.6,29,10.1)
  box(-4.4,-1,24.3,35.6,10.4,15.6,0xb49b7b)
  box(-4.4,9.38,24.3,35.7,.32,15.7,tuff)
  box(-4.4,9.7,24.3,34.8,.11,14.8,0x918271)
  for(const z of [16.8,31.8]) box(-4.4,9.65,z,35.7,.56,.63,0xb09873)
  for (const x of [-17,-7,7.6]) windowAt(x,3.35,32.15,.78,3.82)
  for (const x of [-16,-9,-2]) windowAt(x,2.4,16.45,1.59,3.54,Math.PI)
  block(-22.3,16.2,13.6,32.7,10.3)

  const octagon:Point[]=[]
  for(let j=0;j<8;j++) {
    const theta=Math.PI/8+j*Math.PI/4
    octagon.push([18.48+Math.sin(theta)*5.99,33.3+Math.cos(theta)*5.99])
  }
  for(const [y,h,r1,r2,color] of [[-10,10,6,7.5,0xae9372],[0,10.4,5.95,6,0xe2c393],[10.4,.43,6.11,6.11,trim],[10.83,.08,5.48,5.48,0xb19c7e]]) {
    piece(new THREE.CylinderGeometry(r1,r2,h,8,1,false,Math.PI/8).translate(18.48,y+h/2,33.3),color)
  }
  for(const j of [0,2,3]) {
    const theta=j*Math.PI/4
    windowAt(18.48+Math.sin(theta)*5.55,6.26,33.3+Math.cos(theta)*5.55,.38,1.36,theta)
  }
  solids.push({ring:octagon.map(toWorld),top:base+11})
  for (let j=0;j<33;j++) {
    const z=-14.4+j*.95
    const h=1.35+rng()*.59+(j<6?1.6:j>26?2.45:0)
    box(-22.66,-.1,z,1.25,h,1,stone)
    box(-22.65,h-.1,z,1.35,.17,.99,tuff)
  }
  box(-21.75,0,3.8,5.8,4.7,7.96,stone)
  box(-21.75,4.68,3.8,6,.25,8.1,tuff)
  box(-18.78,.11,3.8,.14,2.78,1.78,dark,'plain')
  for(let i=0;i<14;i++) box(-17.55,0,8.1-i*.52,2.25,.25+i*.31,.53,stone)
  block(-24,-14.6,-16.3,16.9,5.05)

  const group=flush()
  group.name='Castello normanno-svevo'
  group.position.set(origin[0],base,origin[1])
  group.rotation.y=yaw
  scene.add(group)
  return solids
}
