import { duration, type Pose, tourPose } from './flight.ts'
import { rad, clamp } from './geo.ts'
import { center, city, contains, corso, east, north, oldTown, west, type Area } from './areas.ts'
import { margin } from './mappa.ts'
import { type Caption, corsoVisits, eastVisits, northVisits, westVisits } from './visite.ts'
import { nearestWalk, promenade, walkAt, walkStops } from './walk/route.ts'

export { corsoVisits, eastVisits, northVisits, westVisits }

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

export const modern=(p:{x:number,z:number})=>(!contains(oldTown,p.x,p.z) && contains(center,p.x,p.z)) || Math.hypot(p.x+222,p.z+425)<66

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

/** `tile` is the picture that the build paints with `drawMap` in src/mappa.ts. It may arrive when the map is already on show. */
export function chart(tile:Promise<CanvasImageSource>) {
  let ground:CanvasImageSource|undefined, again:(()=>void)|undefined
  tile.then(picture=>{ ground=picture; again?.() },()=>{})
  const {x:ox,z:oz,width,depth}=city
  const left=ox-width/2, top=oz-depth/2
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
  return function draw(canvas:HTMLCanvasElement,p:Pose,full?:Area,walking=false) {
    // The large map is drawn once, when it opens.
    if (full && !ground) again=()=>draw(canvas,p,full,walking)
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
    if (ground) g.drawImage(ground,left-margin,top-margin,width+2*margin,depth+2*margin)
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
