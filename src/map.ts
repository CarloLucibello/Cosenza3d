import { duration, type Pose, tourPose } from './flight.ts'
import { type Point, type Network, rad, clamp } from './geo.ts'
import type { Building } from './buildings.ts'
import { center, city, contains, corso, east, north, oldTown, west, type Area } from './areas.ts'
import { nearestWalk, promenade, walkAt, walkStops } from './walk/route.ts'

// `label` is the map caption: text, offset and alignment around the dot.
type Caption=[string,number,number,CanvasTextAlign?]
export const stops = [
  {name:'Confluenza', x:30, z:-344, lift:2, t:0, label:['Confluenza',0,-36] as Caption},
  {name:'Duomo', x:130, z:71, lift:26, t:37, label:['Duomo',0,-24] as Caption},
  {name:'Castello normanno-svevo', x:-77, z:346, lift:20, t:63, label:['Castello',0,-24] as Caption},
]
export const visits = [
  {name:'San Domenico',x:-61,z:-313,pose:{x:-135,y:265,z:-280,heading:71,pitch:-16},label:['San Domenico',-28,36,'right'] as Caption},
  {name:'San Francesco di Paola',x:100,z:-339,pose:{x:76,y:269,z:-264,heading:21,pitch:-20},label:['S. Francesco di Paola',26,-10,'left'] as Caption},
  {name:'Palazzo Arnone',x:275,z:-143,pose:{x:226,y:288,z:-80,heading:38,pitch:-14},label:['Arnone',26,14,'left'] as Caption},
  {name:'Teatro Rendano',x:239,z:362,pose:{x:295,y:285,z:313,heading:232,pitch:-16},label:['Rendano',0,-24] as Caption},
]

// Views along the Corso, from south to north.
export const corsoVisits = [
  {name:'Piazza dei Bruzi',x:-222,z:-425,pose:{x:-205,y:262,z:-478,heading:190,pitch:-24},
    walk:{x:-225,z:-458,heading:170,pitch:6},label:['Piazza dei Bruzi',22,14,'left'] as Caption},
  {name:'Corso Mazzini',x:-333,z:-690,pose:{x:-262,y:266,z:-512,heading:338,pitch:-17},
    walk:{x:-310,z:-642,heading:338,pitch:6},label:['Corso Mazzini',24,12,'left'] as Caption},
  {name:'Piazza XI Settembre',x:-440,z:-922,pose:{x:-398,y:262,z:-850,heading:330,pitch:-22},
    walk:{x:-412,z:-891,heading:320,pitch:10},label:['XI Settembre',24,12,'left'] as Caption},
  {name:'Piazza Kennedy',x:-506,z:-1205,pose:{x:-489,y:255,z:-1172,heading:343,pitch:-19},
    walk:{x:-490,z:-1176,heading:331,pitch:6},label:['Piazza Kennedy',24,12,'left'] as Caption},
  {name:'Piazza Bilotti',x:-592,z:-1420,pose:{x:-545,y:270,z:-1350,heading:322,pitch:-22},
    walk:{x:-578,z:-1405,heading:330,pitch:6},label:['Piazza Bilotti',26,12,'left'] as Caption},
]
export const modern=(p:{x:number,z:number})=>(!contains(oldTown,p.x,p.z) && contains(center,p.x,p.z)) || Math.hypot(p.x+222,p.z+425)<66

export const westVisits = [
  {id:'citta-2000',name:'Città 2000',x:-1381,z:-2259,lift:9,pose:{x:-1404,y:271,z:-2271,heading:117,pitch:-34},
    walk:{x:-1404,z:-2268,heading:104,pitch:4},label:['Città 2000',0,-65] as Caption},
  {id:'via-degli-stadi',name:'Via degli Stadi',x:-2100,z:-2225,lift:6,pose:{x:-2125,y:278,z:-2214,heading:249,pitch:-15},
    walk:{x:-2122,z:-2210,heading:249,pitch:3},label:['Via degli Stadi',40,78,'left'] as Caption},
  {id:'marulla',name:'Stadio San Vito-Gigi Marulla',x:-2429,z:-2239,lift:15,pose:{x:-2260,y:368,z:-2037,heading:313,pitch:-25},
    walk:{x:-2430.62,z:-2243.5,heading:78,pitch:3},label:['Marulla',0,-76] as Caption},
  {id:'campo-scuola',name:'Campo Scuola',x:-2600,z:-2114,lift:3,pose:{x:-2718,y:319,z:-2022,heading:55,pitch:-28},
    walk:{x:-2644,z:-2128,heading:49,pitch:1},label:['Campo Scuola',0,108] as Caption},
]

