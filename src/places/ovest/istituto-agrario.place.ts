import * as THREE from 'three'
import type { Place } from '../../places.ts'
import { dist, type Obstacle } from '../../geo.ts'
import { frame, Kit, offset, paint, type Frame, type P2, type P3 } from '../kit.ts'
import { poster } from './insegne.ts'

const main='99f8e608c67940d6-0', wide='e2160a87c60848f0-0', narrow='744cadda9f214440-0'

// Historic wings: tiled gable roofs, two floors. A runs south-west from the north corner, B south-east.
const fa=frame(-1503.8,-2699.92,213.1), fb=frame(-1503.8,-2699.92,123.2)
const oldBase=249.6, eave=257.6
const wingA=fa.rect(0,56,-12.8,0), wingB=fb.rect(0,33.9,0,9.8)
// Modern block, flat roofs: main body, west wing and the low link to the historic wing.
const block:P2[]=[[-1526.98,-2640.6],[-1511.33,-2630.32],[-1542.5,-2582.83],[-1555.29,-2591.49],[-1550.1,-2599.36],
  [-1545.46,-2596.39],[-1526.36,-2625.16],[-1538.99,-2633.34],[-1534.26,-2641.17],[-1531.39,-2645.54]]
const west:P2[]=[[-1538.99,-2633.34],[-1553.4,-2611.1],[-1562.59,-2617.09],[-1543.43,-2645.77],[-1538.99,-2642.87],[-1534.26,-2641.17]]
const link:P2[]=[[-1534.26,-2641.17],[-1526.98,-2640.6],[-1523.6,-2646.2],[-1534.27,-2653.23],[-1532.71,-2652.13],[-1538.99,-2642.87]]
const modernBase=249.8

type Volume = { ring:P2[], top:number }
const volumes:Volume[]=[{ring:wingA,top:eave},{ring:wingB,top:eave},{ring:block,top:262.6},{ring:west,top:259.5},{ring:link,top:258.4}]

const inside=(ring:P2[],x:number,z:number)=>ring.reduce((on,[ax,az],i)=>{
  const [bx,bz]=ring[(i+1)%ring.length]
  return (az>z)!==(bz>z) && x<ax+(bx-ax)*(z-az)/(bz-az) ? !on : on
},false)

/** One side of a ring: `at(s,d)` is s metres along it and d metres in front. */
function sides(ring:P2[]) {
  const s=Math.sign(ring.reduce((t,a,i)=>{const b=ring[(i+1)%ring.length];return t+a[0]*b[1]-b[0]*a[1]},0))
  return ring.map((a,i)=>{
    const b=ring[(i+1)%ring.length], len=dist(a,b), dx=(b[0]-a[0])/len, dz=(b[1]-a[1])/len
    const out:P2=[dz*s,-dx*s]
    const at=(t:number,d=0):P2=>[a[0]+dx*t+out[0]*d,a[1]+dz*t+out[1]*d]
    return {i,len,out,at}
  })
}

function bar(kit:Kit,m:string,a:P3,b:P3,t:number) {
  const p=new THREE.Vector3(...a), q=new THREE.Vector3(...b)
  const matrix=new THREE.Matrix4().lookAt(p,q,new THREE.Vector3(0,1,0)).setPosition(p.clone().add(q).multiplyScalar(.5))
  kit.add(m,new THREE.BoxGeometry(t,t,p.distanceTo(q)),matrix)
}

function inscription(group:THREE.Group,p:P2,out:P2,y:number,width:number,height:number) {
  poster(group,p,out,y,width,height,'agrario','#d6d1bf',(g,w,h)=>{
    g.fillStyle='#4f5250'
    g.font='bold '+Math.floor(h*.5)+'px sans-serif'
    g.textAlign='center'
    g.textBaseline='middle'
    g.fillText('ISTITUTO TECNICO',w*.22,h*.55,w*.41)
    g.fillText('AGRARIO STATALE',w*.78,h*.55,w*.41)
    g.strokeStyle='#4f7a46'
    g.lineWidth=h*.12
    g.beginPath()
    g.arc(w/2,h*.5,h*.34,0,Math.PI*2)
    g.stroke()
    g.fillStyle='#b2472f'
    g.beginPath()
    for (let i=0;i<10;i++) {
      const a=-Math.PI/2+i*Math.PI/5, r=h*(i%2 ? .11 : .27)
      g.lineTo(w/2+r*Math.cos(a),h*.5+r*Math.sin(a))
    }
    g.fill()
  },512)
}

