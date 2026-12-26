import * as THREE from 'three'
import type { P2 } from '../kit.ts'

export function sign(group:THREE.Group,p:P2,out:P2,y:number,width:number,height:number,text:string,color:string) {
  if (typeof document==='undefined') return
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=Math.round(512*height/width)
  const g=canvas.getContext('2d')!
  g.fillStyle='#f6f3eb'
  g.fillRect(0,0,canvas.width,canvas.height)
  g.fillStyle=color
  g.font='bold '+Math.floor(canvas.height*.72)+'px sans-serif'
  g.textAlign='center'
  g.textBaseline='middle'
  g.fillText(text,256,canvas.height/2,482)
  const map=new THREE.CanvasTexture(canvas)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshLambertMaterial({map}))
  mesh.rotation.y=Math.atan2(...out)
  mesh.position.set(p[0],y,p[1])
  mesh.receiveShadow=true
  group.add(mesh)
}
