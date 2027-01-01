import type { Pose } from './flight.ts'
import { rad, clamp } from './geo.ts'
import { center, city, contains, corso, east, extensions, north, oldTown, rende, west, type Area } from './areas.ts'
import { margin } from './mappa.ts'
import { type Caption, corsoVisits, eastVisits, northVisits, rendeVisits, westVisits } from './visite.ts'
import { nearestWalk, promenade, walkAt, walkStops } from './walk/route.ts'

export { corsoVisits, eastVisits, northVisits, rendeVisits, westVisits }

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

const modern=(p:{x:number,z:number})=>(!contains(oldTown,p.x,p.z) && contains(center,p.x,p.z)) || Math.hypot(p.x+222,p.z+425)<66

export function locationName(p:Pose,walking=false) {
  const extension=extensions.find(({area})=>contains(area,p.x,p.z))
  if (extension) {
    let name=extension.nome, nearest=90
    for (const {nome,x,z} of extension.luoghi) {
      const distance=Math.hypot(x-p.x,z-p.z)
      if (distance<nearest) { name=nome; nearest=distance }
    }
    return name
  }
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
  if (contains(rende,p.x,p.z)) {
    const near=rendeVisits.find(v=>Math.hypot(p.x-v.x,p.z-v.z)<170)
    if (near) return near.name
    if (p.x>-560) return 'Santa Chiara'
    return p.z>-4640?'Roges':p.z>-5560?'Commenda':'Villaggio Europa'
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

/** Pixels of the page within which a tap on the map means a place. */
const fingertip=12

const extensionCaptions=new Map<string, Caption>([
  ['Piazza degli Eroi',['Piazza degli Eroi',80,104,'left']],
  ['Castello Normanno',['Castello Normanno',80,-78,'left']],
])

/** `tile` is the picture that the build paints with `drawMap` in src/mappa.ts. It may arrive when the map is already on show. */
export function chart(tile:Promise<CanvasImageSource>) {
  let ground:CanvasImageSource|undefined, again:(()=>void)|undefined
  tile.then(picture=>{ ground=picture; again?.() },()=>{})
  const {x:ox,z:oz,width,depth}=city
  const left=ox-width/2, top=oz-depth/2
  const walkRoute=new Path2D()
  for(const [x,z] of promenade) walkRoute.lineTo(x,z)
  type Pin={name:string,x:number,z:number,label:Caption}
  const historicPins=walkStops.map(({at,name})=>({...walkAt(at),name,label:[name,0,-28] as Caption}))
  const corsoWalkPins=corsoVisits.map(({walk,name,label})=>({...walk,name,label}))
  const westWalkPins=westVisits.map(({walk,name,label})=>({...walk,name,label}))
  const northWalkPins=northVisits.map(({walk,name,label})=>({...walk,name,label}))
  const eastWalkPins=eastVisits.map(({walk,name,label})=>({...walk,name,label}))
  const rendeWalkPins=rendeVisits.map(({walk,name,label})=>({...walk,name,label}))
  const newPins=new Map(extensions.map(({area,luoghi})=>[area,luoghi.map(({nome,x,z}):Pin=>({
    name:nome,x,z,label:extensionCaptions.get(nome)??[nome,0,-28],
  }))]))
  const extensionPins=[...newPins.values()].flat()
  const walkPins=[...historicPins,...corsoWalkPins,...westWalkPins,...northWalkPins,...eastWalkPins,...rendeWalkPins,...extensionPins]
  const airPins=[...stops,...visits,...corsoVisits,...westVisits,...northVisits,...eastVisits,...rendeVisits,...extensionPins]
  const overviewLabels=new Set(['Confluenza','Duomo','Castello','Corso Mazzini','Piazza Bilotti','Città 2000','Marulla','Campo Scuola','Vaglio Lise','Torre Alta','Cimitero','Stazione','Via Mascagni','Stadio Lorenzon'])
  const pinsOf=(full:Area|undefined,walking:boolean):Pin[]=>full===corso ? (walking?corsoWalkPins:corsoVisits) : full===west ? (walking?westWalkPins:westVisits)
    : full===north ? (walking?northWalkPins:northVisits) : full===east ? (walking?eastWalkPins:eastVisits)
    : full===rende ? (walking?rendeWalkPins:rendeVisits)
    : full===oldTown ? (walking?historicPins:[...stops,...visits]) : (full && newPins.get(full)) ?? (walking?walkPins:airPins)
  /** Pixels per metre of a large map, and the metres that its symbols are measured in. */
  function fit({width,height}:HTMLCanvasElement,full:Area) {
    const scale=Math.min(width/(full.width+120),height/(full.depth+120))
    return {scale,k:full===city?1/scale:Math.max(full.width,full.depth)/1000}
  }
  /** Sets the font of a caption and says where it goes, or nothing if the map of the whole city leaves it out. */
  function caption(g:CanvasRenderingContext2D,{x,z,label:[text,dx,dz,align]}:Pin,full:Area,k:number) {
    const overview=full===city
    if (overview && !overviewLabels.has(text)) return
    // On the map of the whole city the east side has no room beside its pins.
    const flip=overview && align==='left', offset=overview?k*.45:1
    g.font='800 '+(overview?24:38)*k+'px Manrope'
    g.textAlign=flip?'right':align??'center'
    const {actualBoundingBoxLeft:left,actualBoundingBoxRight:right}=g.measureText(text), side=full.width/2+60-6*k
    const at=x+(flip?-dx:dx)*offset
    return {text,x:overview?clamp(at,full.x-side+left,full.x+side-right):at,z:z+dz*offset}
  }
  function draw(canvas:HTMLCanvasElement,p:Pose,full?:Area,walking=false) {
    // The large map is drawn once, when it opens.
    if (full && !ground) again=()=>draw(canvas,p,full,walking)
    const g=canvas.getContext('2d')!
    const w=canvas.width, h=canvas.height, large=full && fit(canvas,full), scale=large?large.scale:w/(walking?142:544)
    const cx=full?full.x:clamp(p.x,left+20,left+width-20), cz=full?full.z:clamp(p.z+(walking?6:24),top+20,top+depth-20)
    const overview=full===city
    const k=large?large.k:walking?.28:1
    g.save()
    g.translate(w/2-cx*scale,h/2-cz*scale)
    g.scale(scale,scale)
    g.fillStyle='#243b41'
    g.fillRect(cx-w/scale,cz-h/scale,2*w/scale,2*h/scale)
    if (ground) g.drawImage(ground,left-margin,top-margin,width+2*margin,depth+2*margin)
    if(walking && ![west,north,east,rende].includes(full!)) {
      g.save()
      g.strokeStyle='#9df4c8'
      g.lineWidth=overview?1.5*k:5*k
      g.lineCap='round'
      g.stroke(walkRoute)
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
    for (const pin of pinsOf(full,walking)) {
      g.beginPath()
      g.arc(pin.x,pin.z,(overview?4.5:full?10:8)*k,0,Math.PI*2)
      g.fillStyle='#ffcf54'
      g.fill()
      g.lineWidth=(overview?1.5:full?4:3)*k
      g.strokeStyle='#192e36'
      g.stroke()
      const written=full && caption(g,pin,full,k)
      if (written) {
        g.strokeStyle='#16252f'
        g.lineWidth=(overview?4:8)*k
        g.strokeText(written.text,written.x,written.z)
        g.fillStyle='#fff'
        g.fillText(written.text,written.x,written.z)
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
  /** What is under a point of a large map, in pixels of the page: a place, by its dot or its caption, or just the ground. */
  function pick(canvas:HTMLCanvasElement,full:Area,walking:boolean,at:{clientX:number,clientY:number}) {
    const g=canvas.getContext('2d')!, {scale,k}=fit(canvas,full), box=canvas.getBoundingClientRect()
    // The page may leave empty bands beside the drawing.
    const shown=Math.min(box.width/canvas.width,box.height/canvas.height)*scale
    const x=full.x+(at.clientX-box.x-box.width/2)/shown, z=full.z+(at.clientY-box.y-box.height/2)/shown
    let name:string|undefined, least=Infinity
    g.save()
    for (const pin of pinsOf(full,walking)) {
      const dot=Math.hypot(x-pin.x,z-pin.z)
      let words=Infinity
      const written=caption(g,pin,full,k)
      if (written) {
        const {actualBoundingBoxLeft:left,actualBoundingBoxRight:right,actualBoundingBoxAscent:up,actualBoundingBoxDescent:down}=g.measureText(written.text)
        const out=(v:number,from:number,to:number)=>Math.max(from-v,0,v-to)
        words=Math.hypot(out(x,written.x-left,written.x+right),out(z,written.z-up,written.z+down))
      }
      // A caption may cover the dot of another place: within 4 pixels the dot wins.
      const distance=Math.min(dot,words+4/shown)
      if (Math.min(dot,words)<fingertip/shown && distance<least) { name=pin.name; least=distance }
    }
    g.restore()
    return {x,z,name}
  }
  return {draw,pick}
}
