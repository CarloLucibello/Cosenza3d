import * as THREE from 'three'
import { near, outline, within } from '../duomo/piazza.ts'
import { dist, mix, random, type Ground, type Point } from '../geo.ts'
import { weather } from '../materials.ts'
import { freeAfterUpload, side } from '../telefono.ts'
import { riverside, telesio } from './route.ts'

type Corner = [number, number, number, number] // x, z, u, v

const slabWidth=356

function stonework() {
  const rand=random(9127)
  const canvas=document.createElement('canvas')
  const width=side(1024)
  canvas.width=width
  canvas.height=2*width
  const g=canvas.getContext('2d')!
  g.scale(width/1024,width/1024)
  // Dark basalt, as in telesio-balconi (8 March 2026) and telesio-uscita-piazza.
  g.fillStyle='#403e3b'
  g.fillRect(0,0,1024,2048)
  for(const start of [0,1024-slabWidth]) {
    let y=0
    for(let i=0;i<42;i++) {
      const bottom=i===41?2048:Math.round((i+1+rand()*.16)*2048/42)
      for(let x=start-(i%2?44:0);x<start+slabWidth;) {
        const w=76+Math.floor(rand()*38)
        const left=Math.max(x,start), right=Math.min(x+w,start+slabWidth)
        x+=w
        if(right-left<6) continue
        const shade=Math.round(92+rand()*22)
        g.fillStyle='rgb('+shade+','+(shade+1)+','+(shade+1)+')'
        g.beginPath()
        g.roundRect(left+1,y+1,right-left-2,bottom-y-2,1.3+rand()*1.8)
        g.fill()
        g.fillStyle='#fff4dc22'
        g.fillRect(left+3,y+1,right-left-6,1+rand())
        for(let j=0;j<7;j++) {
          g.fillStyle=rand()<.5?'#30282020':'#f9ebce16'
          g.fillRect(left+rand()*(right-left),y+rand()*(bottom-y),2+rand()*7,1+rand()*2)
        }
      }
      y=bottom
    }
  }
  for(const x of [slabWidth,1024-slabWidth-25]) for(let y=0;y<2048;y+=128) {
    g.fillStyle=rand()<.5?'#7b7872':'#73706b'
    g.fillRect(x+1,y+1,23,126)
  }

  // Worn river pebbles between two longitudinal rows of kerbstones.
  const edge=slabWidth+25
  g.fillStyle='#928471'
  g.fillRect(edge,0,1024-2*edge,2048)
  for(let y=8;y<2048;y+=16) {
    for(let x=edge+9+rand()*6;x<1024-edge-7;x+=15+rand()*5) {
      const z=y+rand()*5-2.5, shade=Math.round(108+rand()*76)
      g.beginPath()
      g.ellipse(x,z,6+rand()*5,4+rand()*4,rand()*Math.PI,0,Math.PI*2)
      g.fillStyle='rgb('+shade+','+(shade-6)+','+(shade-13)+')'
      g.fill()
      g.strokeStyle='#31291e60'
      g.lineWidth=1.3
      g.stroke()
      g.fillStyle='#fff9de55'
      g.fillRect(x-4,z-4,2+rand()*5,1.6)
    }
  }
  g.fillStyle='#5b534b'
  g.fillRect(edge,1380,1024-2*edge,56)
  g.fillStyle='#292824'
  for(let x=edge+6;x<1024-edge-6;x+=8) g.fillRect(x,1386,4,44)
  const pixels=g.getImageData(0,0,canvas.width,canvas.height)
  const grain=width/1024
  for(let i=0;i<pixels.data.length;i+=4) {
    const grit=(rand()*12-6)*grain
    for(let j=0;j<3;j++) pixels.data[i+j]+=grit
  }
  g.putImageData(pixels,0,0)
  const map=freeAfterUpload(new THREE.CanvasTexture(canvas),canvas)
  map.wrapT=THREE.RepeatWrapping
  map.anisotropy=8
  map.colorSpace=THREE.SRGBColorSpace
  return map
}