function wall(kit:Kit,m:string,out:P2,a:P2,b:P2,low:(x:number,z:number)=>number,top:number) {
  kit.face(m,[out[0],0,out[1]],[a[0],low(...a),a[1]],[b[0],low(...b),b[1]],[b[0],top,b[1]],[a[0],top,a[1]])
}

function historic(kit:Kit,signs:THREE.Group,ground:(x:number,z:number)=>number,covered:(p:P2,y:number)=>boolean,mobile:boolean) {
  const low=(x:number,z:number)=>ground(x,z)-1
  for (const ring of [wingA,wingB]) {
    for (const side of sides(ring)) {
      // Both wings share the two outer walls at the north corner.
      if (side.i===3) continue
      const {len,out,at}=side
      wall(kit,'cream',out,at(0),at(len),low,eave)
      const n=Math.round(len/4.4), w=len/n
      for (let j=0;j<n;j++) {
        const s=(j+.5)*w
        const panel=(m:string,t:number,width:number,y0:number,y1:number,d:number,arch=0)=>
          kit.panel(m,at(t-width/2),at(t+width/2),y0,y1,out,d,arch)
        for (const [y0,y1] of [[oldBase+1,oldBase+3.2],[oldBase+4.8,oldBase+7]]) {
          // The flags take the place of the window above the door.
          if (covered(at(s,.6),y0) || y0>oldBase+4 && dist(at(s),fa.p2(32.4,-12.8))<2) continue
          if (y0<oldBase+4 && dist(at(s),fa.p2(32.4,-12.8))<3) continue
          panel('brick',s,1.66,y0-.2,y1+.3,.05,.3)
          panel('glass',s,1.2,y0,y1,.1,.16)
          if (mobile) continue
          panel('wood',s,.09,y0,y1-.02,.15)
          panel('wood',s-.56,.09,y0,y1-.16,.15)
          panel('wood',s+.56,.09,y0,y1-.16,.15)
          for (const k of [.02,.34,.67]) panel('wood',s,1.2,y0+(y1-y0)*k,y0+(y1-y0)*k+.08,.16)
          panel('stone',s,1.8,y0-.28,y0-.14,.14)
        }
      }
      if (!covered(at(len/2,.6),eave-.5)) {
        kit.panel('stone',at(0),at(len),eave-.55,eave-.4,out,.07)
        if (!mobile) for (const s of [.35,len-.35]) bar(kit,'wood',[at(s,.2)[0],ground(...at(s,.2)),at(s,.2)[1]],[at(s,.2)[0],eave-.15,at(s,.2)[1]],.11)
      }
    }
  }
  kit.roof('tile','cream',fa,[0,56,-12.8,0],eave,260,{hip0:6.4,over:.35})
  kit.roof('tile','cream',fb,[0,33.9,0,9.8],eave,259.5,{hip0:4.9,over:.35})
  // White gable parapets at the two free ends.
  const gable=(f:Frame,u:number,v0:number,v1:number,ridge:number)=>{
    const mid=(v0+v1)/2, top:[number,number][]=[[v0,eave+.35],[mid,ridge+.4],[v1,eave+.35]]
    const d=f.p3(1,0,0), o=f.p3(0,0,0), ahead:P3=[d[0]-o[0],0,d[2]-o[2]]
    for (const [du,sign] of [[.15,1],[-.25,-1]] as const)
      kit.face('stone',[ahead[0]*sign,0,ahead[2]*sign],f.p3(u+du,eave-.1,v0),f.p3(u+du,eave-.1,v1),...[...top].reverse().map(([v,y])=>f.p3(u+du,y,v)))
    for (let i=0;i<2;i++) {
      const [a,ya]=top[i], [b,yb]=top[i+1]
      kit.face('stone',[0,1,0],f.p3(u-.25,ya,a),f.p3(u+.15,ya,a),f.p3(u+.15,yb,b),f.p3(u-.25,yb,b))
    }
  }
  gable(fa,56,-12.8,0,260)
  gable(fb,33.9,0,9.8,259.5)
  for (const u of [24,27]) kit.prism('brick',fa.rect(u,u+.7,-7.4,-6.7),258.8,260.7)

  // Entrance on the courtyard: door, flags and the inscribed parapet above the eaves.
  const u=32.4, front=-12.8, out:P2=[fa.p2(0,-1)[0]-fa.p2(0,0)[0],fa.p2(0,-1)[1]-fa.p2(0,0)[1]]
  kit.panel('stone',fa.p2(u-1.5,front),fa.p2(u+1.5,front),oldBase-.5,oldBase+3.9,out,.19)
  kit.panel('wood',fa.p2(u-1.1,front),fa.p2(u+1.1,front),oldBase-.5,oldBase+3.5,out,.24,.6)
  kit.panel('glass',fa.p2(u-.8,front),fa.p2(u+.8,front),oldBase+1.3,oldBase+2.9,out,.29)
  kit.prism('stone',fa.rect(u-1.9,u+1.9,front-.6,front),oldBase+4,oldBase+4.2)
  kit.cap('stone',fa.rect(u-1.9,u+1.9,front-.6,front),oldBase+4,[],true)
  kit.prism('stone',fa.rect(u-4.6,u+4.6,front-.48,front-.1),eave-.15,eave+1.15)
  kit.cap('stone',fa.rect(u-4.6,u+4.6,front-.48,front-.1),eave-.15,[],true)
  kit.prism('stone',fa.rect(u-1.2,u+1.2,front-.48,front-.1),eave+1.15,eave+1.5)
  inscription(signs,fa.p2(u,front-.53),out,eave+.62,9,1.2)
  const root:P3=fa.p3(u,oldBase+5,front-.15)
  for (const [s,colors] of [[1,['green','stone','brick']],[-1,['blue','blue','blue']]] as const) {
    const tip=fa.p3(u+s*.9,oldBase+6.9,front-1)
    bar(kit,'wood',root,tip,.06)
    colors.forEach((m,i)=>{
      const x=(t:number,y:number)=>fa.p3(u+s*(.9+t),y,front-1-t*.2)
      const a=[x(i*.34,oldBase+6.9-i*.12),x((i+1)*.34,oldBase+6.78-i*.12),x((i+1)*.34,oldBase+5.98-i*.12),x(i*.34,oldBase+6.1-i*.12)]
      for (const k of [1,-1]) kit.face(m,[out[0]*k,0,out[1]*k],...a)
    })
  }
}

