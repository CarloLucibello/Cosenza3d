import * as THREE from 'three'
import type { Place } from '../../places.ts'
import { dist, type Obstacle } from '../../geo.ts'
import { frame, Kit, offset, paint, type P2, type P3 } from '../kit.ts'

const id='e4107c3fcd7d4c00-0'
// u runs along the long walls towards south-south-east, v towards west-south-west.
const f=frame(-1528,-2018,156.8), cross=frame(-1528,-2018,246.8)

type Rect=[number,number,number,number]
type Pavilion={ r:Rect, eave:number, ridge?:number, axis?:'u'|'v', tiles?:boolean }
// Heights from the LiDAR; a missing ridge is a flat link.
const pavilions:Pavilion[]=[
  {r:[-27.6,-3.4,-10.3,6],eave:279.8,ridge:281.3,axis:'u'},
  {r:[-27.6,-22,6,8.4],eave:278.4},
  {r:[-10.6,-3.4,6,8.5],eave:278.4},
  {r:[-18.8,-3.4,-30.6,-21.9],eave:277.7,ridge:278.9,axis:'u'},
  {r:[-7.1,-3.4,-21.9,-10.3],eave:277.6},
  {r:[-3.4,30,-25.1,-8.2],eave:278,ridge:279.7,axis:'u'},
  {r:[17,30,-8.2,-1.5],eave:277.5,ridge:278.6,axis:'u'},
  {r:[-3.4,4.2,-8.2,12.5],eave:279.3,ridge:281,axis:'v'},
  {r:[-6.8,.1,8.5,17.2],eave:276.6},
  {r:[-11,-3.4,17.2,28.7],eave:276.5,ridge:277.5,axis:'u'},
  {r:[-3.4,17.7,16.7,28.7],eave:279,ridge:280.9,axis:'u'},
  {r:[17.7,22.9,17.2,28.7],eave:277.3,ridge:278.8,axis:'v',tiles:true},
]
const rectRing=([u0,u1,v0,v1]:Rect)=>f.rect(u0,u1,v0,v1)

const inside=(ring:P2[],x:number,z:number)=>ring.reduce((on,[ax,az],i)=>{
  const [bx,bz]=ring[(i+1)%ring.length]
  return (az>z)!==(bz>z) && x<ax+(bx-ax)*(z-az)/(bz-az) ? !on : on
},false)

function bar(kit:Kit,m:string,a:P3,b:P3,t:number,h=t) {
  const p=new THREE.Vector3(...a), q=new THREE.Vector3(...b)
  const matrix=new THREE.Matrix4().lookAt(p,q,new THREE.Vector3(0,1,0)).setPosition(p.clone().add(q).multiplyScalar(.5))
  kit.add(m,new THREE.BoxGeometry(t,h,p.distanceTo(q)),matrix)
}