export const northVisits = [
  {id:'vaglio-lise',name:'Stazione di Vaglio Lise',x:26,z:-3162,lift:16,pose:{x:-118,y:248,z:-3150,heading:52,pitch:-17},
    walk:{x:12,z:-3215.8,heading:91,pitch:8},label:['Vaglio Lise',0,-24] as Caption},
  {id:'torre-alta',name:'Torre Alta',x:-937,z:-3355,lift:20,pose:{x:-860,y:300,z:-3220,heading:325,pitch:-20},
    walk:{x:-900,z:-3300,heading:325,pitch:4},label:['Torre Alta',0,-24] as Caption},
  {id:'parco-green',name:'Parco Nicholas Green',x:-938,z:-3793,lift:6,pose:{x:-780,y:240,z:-3745,heading:321,pitch:-34},
    walk:{x:-808,z:-3783,heading:315,pitch:0},label:['Parco Green',0,-24] as Caption},
  {id:'piscina',name:'Piscina comunale',x:-1325,z:-3507,lift:8,pose:{x:-1215,y:265,z:-3425,heading:320,pitch:-34},
    walk:{x:-1252.6,z:-3454,heading:348,pitch:2},label:['Piscina',0,-24] as Caption},
]

export const eastVisits = [
  {id:'cimitero',name:'Cimitero di Cosenza',x:1300,z:-520,lift:10,pose:{x:1390,y:420,z:-600,heading:225,pitch:-25},
    walk:{x:1335,z:-540,heading:260,pitch:2},label:['Cimitero',20,-24,'right'] as Caption},
  {id:'palasport',name:'Palasport di Casali',x:879,z:169,lift:14,pose:{x:823,y:297,z:225,heading:45,pitch:-27},
    walk:{x:913,z:168,heading:269,pitch:4},label:['Palasport',30,-40,'left'] as Caption},
  {id:'stazione-casali',name:'Stazione di Casali',x:649,z:153,lift:12,pose:{x:600,y:285,z:215,heading:38,pitch:-23},
    walk:{x:634,z:157.6,heading:98,pitch:3},label:['Stazione',0,60] as Caption},
]

export function locationName(p:Pose,walking=false) {
  if(walking && contains(center,p.x,p.z)) {
    const {along,distance}=nearestWalk(p.x,p.z)
    if(distance<18) {
      if(along<139) return 'Confluenza'
      if(Math.abs(along-walkStops[2].at)<34) return 'Piazza Duomo'
      if(along>790) return 'Piazza XV Marzo'
      return 'Corso Telesio'
    }
  }
  if (contains(west,p.x,p.z)) {
    const visit=westVisits.find(v=>Math.hypot(p.x-v.pose.x,p.z-v.pose.z)<45)
    if (visit) return visit.id==='marulla'?'Stadio Marulla':visit.name
    if (Math.hypot(p.x+2429,p.z+2239)<145) return 'Stadio Marulla'
    if (Math.hypot(p.x+2600,p.z+2114)<130) return 'Campo Scuola'
    if (p.x>-1660 && p.x< -1140 && p.z< -2000) return 'Città 2000'
    return 'Via degli Stadi'
  }
  if (contains(north,p.x,p.z)) {
    const near=northVisits.find(v=>Math.hypot(p.x-v.x,p.z-v.z)<170)
    return near?near.id==='vaglio-lise'?'Vaglio Lise':near.name:p.x>-420?'Via Popilia':'Torre Alta'
  }
  if (contains(east,p.x,p.z)) {
    const near=eastVisits.find(v=>Math.hypot(p.x-v.x,p.z-v.z)<(v.id==='cimitero'?130:80))
    if (near) return near.name
    if (p.z>-60) return 'Casali'
    if (p.z>-240) return 'Vallone di Rovito'
    if (p.z< -580) return 'SS107 Silana'
    return p.x>790?'Cimitero di Cosenza':'Via Gravina'
  }
  if (modern(p)) {
    const [near]=corsoVisits.filter(c=>c.name!=='Corso Mazzini').map(c=>({name:c.name,d:Math.hypot(p.x-c.x,p.z-c.z)})).sort((a,b)=>a.d-b.d)
    if (near.d<90) return near.name
    return Math.abs(p.x+240-.35*(p.z+450))<60 && p.z>-1380?'Corso Mazzini':'Città nuova'
  }
  const nearest=visits.find(v=>Math.hypot(p.x-v.x,p.z-v.z)<85)
  if (nearest) return nearest.name
  if (Math.hypot(p.x-30,p.z+344)<175) return 'Confluenza'
  if (Math.hypot(p.x+77,p.z-346)<174) return 'Castello'
  if (Math.hypot(p.x-130,p.z-71)<125) return 'Piazza Duomo'
  return contains(oldTown,p.x,p.z)?'Centro storico':'Cosenza'
}

