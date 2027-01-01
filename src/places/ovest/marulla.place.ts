import * as THREE from 'three'
import { up, type BuildingPart } from '../../buildings.ts'
import { mix, random, type Ground, type Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { Kit, frame, paint, type Frame, type P2, type P3 } from '../kit.ts'
import { postRing, seating, terraces, type Terraces } from './marulla-gradinate.ts'
import { bar, enclosure, netting } from './marulla-recinto.ts'
import { beam, covers } from './marulla-tribune.ts'
import { inner, lane, lanes, oval, stadium } from './pista.ts'

const id='3492258727714c79-0', cx=-2430.62, cz=-2243.5
const halfLength=52.5, halfWidth=34, pitchLevel=.17

function grass(f:Frame,y:number) {
  const size=128, pixels=new Uint8Array(size*size*4), rand=random(31)
  for (let j=0;j<size;j++) for (let i=0;i<size;i++) {
    const mowing=Math.floor(j/8)%2?4:-4
    const greens=mowing+2*Math.sin(i*.14+j*.05)*Math.sin(j*.13)+Math.sin(i*.28-j*.34)+10*(rand()-.5)
    pixels.set([83+greens,114+greens,61+greens,255],4*(j*size+i))
  }
  const map=new THREE.DataTexture(pixels,size,size)
  map.colorSpace=THREE.SRGBColorSpace
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.magFilter=THREE.LinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  const geometry=new THREE.PlaneGeometry(2*halfWidth,2*halfLength).rotateX(-Math.PI/2)
  geometry.applyMatrix4(f.matrix(0,y+pitchLevel,0))
  const mesh=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({map}))
  mesh.name='Manto erboso del Marulla'
  mesh.receiveShadow=true
  return mesh
}

function fieldLines(kit:Kit,f:Frame,y:number) {
  const w=.075, level=y+pitchLevel+.042
  const mark=(u:number,v:number,du:number,dv:number)=>kit.cap('marking',f.rect(u-du,u+du,v-dv,v+dv),level)
  function arc(u:number,side:number,half:number) {
    const point=(a:number,r:number)=>f.p3(u+side*r*Math.cos(a),level,r*Math.sin(a))
    for (let i=-24;i<24;i++) {
      const a=i*half/24, b=(i+1)*half/24
      kit.face('marking',up,point(a,9.15-w),point(b,9.15-w),point(b,9.15+w),point(a,9.15+w))
    }
  }
  arc(0,1,Math.PI)
  mark(0,0,w,halfWidth)
  mark(0,0,.11,.11)
  for (const s of [-1,1]) {
    mark(0,s*halfWidth,halfLength,w)
    mark(s*halfLength,0,w,halfWidth)
    for (const [depth,half] of [[16.5,20.16],[5.5,9.16]]) {
      mark(s*(halfLength-depth),0,w,half)
      for (const t of [-1,1]) mark(s*(halfLength-depth/2),t*half,depth/2,w)
    }
    mark(s*41.5,0,.11,.11)
    arc(s*41.5,-s,Math.acos(5.5/9.15))
  }
}

function goals(kit:Kit,f:Frame,y:number,obstacles:Obstacle[]) {
  const base=y+pitchLevel, top=base+2.44, half=3.66, r=.06
  function net(a:P3,b:P3,c:P3,d:P3) {
    const between=(p:P3,q:P3,t:number):P3=>[mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)]
    function threads(a:P3,b:P3,c:P3,d:P3) {
      const length=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]), n=Math.ceil(length/.16), w=.004/length
      for (let i=1;i<n;i++) {
        const t=i/n
        kit.quad('goalNet',between(a,b,t-w),between(a,b,t+w),between(d,c,t+w),between(d,c,t-w))
      }
    }
    threads(a,b,c,d)
    threads(b,c,d,a)
  }
  for (const s of [-1,1]) {
    const post=halfLength*s, rear=(halfLength+1.9)*s
    for (const v of [-half,half]) {
      const ring=f.rect(post-r,post+r,v-r,v+r)
      kit.prism('white',ring,base,top+r)
      obstacles.push({ring,top:top+r})
      net(f.p3(post,base,v),f.p3(rear,base,v),f.p3(rear,top-.24,v),f.p3(post,top,v))
      obstacles.push({ring:f.rect(Math.min(post,rear),Math.max(post,rear),v-.04,v+.04),top:top-.12})
    }
    kit.prism('white',f.rect(post-r,post+r,-half-r,half+r),top-r,top+r)
    net(f.p3(rear,base,-half),f.p3(rear,base,half),f.p3(rear,top-.24,half),f.p3(rear,top-.24,-half))
    net(f.p3(post,top,-half),f.p3(post,top,half),f.p3(rear,top-.24,half),f.p3(rear,top-.24,-half))
    obstacles.push({ring:f.rect(rear-.05,rear+.05,-half,half),top:top-.24})
  }
}

