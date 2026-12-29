import * as THREE from 'three'
import { up } from '../../buildings.ts'
import { mix, type Ground, type Obstacle } from '../../geo.ts'
import type { Frame, Kit, P2, P3 } from '../kit.ts'
import { postRing, type Seating } from './marulla-gradinate.ts'

// Canopy outlines and top heights above the pitch from the 2009 LiDAR.
const west:P2[]=[[56,-90],[44,-94.5],[11,-98.5],[-24,-97.5],[-56,-92.5],[-58,-84],[-56,-70],[-34,-72],[0,-74],[22,-74],[52,-69],[56,-78]]
const east:P2[]=[[53,69.5],[48,67.5],[27,72.5],[-2.5,74.5],[-28,72.5],[-54,67.5],[-56,76.5],[-27,82.5],[23,82.5],[45,77.5],[52,78.5]]
const westBack=(u:number)=>-96.7+6*(u/56)**2
const eastBack=(u:number)=>81.2-6.1*(u/53)**2
const westEaves:P2[]=[[-56,-70],[-34,-72],[0,-74],[22,-74],[52,-69]]

export function beam(kit:Kit,material:string,a:P3,b:P3,width:number) {
  const axis=new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a))
  const length=axis.length(), rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize())
  const matrix=new THREE.Matrix4().makeRotationFromQuaternion(rotation)
    .setPosition((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
  kit.add(material,new THREE.BoxGeometry(width,length,width),matrix)
}

function slab(kit:Kit,f:Frame,outline:P2[],top:number,thickness:number,surface:string,edge:string,obstacles:Obstacle[]) {
  const ring=outline.map(([u,v])=>f.p2(u,v))
  kit.prism(edge,ring,top-thickness,top,surface)
  kit.cap('roofUnder',ring,top-thickness,[],true)
  obstacles.push({ring,top,overhead:true})
}

function upperTier(kit:Kit,f:Frame,y:number,seats:Seating,obstacles:Obstacle[],side:-1|1) {
  const covered=side===-1, n=covered?12:9, half=covered?52:50
  const first=y+(covered?5.85:5.35), last=y+(covered?13.15:9.55)
  const front=(u:number)=>side*((covered?74.7:72.4)-4.5*(u/half)**2)
  const back=covered?westBack:eastBack
  const edge=(u:number,k:number)=>mix(front(u),back(u)-side*(covered?5.4:1.55),k/n)
  const h=(k:number)=>mix(first,last,k/n)
  const p=(u:number,k:number,height:number)=>f.p3(u,height,edge(u,k))
  const [x0,z0]=f.p2(0,0), [x,z]=f.p2(0,-side)
  const inward:P3=[x-x0,0,z-z0]
  for (let u=-half;u<half;u+=2) {
    const end=u+2, i=(u+half)/2, a=f.p2(u,front(u)), b=f.p2(end,front(end))
    for (let k=0;k<n;k++) {
      const top=h(k+1), left=p(u,k,top), right=p(end,k,top), far=p(end,k+1,top), near=p(u,k+1,top)
      kit.face('concrete',up,left,right,far,near)
      kit.face('concrete',inward,p(u,k,h(k)),p(end,k,h(k)),right,left)
      const gap=i%7===0?.68:0, nextGap=i%7===6?.68:0
      seats.row(left,right,far,near,u+k*.37,covered && Math.abs(u)>9?2:3,gap,nextGap,.43)
    }
    kit.panel('fascia',a,b,y+3.45,first,[x-x0,z-z0],0)
    if (i%2===0) {
      const v=front(u+.35), q=front(end-.35), door=i%6===0
      kit.panel('opening',f.p2(u+.35,v),f.p2(end-.35,q),door?y+3.51:first-.64,first-.24,[x-x0,z-z0],.035)
    }
    kit.cap('concrete',[f.p2(u,edge(u,n)),f.p2(end,edge(end,n)),f.p2(end,back(end)),f.p2(u,back(u))],last)
    kit.panel('railBase',a,b,first,first+.64,[x-x0,z-z0],.04)
    kit.panel('guard',a,b,first+.97,first+1.03,[x-x0,z-z0],.035)
    kit.prism('guard',postRing(a,.04),first+.55,first+1.04)
  }
  for (const u of [-half,half]) {
    const [ex,ez]=f.p2(Math.sign(u),0), out:P3=[ex-x0,0,ez-z0]
    for (let k=0;k<n;k++) kit.face('fascia',out,p(u,k,y+3),p(u,k+1,y+3),p(u,k+1,h(k+1)),p(u,k,h(k+1)))
    kit.face('fascia',out,p(u,n,y+3),f.p3(u,y+3,back(u)),f.p3(u,last,back(u)),p(u,n,last))
  }
  const arc=(from:number,to:number,line:(u:number)=>number)=>[from,(from+to)/2,to].map(u=>f.p2(u,line(u)))
  for (let u=-half;u<half;u+=20) {
    const end=Math.min(u+20,half)
    for (const [k,j] of [[0,Math.floor(n/2)],[Math.floor(n/2),n]])
      obstacles.push({ring:[...arc(u,end,s=>edge(s,k)),...arc(u,end,s=>edge(s,j)).reverse()],top:h(j)})
    obstacles.push({ring:[...arc(u,end,s=>edge(s,n)),...arc(u,end,back).reverse()],top:last})
  }
}

function westLattice(kit:Kit,f:Frame,top:number) {
  const front=(u:number)=>{
    const i=westEaves.findIndex(([end])=>u<=end)
    const [a,v]=westEaves[Math.max(i-1,0)], [b,w]=westEaves[Math.max(i,0)]
    return b===a?v:mix(v,w,(u-a)/(b-a))
  }
  const leading=(u:number)=>f.p3(u,top-.28,front(u))
  const ridge=(u:number)=>f.p3(u,top-3.1,front(u)-4.2)
  const anchor=(u:number)=>f.p3(u,top-3.1,westBack(u))
  const spine=(u:number,h:number)=>f.p3(u,h,mix(front(u),westBack(u),.56))
  const seam=(u:number,d:number)=>f.p3(u,top+.018,mix(front(u),westBack(u),.56)+d)
  for (let u=-56;u<52;u+=6) {
    const mid=u+3, next=u+6
    beam(kit,'truss',leading(u),ridge(mid),.13)
    beam(kit,'truss',ridge(mid),leading(next),.13)
    beam(kit,'truss',ridge(u),ridge(next),.17)
    beam(kit,'truss',ridge(mid),anchor(mid),.19)
    const backTop=f.p3(mid,top-.25,westBack(mid))
    const centre=spine(mid,top-.26)
    beam(kit,'truss',leading(mid),centre,.12)
    beam(kit,'truss',centre,backTop,.12)
    beam(kit,'truss',anchor(mid),centre,.14)
    beam(kit,'truss',ridge(mid),centre,.12)
    beam(kit,'truss',spine(u,top-2.95),centre,.12)
    beam(kit,'truss',centre,spine(next,top-2.95),.12)
    beam(kit,'truss',spine(u,top-2.95),spine(next,top-2.95),.14)
    beam(kit,'truss',anchor(u),anchor(next),.16)
    beam(kit,'truss',anchor(u),backTop,.12)
    beam(kit,'truss',backTop,anchor(next),.12)
    if (u>-56) kit.face('roofJoin',up,seam(u,-.19),seam(next,-.19),seam(next,.19),seam(u,.19))
  }
}

function pressBox(kit:Kit,f:Frame,y:number,obstacles:Obstacle[]) {
  const start=-36, end=29, front=-87.5, back=-93.3, bottom=y+14.65, top=y+17.25
  const ring=f.rect(start,end,back,front), a=f.p2(start,front), b=f.p2(end,front)
  const [x,z]=f.p2(0,0), [dx,dz]=f.p2(0,1), inward:P2=[dx-x,dz-z]
  kit.prism('press',ring,bottom,top)
  kit.cap('truss',ring,bottom,[],true)
  obstacles.push({ring,top,overhead:true})
  kit.panel('truss',a,b,bottom,bottom+.17,inward,.05)
  for (let u=start;u<end;u+=5) {
    const left=f.p2(u+.1,front), right=f.p2(u+4.9,front)
    kit.panel('edge',left,right,bottom+.95,top-.16,inward,.05)
    kit.panel(u<-11?'opening':'glass',f.p2(u+.23,front),f.p2(u+4.77,front),bottom+1.08,top-.28,inward,.07)
    kit.panel('truss',f.p2(u-.06,front),f.p2(u+.06,front),bottom,top,inward,.09)
    if ((u-start)%20===0) {
      beam(kit,'truss',f.p3(u,bottom,front),f.p3(u,y+12.4,back),.26)
      beam(kit,'truss',f.p3(u,top,front),f.p3(u,y+19.6,front),.16)
    }
    if (u>=-11) {
      kit.panel('edge',f.p2(u+2.42,front),f.p2(u+2.56,front),bottom+1.05,top-.22,inward,.09)
      const a=f.p3(u+.4,bottom+1.12,front+.075), b=f.p3(u+1.83,top-.29,front+.075)
      beam(kit,'glassFrame',a,b,.054)
    }
    if ((u-start)%10===0) kit.prism('opening',f.rect(u+1.9,u+2.4,front-1,front-.8),bottom-.13,bottom)
  }
  for (const u of [-21,16]) {
    const steps=10, run=5.1/steps, rise=2.2/steps
    for (let k=0;k<steps;k++) {
      const v=back+k*run, h=bottom-2.2+(k+1)*rise
      kit.prism('truss',f.rect(u,u+1.3,v,v+run),h-.10,h)
    }
    beam(kit,'truss',f.p3(u,bottom-2.34,back),f.p3(u,bottom-.18,front-.7),.12)
    beam(kit,'guard',f.p3(u,bottom-1.28,back),f.p3(u,bottom+.95,front-.7),.045)
    const along=(x:number)=>f.rect(x,x+1.3,back,front-.65)
    obstacles.push({ring:along(u),top:bottom+1,overhead:true})
  }
}

function serviceRooms(kit:Kit,f:Frame,y:number,ground:Ground,obstacles:Obstacle[]) {
  for (const {start,end,near,far,height} of [
    {start:-66,end:-55,near:-67,far:-78,height:6.25},
    {start:-64,end:-55,near:65,far:74,height:5.25}
  ]) {
    const ring=f.rect(start,end,near,far), top=y+height, side=Math.sign(near)
    const [cx,cz]=f.p2(0,0), a=f.p2(start,near), inward:P2=[cx-a[0],cz-a[1]]
    kit.prism('fascia',ring,(x,z)=>Math.min(y+2.45,ground(x,z)-.2),top-.18)
    kit.prism('roofJoin',f.rect(start-.18,end+.18,near-side*.18,far+side*.18),top-.18,top)
    for (const [offset,width,base] of [[.85,1.15,2.52],[3.3,1.45,3.54],[6,1.15,2.52]])
      kit.panel('opening',f.p2(start+offset,near),f.p2(start+offset+width,near),y+base,y+4.49,inward,.035)
    obstacles.push({ring,top})
  }
}

export function covers(kit:Kit,f:Frame,y:number,ground:Ground,seats:Seating,obstacles:Obstacle[]) {
  const westTop=y+21.35, eastTop=y+11.45
  slab(kit,f,west,westTop,.27,'roof','roofEdge',obstacles)
  slab(kit,f,east,eastTop,.46,'whiteRoof','whiteRoof',obstacles)
  upperTier(kit,f,y,seats,obstacles,-1)
  upperTier(kit,f,y,seats,obstacles,1)
  westLattice(kit,f,westTop)
  pressBox(kit,f,y,obstacles)
  serviceRooms(kit,f,y,ground,obstacles)
  const [cx,cz]=f.p2(0,0)
  for (const side of [-1,1]) {
    const west=side===-1, back=west?westBack:eastBack
    for (let u=-52;u<52;u+=4) {
      const end=u+4, a=f.p2(u,back(u)), b=f.p2(end,back(end)), inward:P2=[cx-a[0],cz-a[1]]
      const ring=[a,b,f.p2(end,back(end)+side*.32),f.p2(u,back(u)+side*.32)]
      const top=west?westTop-3.1:eastTop-1
      const material=west && (u<-38 || u>=36)?'redWall':'rear'
      kit.prism(material,ring,(x,z)=>ground(x,z)-.35,top)
      const floor=y+(west?13.15:9.55)
      if (west) {
        const left=f.p2(u+.4,back(u+.4)), right=f.p2(end-.4,back(end-.4))
        kit.panel(u%8===0?'opening':'press',left,right,floor+.15,top-1.18,inward,.06)
        if (u>=-36 && u<32) kit.prism('roofUnder',ring,top,westTop-.27)
      }
      if (west || u<48) {
        const v=back(u)+side*.12, post=f.rect(u-.14,u+.14,v-.18,v+.18)
        const beamTop=west?top:eastTop-.46
        kit.prism(west?'truss':'fascia',post,Math.min(ground(...a)-.35,floor),beamTop)
        obstacles.push({ring:post,top:beamTop})
      }
      obstacles.push({ring,top})
    }
  }
}