// Clip the paving to each terrain triangle, carrying the street coordinates across the cut.
function clip(poly:Corner[],a:Point,b:Point) {
  const side=(p:Corner)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
  const out:Corner[]=[]
  for(let i=0;i<poly.length;i++) {
    const p=poly[i], q=poly[(i+1)%poly.length]
    const from=side(p),to=side(q)
    if(from>=0) out.push(p)
    if(from*to<0) out.push(p.map((v,k)=>mix(v,q[k],from/(from-to))) as Corner)
  }
  return out
}

export function addPaving(scene:THREE.Scene,ground:Ground) {
  const positions:number[]=[], uv:number[]=[]
  function patch(corners:Corner[],lift:number) {
    const xs=corners.map(v=>v[0]), zs=corners.map(v=>v[1])
    const cell=(x:number)=>5*Math.floor(x/5)
    for(let x=cell(Math.min(...xs));x<Math.max(...xs);x+=5) for(let z=cell(Math.min(...zs));z<Math.max(...zs);z+=5) {
      // The terrain has a finer grid around Piazza Duomo.
      const parts=near(x+2.5,z+2.5)?3:1, side=5/parts
      for(let i=0;i<parts;i++) for(let j=0;j<parts;j++) {
        const [u,v]=[x+i*side,z+j*side]
        const a:Point=[u,v], b:Point=[u+side,v], c:Point=[u,v+side], d:Point=[u+side,v+side]
        for(const triangle of [[a,b,c],[d,c,b]]) {
          let poly=corners
          for(let k=0;k<3 && poly.length;k++) poly=clip(poly,triangle[k],triangle[(k+1)%3])
          for(let k=1;k<poly.length-1;k++) for(const [px,pz,s,t] of [poly[0],poly[k+1],poly[k]]) {
            positions.push(px,ground(px,pz)+lift,pz)
            uv.push(s,t)
          }
        }
      }
    }
  }
  function pave(path:Point[],half:number,lift:number,pebbles=false) {
    // Outside Telesio repeat only the flagstones, at the same scale.
    const strips=pebbles?1:Math.max(1,Math.round(half/1.03)), span=pebbles?1:slabWidth/1024
    let along=0
    const edges=path.map(([x,z],i)=>{
      const prev=path[Math.max(0,i-1)],next=path[Math.min(path.length-1,i+1)]
      const k=half/dist(prev,next)
      const dx=(next[0]-prev[0])*k, dz=(next[1]-prev[1])*k
      if(i) along+=dist(prev,path[i])
      const row=along*strips*span/(4*half)
      return (k:number,u:number):Corner=>[x+dz*k,z-dx*k,u,row]
    })
    for(let i=1;i<edges.length;i++) for(let j=0;j<strips;j++) {
      const a=1-2*j/strips, b=1-2*(j+1)/strips
      const prev=edges[i-1], next=edges[i]
      patch([prev(a,0),next(a,0),next(b,span),prev(b,span)],lift)
    }
  }
  pave([...riverside,telesio[0]],1.08,.015)
  // The terrain draws the street across Piazza Duomo, between these two points.
  const inside=telesio.map(p=>within(p,outline)), [enter,leave]=[inside.indexOf(true),inside.lastIndexOf(true)]
  pave([...telesio.slice(0,enter),[66.7,10.2]],2.95,.024,true)
  pave([[111.4,77.2],...telesio.slice(leave+1),[284.8,315]],2.95,.024,true)
  const ring:Point[]=Array.from({length:33},(_,i)=>{
    const a=2*Math.PI*i/32
    return [280.7+10.2*Math.cos(a),325.1+10.2*Math.sin(a)]
  })
  pave(ring,1.9,.038)
  pave([[272.7,331.4],[263.1,339.4]],3.8,.021)
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geometry.computeVertexNormals()
  const material=weather(new THREE.MeshLambertMaterial({map:stonework()}),'plaster')
  const paving=new THREE.Mesh(geometry,material)
  paving.name='Basolato di Corso Telesio'
  paving.receiveShadow=true
  scene.add(paving)
}