function trackAndDitch(kit:Kit,f:Frame,y:number,ground:Ground,obstacles:Obstacle[]) {
  const edge=inner+lane*lanes
  const surface=stadium(f,edge), inside=stadium(f,inner), level=y+.13
  kit.cap('lawn',inside,y+.102)
  for (let i=0;i<lanes;i++) {
    const r=inner+i*lane
    kit.cap(i%2?'track':'trackShade',stadium(f,r+lane),level,[stadium(f,r)])
    kit.cap('lane',stadium(f,r+.024),level+.018,[stadium(f,r-.024)])
  }
  const foot=(t:number)=>{
    const phase=t%64
    const r=phase<32?48.2+5.4*Math.sin(Math.PI*phase/32):48.2-2.1*Math.sin(Math.PI*(phase-32)/32)
    return oval(f,r+(t>=64 && t<96?.9:0),t)
  }
  const lip=surface.map((_,t)=>foot(t))
  kit.cap('apron',lip,y+.082,[surface])
  kit.walls('foot',lip,(x,z)=>Math.min(y-.35,ground(x,z)-.1),y+.082)
  for (const [t,a] of lip.entries()) {
    const b=lip[(t+1)%lip.length], inward:P2=[cx-a[0],cz-a[1]]
    const base=y+.065, top=base+1.28
    const gate=[1,31,47,63,97,111,113,120,125].includes(t)
    const ring=bar(a,b,.055)
    kit.panel(gate?'gate':'fenceBase',a,b,base,base+(gate?1.19:.76),inward,0)
    for (const h of [.79,1.22]) kit.panel('guard',a,b,base+h,base+h+.06,inward,0)
    kit.prism(gate?'gateFrame':'guard',postRing(a,.044),base,top)
    obstacles.push({ring,top})
  }
}

function southWorks(kit:Kit,f:Frame,y:number,obstacles:Obstacle[]) {
  const line=-58.5, half=32, back=-73
  const edge=Array.from({length:25},(_,i)=>oval(f,51,i+36))
  const footprint=[f.p2(line,-half),f.p2(back,-half),...edge.reverse(),f.p2(back,half),f.p2(line,half)]
  kit.cap('works',footprint,y+.21)
  for (const [a,b] of [
    [f.p2(line,-half),f.p2(line,half)],
    [f.p2(line,-half),f.p2(back,-half)],
    [f.p2(line,half),f.p2(back,half)]
  ]) fenceRun(kit,a,b,y,obstacles)
}

function fenceRun(kit:Kit,a:P2,b:P2,y:number,obstacles:Obstacle[]) {
  const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz), nx=-dz/length, nz=dx/length
  const point=(t:number):P2=>[a[0]+dx*t,a[1]+dz*t]
  const out:P2=[nx,nz], count=Math.ceil(length/2.2)
  for (let i=0;i<count;i++) {
    const p0=point(i/count), p1=point((i+1)/count)
    kit.panel('fence',p0,p1,y+.21,y+1.9,out,0)
    for (let rib=1;rib<=6;rib++) for (const side of [-1,1]) {
      const h=y+.21+rib*.24
      kit.panel('fenceRib',p0,p1,h,h+.035,[side*nx,side*nz],.025)
    }
    obstacles.push({ring:bar(p0,p1,.07),top:y+2.04})
  }
  for (let i=0;i<=count;i++) kit.prism('guard',postRing(point(i/count),.053),y+.18,y+2.04)
}

function dugouts(kit:Kit,f:Frame,y:number,obstacles:Obstacle[]) {
  const [x0,z0]=f.p2(0,0), [x,z]=f.p2(0,1), side:P3=[x-x0,0,z-z0]
  for (const [from,to] of [[-25,-13],[13,25]]) {
    const shape:P2[]=[[-37.8,.15],[-37.8,.82],[-37.5,1.49],[-36.9,1.89],[-36.05,2.1],[-35.55,2.1]]
    for (let i=1;i<shape.length;i++) {
      const [a,h]=shape[i-1], [b,k]=shape[i]
      kit.face('dugout',[-side[0],1,-side[2]],f.p3(from,y+h,a),f.p3(to,y+h,a),f.p3(to,y+k,b),f.p3(from,y+k,b))
    }
    for (const u of [from,to]) {
      const [dx,dz]=f.p2(Math.sign(u),0)
      kit.face('dugout',[dx-x0,0,dz-z0],...shape.map(([v,h])=>f.p3(u,y+h,v)),f.p3(u,y+.15,-35.55))
    }
    kit.prism('opening',f.rect(from+.22,to-.22,-37.72,-37),y+.21,y+1.15)
    obstacles.push({ring:f.rect(from,to,-37.8,-35.55),top:y+2.1})
  }
}

