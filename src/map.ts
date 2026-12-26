import { type Pose, tourPose } from './flight.ts'
import { type Point, type Network, rad, clamp } from './geo.ts'
import type { Building } from './buildings.ts'

export const stops = [
  {name:'Confluenza', x:30, z:-344, lift:2, t:0},
  {name:'Duomo', x:141, z:78, lift:24, t:37},
  {name:'Castello normanno-svevo', x:-77, z:349, lift:29, t:63},
]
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
  for (let t=0;t<=90;t++) {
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
    for (const {x,z,name} of stops) {
      g.beginPath()
      g.arc(x,z,full?10:8,0,Math.PI*2)
      g.fillStyle='#ffcf54'
      g.fill()
      g.lineWidth=full?4:3
      g.strokeStyle='#192e36'
      g.stroke()
      if (full) {
        g.font='800 32px Manrope'
        g.textAlign='center'
        g.strokeStyle='#16252f'
        g.lineWidth=8
        g.strokeText(name,x,z-24)
        g.fillStyle='#fff'
        g.fillText(name,x,z-24)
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
