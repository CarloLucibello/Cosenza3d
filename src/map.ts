import { duration, type Pose, tourPose } from './flight.ts'
import { type Point, type Network, rad, clamp } from './geo.ts'
import type { Building } from './buildings.ts'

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

export function locationName(p:Pose) {
  const nearest=visits.find(v=>Math.hypot(p.x-v.x,p.z-v.z)<85)
  if (nearest) return nearest.name
  if (Math.hypot(p.x-30,p.z+344)<175) return 'Confluenza'
  if (Math.hypot(p.x+77,p.z-346)<174) return 'Castello'
  if (Math.hypot(p.x-130,p.z-71)<125) return 'Piazza Duomo'
  return 'Centro storico'
}

export function chart(network:Network, buildings:Building[], context:[Point[],number][]) {
  const tile=document.createElement('canvas')
  tile.width=tile.height=2000
  const ink=tile.getContext('2d')!
  ink.fillStyle='#243b41'
  ink.fillRect(0,0,2000,2000)
  ink.translate(1000,1000)
  ink.scale(1.25,1.25)
  function path(p:Point[]) {
    ink.beginPath()
    for (const [x,z] of p) ink.lineTo(x,z)
  }
  ink.fillStyle='#294a44'
  for (const [x,z] of network.trees) {
    ink.beginPath()
    ink.arc(x,z,10,0,Math.PI*2)
    ink.fill()
  }
  ink.fillStyle='#435660'
  for (const ring of [...buildings.map(b=>b.ring),...context.map(([p])=>p)]) {
    if (Math.max(Math.abs(ring[0][0]),Math.abs(ring[0][1]))>850) continue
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
  ink.strokeStyle='#ffda65'
  ink.lineWidth=3.6
  ink.setLineDash([6,9])
  ink.beginPath()
  for (let t=0;t<=duration;t++) {
    const p=tourPose(t)
    ink.lineTo(p.x,p.z)
  }
  ink.stroke()
  return (canvas:HTMLCanvasElement,p:Pose,full=false)=>{
    const g=canvas.getContext('2d')!
    const w=canvas.width, h=canvas.height, scale=w/(full?1120:544)
    const cx=full?0:clamp(p.x,-480,480), cz=full?0:clamp(p.z+24,-480,480)
    g.save()
    g.translate(w/2-cx*scale,h/2-cz*scale)
    g.scale(scale,scale)
    g.drawImage(tile,-800,-800,1600,1600)
    if (full) {
      g.lineWidth=2
      g.strokeStyle='#a1b5b69a'
      g.strokeRect(-500,-500,1000,1000)
    }
    for (const {x,z,label:[text,dx,dz,align]} of [...stops,...visits]) {
      g.beginPath()
      g.arc(x,z,full?10:8,0,Math.PI*2)
      g.fillStyle='#ffcf54'
      g.fill()
      g.lineWidth=full?4:3
      g.strokeStyle='#192e36'
      g.stroke()
      if (full) {
        g.font='800 38px Manrope'
        g.textAlign=align??'center'
        g.strokeStyle='#16252f'
        g.lineWidth=8
        g.strokeText(text,x+dx,z+dz)
        g.fillStyle='#fff'
        g.fillText(text,x+dx,z+dz)
      }
    }
    g.translate(p.x,p.z)
    g.rotate(p.heading*rad)
    const glow=g.createRadialGradient(0,0,1,0,0,112)
    glow.addColorStop(0,'#ffdc76a6')
    glow.addColorStop(1,'#ffdc7600')
    g.fillStyle=glow
    g.beginPath()
    g.moveTo(0,0)
    g.arc(0,0,112,-2.16,-.98)
    g.fill()
    g.beginPath()
    g.moveTo(0,-24)
    g.lineTo(17,17)
    g.lineTo(0,9)
    g.lineTo(-17,17)
    g.closePath()
    g.fillStyle='#ffcb40'
    g.strokeStyle='#fff'
    g.lineWidth=4
    g.shadowColor='#12212b'
    g.shadowBlur=6
    g.fill()
    g.stroke()
    g.restore()
  }
}
