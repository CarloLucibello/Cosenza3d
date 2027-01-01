import { city, contains } from './areas.ts'
import type { City } from './citta.ts'
import type { Point } from './geo.ts'

/** Pixels per metre of the tile, and the metres it reaches beyond the city on each side. */
export const margin=300
export const resolution=Math.min(.75,6000/(Math.max(city.width,city.depth)+2*margin))

/** The tile of the map: roads, rivers, trees and buildings on the ground of the whole city. The build paints it once, the game only shows it. */
export function drawMap(canvas:HTMLCanvasElement,{roads,rivers,trees,outlines}:City['map']) {
  const {x:ox,z:oz,width,depth}=city
  const left=ox-width/2, top=oz-depth/2
  canvas.width=(width+2*margin)*resolution
  canvas.height=(depth+2*margin)*resolution
  const ink=canvas.getContext('2d')!
  ink.fillStyle='#243b41'
  ink.fillRect(0,0,canvas.width,canvas.height)
  ink.scale(resolution,resolution)
  ink.translate(margin-left,margin-top)
  function path(p:Point[]) {
    ink.beginPath()
    if (!p.length) return
    ink.moveTo(...p[0])
    for (let i=1;i<p.length;i++) ink.lineTo(...p[i])
  }
  ink.fillStyle='#294a44'
  for (const [x,z] of trees) {
    ink.beginPath()
    ink.arc(x,z,10,0,Math.PI*2)
    ink.fill()
  }
  ink.fillStyle='#435660'
  for (const ring of outlines) {
    if (!contains(city,...ring[0],350)) continue
    path(ring)
    ink.fill()
  }
  ink.lineCap='round'
  ink.lineJoin='round'
  for (const {p,w} of rivers) {
    path(p)
    ink.strokeStyle='#52a7b6'
    ink.lineWidth=w+4
    ink.stroke()
  }
  for (const [p,w] of roads) {
    path(p)
    ink.strokeStyle=w>=6?'#91a1a1':'#6d8184'
    ink.lineWidth=w*.85+1.15
    ink.stroke()
  }
}