export default {
  name:'Scuola primaria "Scipione Valentini"',
  replace:[id],
  build(ground,_buildings,mobile) {
    const kit=new Kit(), obstacles:Obstacle[]=[]
    const rings=pavilions.map(p=>rectRing(p.r))
    const covered=([x,z]:P2,y:number,own:number)=>pavilions.some((p,i)=>i!==own && p.eave>y && inside(rings[i],x,z))
    const low=(x:number,z:number)=>ground(x,z)-1
    pavilions.forEach((p,own)=>{
      const ring=rings[own], [u0,u1,v0,v1]=p.r
      const floor=ring.reduce((s,q)=>s+ground(...q),0)/4
      kit.walls('wall',ring,low,p.eave)
      // Window bands, bay by bay, on the free parts of every side.
      ring.forEach((a,i)=>{
        const b=ring[(i+1)%4], c=ring[(i+2)%4], len=dist(a,b), dx=(b[0]-a[0])/len, dz=(b[1]-a[1])/len
        const turn=Math.sign((a[0]-c[0])*dz-(a[1]-c[1])*dx), out:P2=[dz*turn,-dx*turn]
        const at=(s:number,d=0):P2=>[a[0]+dx*s+out[0]*d,a[1]+dz*s+out[1]*d]
        const n=Math.max(1,Math.round(len/3.2)), w=len/n
        const panel=(m:string,s:number,width:number,y0:number,y1:number,d:number)=>
          kit.panel(m,at(s-width/2),at(s+width/2),y0,y1,out,d)
        for (let j=0;j<n;j++) {
          const s=(j+.5)*w, probe=at(s,.5)
          if (covered(probe,floor+1,own)) continue
          panel('plinth',s,w,Math.min(low(...at(s-w/2)),low(...at(s+w/2))),ground(...at(s))+.55,.06)
          for (const [y0,y1] of [[1.1,2.9],[4.6,6.4]].map(([p,q])=>[floor+p,floor+q])) {
            if (y1+.6>p.eave || covered(probe,y0,own) || y0<ground(...at(s))+.6) continue
            panel('trim',s,w,y0-.16,y1+.16,.06)
            panel('glass',s,w-.3,y0,y1,.11)
            if (mobile) continue
            for (const k of [-.25,0,.25]) panel('trim',s+k*(w-.3),.08,y0,y1,.16)
            panel('trim',s,w-.3,y1-.55,y1-.47,.16)
            panel('shutter',s+((j+i)%2 ? .25 : -.25)*(w-.3),(w-.3)/2-.1,y1-.45+((j*3+i)%3)*-.3,y1,.21)
          }
          // Pilaster between bays.
          if (j) panel('wall',j*w,.34,low(...at(j*w)),p.eave,.2)
        }
      })
      if (p.ridge===undefined) {
        kit.cap('roof',ring,p.eave)
        kit.band('trim',ring,p.eave-.3,p.eave+.12,.15)
        obstacles.push({ring,top:p.eave+.15})
        return
      }
      const g=p.axis==='u' ? f : cross
      const r:Rect=p.axis==='u' ? p.r : [v0,v1,-u1,-u0]
      const [s0,s1,t0,t1]=r, mid=(t0+t1)/2, over=.45
      const material=p.tiles ? 'tile' : 'roof'
      kit.roof(material,'wall',g,r,p.eave,p.ridge,{over})
      // White fascia under the eaves and along the verges.
      const edge=p.eave-(p.ridge-p.eave)/((t1-t0)/2)*over
      for (const t of [t0-over,t1+over]) {
        bar(kit,'trim',g.p3(s0-over,edge-.1,t),g.p3(s1+over,edge-.1,t),.12,.3)
        for (const s of [s0-over,s1+over]) bar(kit,'trim',g.p3(s,edge-.08,t),g.p3(s,p.ridge-.08,mid),.12,.22)
      }
      bar(kit,'rib',g.p3(s0-over,p.ridge+.04,mid),g.p3(s1+over,p.ridge+.04,mid),.3,.1)
      // Ribs of the sheet roofing.
      if (!mobile && !p.tiles) for (let s=s0+.4;s<s1;s+=1.25) for (const t of [t0-over,t1+over])
        bar(kit,'rib',g.p3(s,edge+.04,t),g.p3(s,p.ridge+.03,mid),.09,.07)
      obstacles.push({ring:offset(ring,.2),top:p.ridge+.15})
    })
    // Skylight along the ridge of the north pavilion.
    kit.prism('trim',f.rect(-18,-12,-2.6,-1.7),280.9,281.55)

    // Entrance on the yard to the east, under a flat canopy.
    const front=-25.1, y=ground(...f.p2(11,front-1))
    const out:P2=[f.p2(0,-1)[0]-f.p2(0,0)[0],f.p2(0,-1)[1]-f.p2(0,0)[1]]
    kit.panel('trim',f.p2(9.4,front),f.p2(12.6,front),y-.5,y+3,out,.25)
    kit.panel('glass',f.p2(9.6,front),f.p2(12.4,front),y-.3,y+2.75,out,.3)
    for (const u of [10.5,11,11.5]) kit.panel('trim',f.p2(u-.04,front),f.p2(u+.04,front),y-.3,y+2.75,out,.35)
    const porch=f.rect(8.8,13.2,front-2,front)
    kit.prism('trim',porch,y+3.1,y+3.35)
    kit.cap('trim',porch,y+3.1,[],true)
    obstacles.push({ring:porch,top:y+3.35,overhead:true})
    for (const u of [9,13]) {
      const post=f.rect(u-.08,u+.08,front-1.86,front-1.7)
      kit.prism('rib',post,y-.6,y+3.1)
      obstacles.push({ring:post,top:y+3.1})
    }

    // Reddish lean-to along the west side, on thin posts.
    const a:P2=[-1556,-2041], b:P2=[-1543.4,-2019.5], length=dist(a,b)
    const shed=frame(a[0],a[1],Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI)
    const base=Math.max(...[0,.5,1].map(t=>ground(...shed.p2(length*t,0))))+2.7
    const sheet=shed.rect(0,length,-1.7,1.7)
    const slope=[shed.p3(0,base+.55,-1.7),shed.p3(length,base+.55,-1.7),shed.p3(length,base,1.7),shed.p3(0,base,1.7)]
    kit.face('rust',[0,1,0],...slope)
    kit.face('rust',[0,-1,0],...slope)
    obstacles.push({ring:sheet,top:base+.6,overhead:true})
    for (let u=.2;u<=length;u+=(length-.4)/6) for (const [v,h] of [[-1.5,.5],[1.5,.03]]) {
      const post=shed.rect(u-.07,u+.07,v-.07,v+.07), [x,z]=shed.p2(u,v)
      kit.prism('rib',post,ground(x,z)-.5,base+h)
      obstacles.push({ring:post,top:base+h})
    }
    if (!mobile) for (let u=.5;u<length;u+=1) bar(kit,'rust',shed.p3(u,base+.6,-1.72),shed.p3(u,base+.05,1.72),.12,.07)

    const object=kit.build({
      wall:paint(0xe2dac6),plinth:paint(0x9d6f5a),trim:paint(0xeeece4,'smooth'),glass:paint(0x34434d,'smooth'),
      shutter:paint(0xd3cbb3,'smooth'),roof:paint(0x595e60,'smooth'),rib:paint(0x6d7274,'smooth'),
      tile:paint(0xc9754a,'roof'),rust:paint(0x8c4a3a,'smooth')
    })
    return {object,obstacles}
  }
} satisfies Place
