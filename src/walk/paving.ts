import * as THREE from 'three'
import { dist, mix, random, type Ground, type Point } from '../geo.ts'
import { weather } from '../materials.ts'
import { riverside, telesio } from './route.ts'

type Corner = [number, number, number, number] // x, z, u, v

function stonework() {
  const rand=random(9127)
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=2048
  const g=canvas.getContext('2d')!
  g.fillStyle='#827e74'
  g.fillRect(0,0,1024,2048)
  const widths=[0,56,89,183,277,371,465,559,653,747,841,935,968,1024]
  for(let i=1;i<widths.length;i++) {
    const x=widths[i-1], w=widths[i]-x
    const kerb=w===56, channel=w===33
    const count=kerb?17:channel?14:12
    const stops=Array.from({length:count},(_,j)=>(j+rand()*.36)*2048/count)
    stops.push(2048+stops[0])
    for(let j=0;j<count;j++) {
      const y=stops[j], h=stops[j+1]-y
      const shade=Math.round((kerb?159:channel?202:184)+rand()*28)
      for(const top of [y,y-2048]) {
        g.beginPath()
        g.roundRect(x+1.1,top+1.2,w-2.2,h-2.4,1.8+rand()*2.2)
        g.fillStyle='rgb('+shade+','+(shade-6)+','+(shade-15)+')'
        g.fill()
        g.strokeStyle='#40332640'
        g.lineWidth=1.5
        g.stroke()
        g.fillStyle='#fff4dc70'
        g.fillRect(x+3,top+2,w-6,1.4)
        g.fillRect(x+2,top+3,1,h-6)
      }
    }
    if(kerb) {
      const y=i===1?408:1440
      g.fillStyle='#655e51'
      g.fillRect(x+3,y,w-6,88)
      g.fillStyle='#302e29'
      for(let j=0;j<10;j++) g.fillRect(x+7,y+6+j*8,w-14,4)
    }
  }
  const pixels=g.getImageData(0,0,1024,2048)
  for(let i=0;i<pixels.data.length;i+=4) {
    const grit=rand()*22-11
    for(let j=0;j<3;j++) pixels.data[i+j]+=grit
  }
  g.putImageData(pixels,0,0)
  const map=new THREE.CanvasTexture(canvas)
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
      const a:Point=[x,z], b:Point=[x+5,z], c:Point=[x,z+5], d:Point=[x+5,z+5]
      for(const triangle of [[a,b,c],[d,c,b]]) {
        let poly=corners
        for(let i=0;i<3 && poly.length;i++) poly=clip(poly,triangle[i],triangle[(i+1)%3])
        for(let i=1;i<poly.length-1;i++) for(const [u,v,s,t] of [poly[0],poly[i+1],poly[i]]) {
          positions.push(u,ground(u,v)+lift,v)
          uv.push(s,t)
        }
      }
    }
  }
  function pave(path:Point[],half:number,lift:number) {
    let along=0
    const edges=path.map(([x,z],i)=>{
      const prev=path[Math.max(0,i-1)],next=path[Math.min(path.length-1,i+1)]
      const k=half/dist(prev,next)
      const dx=(next[0]-prev[0])*k, dz=(next[1]-prev[1])*k
      if(i) along+=dist(prev,path[i])
      const row=along/(4*half)
      return [[x+dz,z-dx,0,row],[x-dz,z+dx,1,row]] as [Corner,Corner]
    })
    for(let i=1;i<edges.length;i++) {
      const [a,b]=edges[i-1], [c,d]=edges[i]
      patch([a,c,d,b],lift)
    }
  }
  pave([...riverside,telesio[0]],1.08,.015)
  pave([...telesio,[284.8,315]],2.95,.024)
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