function modern(kit:Kit,ground:(x:number,z:number)=>number,covered:(p:P2,y:number)=>boolean,mobile:boolean) {
  const low=(x:number,z:number)=>ground(x,z)-1
  for (const {ring,top} of volumes.slice(2)) {
    kit.walls('grey',ring,low,top)
    kit.cap('stone',ring,top)
    kit.band('white',ring,top-.35,top+.3,.18)
    const floors=[1,5,8.9].filter(y=>modernBase+y+2<top)
    for (const {len,out,at} of sides(ring)) {
      if (len<1.5) continue
      const n=Math.max(1,Math.round(len/4.6)), w=len/n
      const panel=(m:string,t:number,width:number,y0:number,y1:number,d:number)=>
        kit.panel(m,at(t-width/2),at(t+width/2),y0,y1,out,d)
      for (let j=0;j<=n;j++) {
        const s=Math.min(len-.25,Math.max(.25,j*w))
        if (!covered(at(s,.6),top-1)) {
          wall(kit,'white',out,at(s-.22,.14),at(s+.22,.14),low,top-.35)
          for (const e of [-.22,.22]) kit.face('white',[(at(1)[0]-at(0)[0])*Math.sign(e),0,(at(1)[1]-at(0)[1])*Math.sign(e)],
            ...[[0,low(...at(s+e))],[.14,low(...at(s+e))],[.14,top-.35],[0,top-.35]].map(([d,y]):P3=>[at(s+e,d)[0],y,at(s+e,d)[1]]))
          if (!mobile && j<n) bar(kit,'white',[at(s+.34,.18)[0],ground(...at(s+.34,.18)),at(s+.34,.18)[1]],[at(s+.34,.18)[0],top-.4,at(s+.34,.18)[1]],.1)
        }
        if (j===n) continue
        const c=(j+.5)*w
        if (!covered(at(c,.6),modernBase+1)) {
          panel('plinth',c,w,Math.min(low(...at(c-w/2)),low(...at(c+w/2))),modernBase+.7,.06)
          // Pointed relief above the ground floor windows.
          const x=Math.min(1.9,w/2-.35), y=modernBase+3.55
          for (const [a,b,ya,yb] of [[-x,-x*.45,y,y+.3],[-x*.45,x*.45,y+.3,y+.3],[x*.45,x,y+.3,y]])
            kit.face('white',[out[0],0,out[1]],...[[a,ya],[b,yb],[b,yb+.16],[a,ya+.16]].map(([t,h]):P3=>[at(c+t,.08)[0],h,at(c+t,.08)[1]]))
        }
        floors.forEach((y,f)=>{
          const y0=modernBase+y, y1=y0+2
          if (covered(at(c,.6),y0)) return
          const width=Math.min(1.35,w*.34)
          for (const s of [c-w*.21,c+w*.21]) {
            panel('white',s,width+.2,y0-.12,y1+.12,.06)
            panel('glass',s,width,y0,y1,.11)
            const open=(j*3+f*5+(s>c?1:0))%4
            panel('white',s,width,y1-(.45+open*.45),y1,.16)
            if (!mobile) panel('white',s,.07,y0,y1-(.45+open*.45),.16)
          }
        })
      }
      for (const y of [4.2,8.1]) if (modernBase+y<top-1 && !covered(at(len/2,.6),modernBase+y))
        kit.panel('white',at(0),at(len),modernBase+y,modernBase+y+.3,out,.1)
    }
  }
  if (mobile) return
  for (const [x,z] of [[-1552,-2620],[-1548,-2627],[-1545,-2632]] as P2[])
    kit.prism('plinth',[[x,z],[x+1.6,z+1],[x+.6,z+2.6],[x-1,z+1.6]],259.5,260.3)
}