function lights(kit:Kit,f:Frame,y:number,ground:Ground,obstacles:Obstacle[]) {
  for (const u of [-86,86]) for (const v of [-67,67]) {
    const [x,z]=f.p2(u,v), mast=frame(x,z,Math.atan2(cx-x,z-cz)*180/Math.PI)
    const base=ground(x,z)-.4, top=y+42
    kit.add('steel',new THREE.CylinderGeometry(.31,.67,top-base,10).translate(x,(base+top)/2,z))
    const [dx,dz]=mast.p2(1,0), inward:P2=[dx-x,dz-z]
    for (let j=0;j<4;j++) {
      const h=top+(j-1.5)*.8
      kit.prism('steel',mast.rect(-.23,.03,-3.3,3.3),h-.075,h+.075)
      for (let i=0;i<8;i++) {
        const v=(i-3.5)*.83
        kit.prism('steel',mast.rect(-.14,.36,v-.28,v+.28),h-.265,h+.265)
        kit.panel('white',mast.p2(.36,v-.24),mast.p2(.36,v+.24),h-.22,h+.22,inward,.025)
      }
    }
    for (const side of [-1,1]) {
      beam(kit,'steel',mast.p3(0,top-2.2,0),mast.p3(0,top-.36,side*2.7),.12)
      const rail=mast.rect(.60,.66,side*.26-.028,side*.26+.028)
      kit.prism('ladder',rail,base+2.55,top-1.42)
    }
    for (let h=base+2.65;h<top-1.42;h+=.46)
      kit.panel('ladder',mast.p2(.63,-.26),mast.p2(.63,.26),h,h+.035,inward,0)
    obstacles.push({ring:postRing([x,z],.67),top})
    obstacles.push({ring:mast.rect(-.23,.39,-3.3,3.3),top:top+1.47,overhead:true})
  }
}

function build(ground:Ground,buildings:BuildingPart[],mobile=false) {
  const f=frame(cx,cz,-12), y=ground(cx,cz), kit=new Kit(), obstacles:Obstacle[]=[], seats=seating()
  const site=buildings.find(b=>b.id===id)! as BuildingPart & { stands:Terraces }
  trackAndDitch(kit,f,y,ground,obstacles)
  fieldLines(kit,f,y)
  goals(kit,f,y,obstacles)
  southWorks(kit,f,y,obstacles)
  terraces(kit,f,ground,site.stands,seats,obstacles)
  covers(kit,f,y,ground,seats,obstacles)
  enclosure(kit,f,ground,site.stands,obstacles)
  dugouts(kit,f,y,obstacles)
  lights(kit,f,y,ground,obstacles)
  const both=(color:number)=>Object.assign(paint(color,'smooth'),{side:THREE.DoubleSide})
  const object=kit.build({
    lawn:paint(0x727d50),apron:paint(0x747a51),white:paint(0xecebe0,'smooth'),marking:paint(0xe9e9d9,'smooth'),goalNet:both(0xc1c5ba),
    track:paint(0x99aab5,'smooth'),trackShade:paint(0x92a4b0,'smooth'),lane:paint(0xb4bfc4,'smooth'),works:paint(0x98958a),
    concrete:paint(0x979994,'smooth'),fascia:paint(0xcac7b9,'smooth'),foot:paint(0x7f7b6e,'smooth'),rear:paint(0xa6a49a),
    sandWall:paint(0xc6ab86),railBase:paint(0x98675b,'smooth'),opening:paint(0x333635,'smooth'),guard:both(0x47535a),
    gate:both(0x6a8072),gateFrame:paint(0xb8aa70,'smooth'),fenceBase:both(0x565e5b),fence:both(0x929b9b),fenceRib:both(0xb1baba),
    whiteRoof:paint(0xd8dbd5,'smooth'),roof:paint(0x7f8583,'smooth'),roofUnder:paint(0x52636c,'smooth'),edge:paint(0x9ca9ae,'smooth'),
    roofJoin:paint(0xa3a095,'smooth'),roofEdge:paint(0x6d8d9f,'smooth'),steel:paint(0x737c7c,'smooth'),ladder:both(0x888d85),
    truss:paint(0x784138,'smooth'),redWall:paint(0x9b514d),press:paint(0xbcbbb2,'smooth'),
    glass:paint(0x687c88,'smooth'),glassFrame:paint(0x8d9fa7,'smooth'),dugout:both(0xc2c9c7),
    net:netting(),bars:both(0x737c7c),reader:paint(0x2f5796,'smooth'),tube:paint(0xb4babb,'smooth'),gateRoof:paint(0x57524c)
  })
  for (const name of ['fenceRib','goalNet','ladder','bars','tube','reader']) {
    const mesh=object.getObjectByName(name)!
    mesh.userData.range=mobile?230:380
    mesh.castShadow=false
  }
  for (const name of ['marking','net']) object.getObjectByName(name)!.castShadow=false
  object.add(grass(f,y),seats.mesh())
  return {object,obstacles}
}

export default {name:'Stadio San Vito-Gigi Marulla',replace:[id],build} satisfies Place
