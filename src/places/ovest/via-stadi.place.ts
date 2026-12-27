import * as THREE from 'three'
import { sign } from './insegne.ts'
import type { Place } from '../../places.ts'
import { dist } from '../../geo.ts'
import { Kit, paint, type P2 } from '../kit.ts'
import { measuredRoof, type Surveyed } from './tetti.ts'

const id='31cc62d6124e4f94-0'
const entrance:P2=[-2195.76,-2215.61]

export default {
  name:'Cittadella del Volontariato, via degli Stadi 140',
  replace:[id],
  build(ground,buildings) {
    const site=buildings.find(b=>b.id===id)!, {ring,h,holes}=site
    const kit=new Kit(), signs=new THREE.Group()
    const base=ring.reduce((s,p)=>s+ground(...p),0)/ring.length
    // The roof has two levels in the LiDAR: the walls follow it, each side is dressed up to its own top.
    const survey=measuredRoof(site as Surveyed,base)
    const roof=survey ? survey.eave : base+h
    if (survey) {
      kit.walls('red',survey.dense(),(x,z)=>ground(x,z)-.7,(x,z)=>survey.at(x,z))
      survey.faces(kit,'roof','roof')
      kit.band('fascia',ring,roof-1.08,roof+.1,.44)
    } else {
      kit.prism('red',ring,(x,z)=>ground(x,z)-.7,roof,'roof')
      kit.band('fascia',ring,roof-1.08,roof+.1,.44)
      kit.band('steel',ring,roof+.08,roof+.21,.52)
      kit.cap('roof',ring,roof+.21)
    }
    const obstacles=survey ? survey.obstacles() : [{ring,holes,top:roof+.21}]
    for (let i=0;i<ring.length;i++) {
      const a=ring[i], b=ring[(i+1)%ring.length], len=dist(a,b)
      if (len<3.6) continue
      const dx=(b[0]-a[0])/len, dz=(b[1]-a[1])/len
      const out:P2=[dz,-dx]
      const at=(s:number,d=0):P2=>[a[0]+dx*s+dz*d,a[1]+dz*s-dx*d]
      const panel=(m:string,s:number,w:number,y0:number,y1:number,d=.08)=>
        kit.panel(m,at(s-w/2),at(s+w/2),y0,y1,out,d)
      const top=survey ? survey.at(...at(len/2)) : roof
      const door=dist(at(len/2),entrance)<4
      const count=Math.round(len/3.5), w=len/count
      for (let j=0;j<count;j++) {
        const s=(j+.5)*w
        panel('frame',s,w*.81,top-4.1,top-1.53)
        panel('glass',s,w*.77,top-4,top-1.65,.11)
        panel('frame',s,.08,top-4,top-1.65,.14)
        const bottom=top-1.8-((i+j)%4)*.7
        panel('shutter',s,w*.77,bottom,top-1.58,.17)
        for (let y=bottom+.11;y<top-1.65;y+=.16) panel('frame',s,w*.77,y,y+.018,.19)
        if (!door) {
          panel('glass',s,w*.72,base+2.35,top-5.4)
          panel('frame',s,.1,base+2.35,top-5.4,.15)
        }
      }
      if (!door) continue
      const y=ground(...at(len/2))
      const awning=[at(.45),at(len-.45),at(len-.45,2.1),at(.45,2.1)]
      kit.prism('fascia',awning,y+3.46,y+3.8)
      kit.cap('frame',awning,y+3.46,[],true)
      obstacles.push({ring:awning,top:y+3.8,holes:undefined})
      sign(signs,at(len*.68,.09),out,y+4.57,len*.46,1.33,'Cittadella del Volontariato','#1a7682')
      sign(signs,at(len*.19,.09),out,y+4.57,len*.25,1.33,'Sportello del cittadino','#274779')
      for (const [s,tint] of [[.886,'red'],[.9,'green'],[.914,'blue']] as const)
        panel(tint,len*s,.21,y+4.16,y+4.97,.115)
      for (let j=0;j<3;j++) {
        const s=len*(j+.5)/3, span=len/3-1.02
        panel('frame',s,span,y,y+3.21)
        panel('glass',s,span-.24,y,y+3.07,.15)
        for (let d=-1;d<=1;d+=.125) panel('steel',s+d*(span-.24)*.5,.04,y,y+3.06,.22)
        panel('frame',s,span,y+2.45,y+2.54,.24)
      }
      for (let j=0;j<4;j++) {
        const s=.62+(len-1.24)*j/3
        kit.prism('red',[at(s-.2),at(s+.2),at(s+.2,2.08),at(s-.2,2.08)],y-.64,y+3.52)
      }
    }
    const object=kit.build({
      red:paint(0xab4935),roof:paint(0x85817c),fascia:paint(0x757984),
      glass:paint(0x344953,'smooth'),shutter:paint(0xd0c3a2,'smooth'),frame:paint(0xeee9da,'smooth'),
      steel:paint(0x969da0,'smooth'),green:paint(0x55ba69,'smooth'),blue:paint(0x188caf,'smooth')
    })
    object.add(signs)
    return {object,obstacles}
  }
} satisfies Place