/** Glasshouse on a frame: `spans` gabled bays of equal width, ridge along u. */
function greenhouse(kit:Kit,ground:(x:number,z:number)=>number,ring:P2[],spans:number,mobile:boolean,obstacles:Obstacle[]) {
  const [a,b,c]=ring, length=dist(a,b), width=dist(b,c)
  const f=frame(a[0],a[1],Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI)
  const v=f.p2(0,1), side=Math.sign((v[0]-a[0])*(c[0]-b[0])+(v[1]-a[1])*(c[1]-b[1]))
  const floor=ring.reduce((s,p)=>s+ground(...p),0)/4+.5, eaves=floor+2.9, ridge=floor+4.7
  const V=(t:number)=>side*t, w=width/spans
  const p=(u:number,y:number,t:number)=>f.p3(u,y,V(t))
  const ahead=(du:number,dt:number):P3=>{ const q=p(du,0,dt), o=p(0,0,0); return [q[0]-o[0],0,q[2]-o[2]] }
  kit.walls('plinth',ring,(x,z)=>ground(x,z)-1,floor+.25)
  kit.cap('plinth',ring,floor+.02)
  const walls:[number,number,number,number,number,number][]=[[0,0,length,0,0,-1],[0,width,length,width,0,1],[0,0,0,width,-1,0],[length,0,length,width,1,0]]
  for (const [u0,t0,u1,t1,ou,ot] of walls) {
    kit.face('pane',ahead(ou,ot),p(u0,floor+.25,t0),p(u1,floor+.25,t1),p(u1,eaves,t1),p(u0,eaves,t0))
    const l=Math.hypot(u1-u0,t1-t0), n=Math.round(l/(mobile?4:2))
    for (let i=0;i<=n;i++) {
      const u=u0+(u1-u0)*i/n, t=t0+(t1-t0)*i/n
      bar(kit,'steel',p(u,floor,t),p(u,eaves,t),.1)
    }
    bar(kit,'steel',p(u0,eaves,t0),p(u1,eaves,t1),.14)
    if (!mobile) bar(kit,'steel',p(u0,floor+1.6,t0),p(u1,floor+1.6,t1),.07)
  }
  for (let k=0;k<spans;k++) {
    const t0=k*w, mid=t0+w/2, t1=t0+w
    for (const [edge,sign] of [[t0,-1],[t1,1]]) {
      kit.face('pane',[0,1,0],p(0,eaves,edge),p(length,eaves,edge),p(length,ridge,mid),p(0,ridge,mid))
      bar(kit,'steel',p(0,eaves,edge),p(length,eaves,edge),.16)
      const n=Math.round(length/(mobile?4:2))
      for (let i=0;i<=n;i++) bar(kit,'steel',p(length*i/n,eaves,edge),p(length*i/n,ridge,mid),.09)
      // Pale shading panels on one slope of each bay.
      if (spans>1 && sign>0) {
        const columns=mobile?1:Math.floor((length-1.4)/1.25), rows=mobile?1:4
        const at=(u:number,s:number):P3=>p(u,eaves+(ridge-eaves)*s+.07,edge+(mid-edge)*s)
        for (let i=0;i<columns;i++) for (let j=0;j<rows;j++) {
          const u=.7+(length-1.4)*i/columns, du=(length-1.4)/columns-(mobile?0:.14)
          const s=.14+.72*j/rows, ds=.72/rows-(mobile?0:.025)
          kit.face('sheet',[0,1,0],at(u,s),at(u+du,s),at(u+du,s+ds),at(u,s+ds))
        }
      }
    }
    bar(kit,'steel',p(0,ridge+.03,mid),p(length,ridge+.03,mid),.2)
    for (const [u,sign] of [[0,-1],[length,1]]) {
      kit.face('pane',ahead(sign,0),p(u,eaves,t0),p(u,eaves,t1),p(u,ridge,mid))
      bar(kit,'steel',p(u,floor,mid),p(u,ridge,mid),.1)
      kit.face('steel',ahead(sign,0),...([[mid-.9,floor+.25],[mid+.9,floor+.25],[mid+.9,floor+2.4],[mid-.9,floor+2.4]] as const).map(([t,y])=>p(u+sign*.06,y,t)))
    }
    if (spans===1) for (let u=4;u<length-4;u+=6)
      kit.face('sheet',[0,1,0],p(u,ridge-.15,mid+.3),p(u+2.2,ridge-.15,mid+.3),p(u+2.2,ridge-.6,mid+w*.3),p(u,ridge-.6,mid+w*.3))
    // Benches of seedlings, seen through the glass.
    for (const t of [t0+w*.27,t0+w*.73]) {
      const r=f.rect(1.2,length-1.2,V(t)-.7,V(t)+.7)
      kit.prism('brick',r,floor,floor+.75,'green')
    }
  }
  obstacles.push({ring,top:ridge+.15})
}

