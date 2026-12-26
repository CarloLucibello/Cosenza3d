import * as THREE from 'three'
import { type Ground, type Network, type Point, type Obstacle, dist, mix } from './geo.ts'

type Vec = [number,number,number]

export function crossings(scene: THREE.Scene, bridges: Network['bridges'], ground: Ground) {
  const shapes: [THREE.Matrix4,number][] = []
  const obstacles: Obstacle[]=[]
  const up = new THREE.Vector3(0,1,0)
  function beam(a:Vec,b:Vec,width:number,depth:number,tint:number) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b)
    const u = end.clone().sub(start), length=u.length()
    if (length<.001) return
    u.normalize()
    const w = Math.abs(u.y)>.999 ? new THREE.Vector3(0,0,1) : u.clone().cross(up).normalize()
    const v=w.clone().cross(u)
    const m=new THREE.Matrix4().makeBasis(u.multiplyScalar(length),v.multiplyScalar(depth),w.multiplyScalar(width))
    m.setPosition(start.lerp(end,.5))
    shapes.push([m,tint])
  }
  for (const {p,w,kind,id} of bridges) {
    const a=p[0], b=p[p.length-1], length=dist(a,b)
    if (length<3) continue
    const railway=kind==='narrow_gauge' || kind==='rail'
    const truss=id===112628063
    const alarico=id===36913600
    const dx=(b[0]-a[0])/length, dz=(b[1]-a[1])/length
    const point = (s:number,t:number):Point => [a[0]+s*dx-t*dz,a[1]+s*dz+t*dx]
    const ya=ground(...a), yb=ground(...b)
    let deck=Math.max(ya,yb)+.35
    for (let s=1;s<length;s+=1.8) {
      for (const t of [-1,0,1]) deck=Math.max(deck,ground(...point(s,t*w*.5))+.28)
    }
    const spans=truss ? 3 : alarico ? 4 : Math.max(1,Math.round(length/29))
    const segment=length/spans
    const pos=(s:number,t:number,h:number):Vec => {
      const [x,z]=point(s,t)
      return [x,deck+h,z]
    }
    const strip=(s1:number,s2:number,t:number,h:number,width:number,depth:number,tint:number) =>
      beam(pos(s1,t,h),pos(s2,t,h),width,depth,tint)
    const pillar=(s:number,t:number,y1:number,y2:number,width:number,thickness:number,tint:number) =>
      strip(s-thickness/2,s+thickness/2,t,(y1+y2)/2,width,y2-y1,tint)
    const block=0x9c9081, stone=0xc4b49d, steel=0x504a42, rust=0x884b31
    strip(0,length,0,-.55,w,1.05,railway?steel:block)
    strip(0,length,0,0,w-.2,.09,railway?0x604e40:0x817e79)
    for (let i=0;i<=spans;i++) {
      const s=i*segment
      const bottom=Math.min(ground(...point(s,0)),ground(...point(s,-w*.5)),ground(...point(s,w*.5)))-deck-3
      pillar(s,0,bottom,-.9,w*.87,alarico?3.5:2,block)
      pillar(s,0,-1.7,-.85,w+1,alarico?5:3.3,stone)
      if (i===spans || railway || segment<13) continue
      for (const side of [-1,1]) {
        const recess=alarico?5.3:3
        for (let j=0;j<12;j++) {
          const arc=(k:number)=>pos(s+segment*k/12,side*w*.385,-1.15-recess*(2*k/12-1)**2)
          beam(arc(j),arc(j+1),1.1,.94,stone)
        }
      }
    }
    for (const side of [-1,1]) {
      if (railway) {
        strip(0,length,side*.475,.17,.1,.17,0x302a26)
        strip(0,length,side*w*.47,.49,.11,.15,rust)
        if (truss) {
          const t=side*(w*.5+.35)
          for (const h of [-1.6,1.7]) strip(0,length,t,h,.32,.31,rust)
          for (let i=0;i<spans;i++) {
            const s=i*segment
            for (let j=0;j<11;j++) {
              const x=s+j*segment/11
              const y=x+segment/11
              beam(pos(x,t,-1.58),pos(y,t,1.68),.17,.23,rust)
              beam(pos(x,t,1.68),pos(y,t,-1.58),.16,.19,0xad6b43)
            }
            pillar(s,t,-1.6,1.7,.3,.44,steel)
          }
          pillar(length,t,-1.6,1.7,.3,.44,steel)
        }
        continue
      }
      const t=side*(w/2-.16)
      const sidewalk=w>6?1.18:.43
      strip(0,length,side*(w-sidewalk)/2,.115,sidewalk,.23,stone)
      strip(0,length,side*w/2,-.55,.25,.49,stone)
      for (const h of [.65,1.21]) strip(0,length,t,h,.10,.10,steel)
      for (let s=0;s<length;s+=2.2) pillar(s,t,.2,1.26,.105,.115,steel)
      if (w<7) continue
      for (let s=6;s<length-3;s+=20) {
        pillar(s,t,.18,4.8,.135,.145,steel)
        pillar(s,t,.19,1.14,.28,.28,steel)
        beam(pos(s,t,4.74),pos(s,t-side*.8,5.15),.13,.14,steel)
        pillar(s,t-side*.81,4.93,5.19,.51,.5,0xf7e4b7)
        pillar(s,t-side*.81,5.19,5.28,.6,.55,steel)
      }
    }
    if (railway) {
      for (let s=.5;s<length;s+=.9) beam(pos(s,-.9,.09),pos(s,.9,.09),.2,.11,0x9c7d5f)
    } else if (w>=7) {
      for (let s=2;s<length-3;s+=6) strip(s,s+3,0,.056,.14,.026,0xe7d8b8)
    }
    for (const side of [-1,1]) {
      const s=side<0 ? 0:length
      const approach=Math.min(28,Math.max(3, (deck-(side<0?ya:yb))*2.3))
      const [x,z]=point(s+side*approach,0)
      const h=ground(x,z)-deck
      beam(pos(s,0,-.37),pos(s+side*approach,0,h-.33),w,.76,railway?steel:0x918b82)
      obstacles.push({ring:[point(s,-w/2),point(s,w/2),point(s+side*approach,w/2),point(s+side*approach,-w/2)],top:deck+Math.max(0,h)})
    }
    const t=w/2+.5
    obstacles.push({ring:[point(0,-t),point(0,t),point(length,t),point(length,-t)],top:deck+(truss?2:1.28)})
  }
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),shapes.length)
  const c=new THREE.Color()
  shapes.forEach(([m,tint],i)=>{
    mesh.setMatrixAt(i,m)
    mesh.setColorAt(i,c.setHex(tint))
  })
  mesh.castShadow=mesh.receiveShadow=true
  scene.add(mesh)
  return obstacles
}
