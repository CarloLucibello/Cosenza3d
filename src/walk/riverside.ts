import * as THREE from 'three'
import { type Ground, type Obstacle } from '../geo.ts'
import { frame, Kit, paint } from '../places/kit.ts'
import { freeAfterUpload } from '../telefono.ts'
import { walkAt } from './route.ts'

function signFace() {
  const canvas=document.createElement('canvas')
  canvas.width=768
  canvas.height=288
  const g=canvas.getContext('2d')!
  g.fillStyle='#24453f'
  g.fillRect(0,0,768,288)
  g.strokeStyle='#e7d6ac'
  g.lineWidth=7
  g.strokeRect(12,12,744,264)
  g.fillStyle='#fff4d4'
  g.font='bold 69px Georgia, serif'
  g.fillText('Corso Telesio',60,118)
  g.font='52px Georgia, serif'
  g.fillText('Piazza Duomo',60,213)
  g.beginPath()
  g.moveTo(642,198)
  g.lineTo(642,81)
  g.moveTo(598,127)
  g.lineTo(642,81)
  g.lineTo(686,127)
  g.lineWidth=15
  g.stroke()
  const map=freeAfterUpload(new THREE.CanvasTexture(canvas),canvas)
  map.colorSpace=THREE.SRGBColorSpace
  return new THREE.Mesh(new THREE.PlaneGeometry(1.65,.62),new THREE.MeshLambertMaterial({map}))
}

export function addRiverside(scene:THREE.Scene,ground:Ground) {
  const kit=new Kit(), obstacles:Obstacle[]=[]
  function place(s:number,offset:number) {
    const {x,z,heading}=walkAt(s)
    const p=frame(x,z,heading).p2(0,offset)
    const f=frame(...p,heading), y=ground(...p)
    const cylinder=(m:string,top:number,bottom:number,h:number,level:number)=>
      kit.add(m,new THREE.CylinderGeometry(top,bottom,h,10),f.matrix(0,y+level,0))
    return {f,y,cylinder}
  }

  for(const s of [35,72,109]) {
    const {f,y}=place(s,-2.25)
    const box=(m:string,w:number,h:number,d:number,u:number,v:number,rise:number)=>
      kit.add(m,new THREE.BoxGeometry(d,h,w),f.matrix(u,y+rise,v))
    for(const u of [-.64,.64]) {
      box('iron',.09,.86,.39,u,0,.03)
      box('iron',.075,.73,.07,u,-.21,.69)
      box('iron',.085,.06,.5,u,0,.63)
      box('iron',.055,.23,.055,u,.17,.52)
    }
    for(let i=0;i<4;i++) {
      box('wood',1.85,.055,.1,0,i*.12-.15,.46)
      box('wood',1.85,.09,.055,0,-.16,.65+i*.12)
    }
    obstacles.push({ring:f.rect(-.93,.93,-.25,.25),top:y+1.06})
  }
  for(const s of [12,47,88,121]) {
    const {f,y,cylinder}=place(s,1.55)
    cylinder('iron',.17,.23,.44,0)
    cylinder('iron',.1,.16,.29,.34)
    cylinder('iron',.052,.085,2.4,1.67)
    cylinder('iron',.14,.11,.08,2.87)
    cylinder('glass',.165,.115,.39,3.1)
    cylinder('iron',.04,.245,.21,3.39)
    cylinder('iron',.014,.042,.14,3.55)
    for(const u of [-.105,.105]) for(const v of [-.105,.105])
      kit.add('iron',new THREE.BoxGeometry(.02,.4,.02),f.matrix(u,y+3.1,v))
    obstacles.push({ring:f.rect(-.2,.2,-.2,.2),top:y+3.62})
  }

  const {f,y,cylinder}=place(6,-2.1)
  cylinder('iron',.055,.075,2.6,.98)
  kit.add('iron',new THREE.BoxGeometry(1.7,.67,.085),f.matrix(-.1,y+1.95,0))
  obstacles.push({ring:f.rect(-.15,.08,-.85,.85),top:y+2.29})
  const group=kit.build({iron:paint(0x36403e,'smooth'),wood:paint(0x94613c),glass:paint(0xf1d8a6,'smooth')})
  group.name='Lungobusento'
  if(typeof document!=='undefined') {
    const sign=signFace()
    sign.applyMatrix4(f.matrix(-.146,y+1.95,0))
    group.add(sign)
  }
  scene.add(group)
  return obstacles
}