export function chart(network:Pick<Network,'roads'|'rivers'|'trees'>, buildings:Building[], context:[Point[],number][]) {
  const {x:ox,z:oz,width,depth}=city
  const left=ox-width/2, top=oz-depth/2
  const resolution=.75
  const tile=document.createElement('canvas')
  tile.width=(width+600)*resolution
  tile.height=(depth+600)*resolution
  const ink=tile.getContext('2d')!
  ink.fillStyle='#243b41'
  ink.fillRect(0,0,tile.width,tile.height)
  ink.scale(resolution,resolution)
  ink.translate(300-left,300-top)
  function path(p:Point[]) {
    ink.beginPath()
    if (!p.length) return
    ink.moveTo(...p[0])
    for (let i=1;i<p.length;i++) ink.lineTo(...p[i])
  }
  ink.fillStyle='#294a44'
  for (const [x,z] of network.trees) {
    ink.beginPath()
    ink.arc(x,z,10,0,Math.PI*2)
    ink.fill()
  }
  ink.fillStyle='#435660'
  for (const ring of [...buildings.map(b=>b.ring),...context.map(([p])=>p)]) {
    if (!contains(city,...ring[0],350)) continue
    path(ring)
    ink.fill()
  }
  ink.lineCap='round'
  ink.lineJoin='round'
  for (const {p,w} of network.rivers) {
    path(p)
    ink.strokeStyle='#52a7b6'
    ink.lineWidth=w+4
    ink.stroke()
  }
  for (const [p,w] of network.roads) {
    path(p)
    ink.strokeStyle=w>=6?'#91a1a1':'#6d8184'
    ink.lineWidth=w*.85+1.15
    ink.stroke()
  }
  const airRoute=new Path2D()
  for(const route of ['centro','corso'] as const) {
    for(let t=0;t<=duration;t++) {
      const p=tourPose(t,route)
      if(t===0) airRoute.moveTo(p.x,p.z)
      else airRoute.lineTo(p.x,p.z)
    }
  }
  const walkRoute=new Path2D()
  for(const [x,z] of promenade) walkRoute.lineTo(x,z)
  const historicPins=walkStops.map(({at,name})=>({...walkAt(at),label:[name,0,-28] as Caption}))
  const corsoWalkPins=corsoVisits.map(({walk,label})=>({...walk,label}))
  const westWalkPins=westVisits.map(({walk,label})=>({...walk,label}))
  const northWalkPins=northVisits.map(({walk,label})=>({...walk,label}))
  const eastWalkPins=eastVisits.map(({walk,label})=>({...walk,label}))
  const walkPins=[...historicPins,...corsoWalkPins,...westWalkPins,...northWalkPins,...eastWalkPins]
  const airPins=[...stops,...visits,...corsoVisits,...westVisits,...northVisits,...eastVisits]
  const overviewLabels=new Set(['Confluenza','Duomo','Castello','Corso Mazzini','Piazza Bilotti','Città 2000','Marulla','Campo Scuola','Vaglio Lise','Torre Alta','Cimitero','Stazione'])
  return (canvas:HTMLCanvasElement,p:Pose,full?:Area,walking=false)=>{
    const g=canvas.getContext('2d')!
    const w=canvas.width, h=canvas.height, scale=full?Math.min(w/(full.width+120),h/(full.depth+120)):w/(walking?142:544)
    const cx=full?full.x:clamp(p.x,left+20,left+width-20), cz=full?full.z:clamp(p.z+(walking?6:24),top+20,top+depth-20)
    const overview=full===city
    const k=overview?1/scale:full?Math.max(full.width,full.depth)/1000:walking?.28:1
    g.save()
    g.translate(w/2-cx*scale,h/2-cz*scale)
    g.scale(scale,scale)
    g.fillStyle='#243b41'
    g.fillRect(cx-w/scale,cz-h/scale,2*w/scale,2*h/scale)
    g.drawImage(tile,left-300,top-300,width+600,depth+600)
    if(![west,north,east].includes(full!)) {
      g.save()
      g.strokeStyle=walking?'#9df4c8':'#ffda65'
      g.lineWidth=overview?1.5*k:(walking?5:3.6)*k
      g.lineCap='round'
      if(!walking) g.setLineDash([6,9])
      g.stroke(walking?walkRoute:airRoute)
      g.restore()
    }
    if (full) {
      g.lineWidth=2
      g.strokeStyle='#a1b5b69a'
      const parts=full.parts??[full], frame=({x,z,width,depth}:Area,out=0)=>[x-width/2-out,z-depth/2-out,width+2*out,depth+2*out] as const
      for (const part of parts) {
        // Without the side shared with another part.
        const visible=new Path2D()
        visible.rect(...frame(full,100))
        for (const other of parts) if (other!==part) visible.rect(...frame(other,2))
        g.save()
        g.clip(visible,'evenodd')
        g.strokeRect(...frame(part))
        g.restore()
      }
    }
    const pins=full===corso ? (walking?corsoWalkPins:corsoVisits) : full===west ? (walking?westWalkPins:westVisits) : full===north ? (walking?northWalkPins:northVisits)
      : full===east ? (walking?eastWalkPins:eastVisits)
      : full===oldTown ? (walking?historicPins:[...stops,...visits]) : (walking?walkPins:airPins)
    for (const {x,z,label:[text,dx,dz,align]} of pins) {
      g.beginPath()
      g.arc(x,z,(overview?4.5:full?10:8)*k,0,Math.PI*2)
      g.fillStyle='#ffcf54'
      g.fill()
      g.lineWidth=(overview?1.5:full?4:3)*k
      g.strokeStyle='#192e36'
      g.stroke()
      if (full && (!overview || overviewLabels.has(text))) {
        // On the map of the whole city the east side has no room beside its pins.
        const flip=overview && align==='left', offset=overview?k*.45:1, tx=x+(flip?-dx:dx)*offset, tz=z+dz*offset
        g.font='800 '+(overview?24:38)*k+'px Manrope'
        g.textAlign=flip?'right':align??'center'
        g.strokeStyle='#16252f'
        g.lineWidth=(overview?4:8)*k
        g.strokeText(text,tx,tz)
        g.fillStyle='#fff'
        g.fillText(text,tx,tz)
      }
    }
    if (!contains(full ?? city,p.x,p.z)) { g.restore(); return }
    g.translate(p.x,p.z)
    g.scale(k,k)
    g.rotate(p.heading*rad)
    const glow=g.createRadialGradient(0,0,1,0,0,112)
    glow.addColorStop(0,'#ffdc76a6')
    glow.addColorStop(1,'#ffdc7600')
    g.fillStyle=glow
    g.beginPath()
    g.moveTo(0,0)
    g.arc(0,0,overview?46:112,-2.16,-.98)
    g.fill()
    g.beginPath()
    const tip=overview?11:24, wing=overview?7:17
    g.moveTo(0,-tip)
    g.lineTo(wing,tip*.7)
    g.lineTo(0,tip*.38)
    g.lineTo(-wing,tip*.7)
    g.closePath()
    g.fillStyle='#ffcb40'
    g.strokeStyle='#fff'
    g.lineWidth=overview?2:4
    g.shadowColor='#12212b'
    g.shadowBlur=6
    g.fill()
    g.stroke()
    g.restore()
  }
}
