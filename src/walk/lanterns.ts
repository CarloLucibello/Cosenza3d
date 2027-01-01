import * as THREE from 'three'
import { accendi } from '../lampade.ts'
import { Kit, paint } from '../places/kit.ts'
import { freeAfterUpload } from '../telefono.ts'
import { nearestWalk } from './route.ts'
import type { Frontage } from './shops.ts'

function plaques(fronts:Frontage[]) {
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=384
  const g=canvas.getContext('2d')!
  const positions:number[]=[], uv:number[]=[]
  const streets:[string,number,number][]=[['CORSO TELESIO',-44,-194],['PIAZZA DUOMO',80,48],['PIAZZA XV MARZO',275,285]]
  for(const [i,[name,x,z]] of streets.entries()) {
    const row=i*128
    g.fillStyle='#dfd1af'
    g.fillRect(0,row,512,128)
    g.lineWidth=5
    g.strokeStyle='#766a54'
    g.strokeRect(8,row+8,496,112)
    g.fillStyle='#39352d'
    g.font='bold 47px Georgia, serif'
    g.textAlign='center'
    g.fillText(name,256,row+80,462)
    const s=nearestWalk(x,z).along
    const {f,y}=fronts.reduce((a,b)=>Math.abs(a.along-s)<Math.abs(b.along-s)?a:b)
    const p=(u:number,v:number)=>f.p3(-.084,y+3.1+v,u-.63)
    const a=p(-.68,-.17), b=p(.68,-.17), c=p(.68,.17), d=p(-.68,.17)
    positions.push(...a,...b,...c,...a,...c,...d)
    const v=1-(i+1)/3,t=1-i/3
    uv.push(0,v,1,v,1,t,0,v,1,t,0,t)
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  const map=freeAfterUpload(new THREE.CanvasTexture(canvas),canvas)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  const mesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map}))
  mesh.name='Targhe di Corso Telesio e delle piazze'
  mesh.receiveShadow=true
  return mesh
}

export function addLanterns(scene:THREE.Scene,fronts:Frontage[]) {
  const kit=new Kit()
  let last=-Infinity
  for(const {f,y,along} of fronts) {
    if(along-last<18) continue
    last=along
    const bar=(out:number,h:number,v:number,w:number,rise:number,d:number,angle=0)=>{
      const shape=new THREE.BoxGeometry(w,rise,d).rotateX(angle)
      kit.add('iron',shape,f.matrix(-out,y+h,v))
    }
    bar(.065,3.8,0,.14,.5,.16)
    bar(.42,3.98,0,.055,.055,.81)
    bar(.35,3.8,0,.04,.04,.6,-.62)
    bar(.72,3.92,0,.04,.16,.04)
    const glass=new THREE.BoxGeometry(.265,.38,.265)
    kit.add('glass',glass,f.matrix(-.72,y+3.55,0))
    accendi('globe',f.matrix(-.72,y+3.55,0).elements.slice(12))
    for(const v of [-.134,.134]) for(const u of [-.134,.134]) bar(.72+u,3.55,v,.03,.4,.03)
    bar(.72,3.34,0,.32,.05,.32)
    bar(.72,3.75,0,.4,.04,.4)
    kit.add('iron',new THREE.ConeGeometry(.28,.14,4,1,false,Math.PI/4),f.matrix(-.72,y+3.84,0))
  }
  const group=kit.build({iron:paint(0x282a29,'smooth'),glass:new THREE.MeshLambertMaterial({color:0xe9ca89,emissive:0x49310f})})
  group.name='Lanterne di Corso Telesio'
  group.add(plaques(fronts))
  scene.add(group)
}