export default {
  name:'Istituto Tecnico Agrario "Giuseppe Tommasi", via Tommasi',
  replace:[main,wide,narrow],
  build(ground,buildings,mobile) {
    const kit=new Kit(), signs=new THREE.Group()
    const covered=([x,z]:P2,y:number)=>volumes.some(v=>v.top>y && inside(v.ring,x,z))
    historic(kit,signs,ground,covered,mobile)
    modern(kit,ground,covered,mobile)
    const obstacles:Obstacle[]=[
      {ring:offset(wingA,.2),top:260.4},{ring:offset(wingB,.2),top:259.9},
      ...volumes.slice(2).map(({ring,top})=>({ring,top:top+.3}))
    ]
    const ring=(id:string)=>buildings.find(b=>b.id===id)!.ring as P2[]
    greenhouse(kit,ground,ring(wide),2,mobile,obstacles)
    greenhouse(kit,ground,ring(narrow),1,mobile,obstacles)
    const pane=paint(0x6f8b80,'smooth')
    Object.assign(pane,{transparent:true,opacity:.6,depthWrite:false})
    const object=kit.build({
      cream:paint(0xd9cba3),tile:paint(0xb97a58,'roof'),brick:paint(0xa9735a),stone:paint(0xd8d3c2),
      wood:paint(0x6b4a35,'smooth'),glass:paint(0x333f46,'smooth'),green:paint(0x4f7a3d,'smooth'),blue:paint(0x2c4e9c,'smooth'),
      grey:paint(0xc6c8c4,'smooth'),white:paint(0xe9e8e2,'smooth'),plinth:paint(0x8f8d8b),
      pane,steel:paint(0x99a29f,'smooth'),sheet:paint(0xaab8bc,'smooth')
    })
    // Glass does not shade the benches inside.
    const glass=object.getObjectByName('pane')
    if (glass) glass.castShadow=false
    object.add(signs)
    return {object,obstacles}
  }
} satisfies Place
