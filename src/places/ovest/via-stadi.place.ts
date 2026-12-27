import type { Place } from '../../places.ts'
import { dist, type Ground, type Obstacle } from '../../geo.ts'
import { Kit, offset, paint, type P2, type P3 } from '../kit.ts'
import { measuredRoof, type Surveyed } from './tetti.ts'

const id='31cc62d6124e4f94-0'
const entrance:P2=[-2195.76,-2215.61]

function roofEdge(kit:Kit,ring:P2[],height:Ground) {
  const outer=offset(ring,.44)
  for (let i=0;i<ring.length;i++) {
    const j=(i+1)%ring.length, a=ring[i], b=ring[j], n=Math.max(1,Math.ceil(dist(a,b)/1.5))
    const p=(s:number,edge:P2[]):P2=>[edge[i][0]+s*(edge[j][0]-edge[i][0]),edge[i][1]+s*(edge[j][1]-edge[i][1])]
    const out:P3=[b[1]-a[1],0,a[0]-b[0]]
    for (let k=0;k<n;k++) {
      const s=k/n,t=(k+1)/n, lo=-1.08,hi=.1
      const mid=height(...p((s+t)/2,ring))
      const vertex=(s:number,edge:P2[],lift:number):P3=>{
        const [x,z]=p(s,edge), y=height(...p(s,ring))
        return [x,(Math.abs(y-mid)>.45?mid:y)+lift,z]
      }
      kit.face('fascia',out,vertex(s,outer,lo),vertex(t,outer,lo),vertex(t,outer,hi),vertex(s,outer,hi))
      kit.face('fascia',[0,1,0],vertex(s,ring,hi),vertex(t,ring,hi),vertex(t,outer,hi),vertex(s,outer,hi))
      kit.face('fascia',[0,-1,0],vertex(s,ring,lo),vertex(t,ring,lo),vertex(t,outer,lo),vertex(s,outer,lo))
    }
  }
}

// Approximate northern access, aligned on the 2025 orthophoto and the gap between the two wings.
function courtFence(kit:Kit,ground:Ground,obstacles:Obstacle[]) {
  const a:P2=[-2256,-2266.5], b:P2=[-2220,-2279.6], len=dist(a,b)
  const dx=(b[0]-a[0])/len, dz=(b[1]-a[1])/len
  const at=(s:number,d=0):P2=>[a[0]+s*dx+d*dz,a[1]+s*dz-d*dx]
  const strip=(s:number,t:number,w:number):P2[]=>[at(s,-w/2),at(t,-w/2),at(t,w/2),at(s,w/2)]
  const beam=(material:string,ring:P2[],low:number,high:number)=>{
    kit.walls(material,ring,(x,z)=>ground(x,z)+low,(x,z)=>ground(x,z)+high)
    kit.face(material,[0,1,0],...ring.map(([x,z]):P3=>[x,ground(x,z)+high,z]))
  }
  const fence=(from:number,to:number)=>{
    const n=Math.ceil((to-from)/2.5)
    for (let i=0;i<n;i++) {
      const s=from+(to-from)*i/n,t=from+(to-from)*(i+1)/n, wall=strip(s,t,.34)
      beam('wall',wall,-.15,.66)
      for (const y of [.82,1.69]) beam('fence',strip(s,t,.055),y,y+.045)
      obstacles.push({ring:wall,top:Math.max(...wall.map(p=>ground(...p)))+2.06})
    }
    const bars=Math.ceil((to-from)/.18)
    for (let i=0;i<=bars;i++) {
      const s=from+(to-from)*i/bars, post=i===0 || i===bars || i%14===0
      const w=post?.09:.035, h=post?2.06:1.9
      beam('fence',strip(s-w/2,s+w/2,w),.66,h)
      if (!post) {
        const [x,z]=at(s), y=ground(x,z)
        const tip=(t:number,d:number,h:number):P3=>{ const [x,z]=at(t,d); return [x,y+h,z] }
        kit.face('fence',[dz,0,-dx],tip(s-w/2,0,1.9),tip(s+w/2,0,1.9),tip(s+w/2,.12,2.06),tip(s-w/2,.12,2.06))
        kit.face('fence',[-dz,0,dx],tip(s-w/2,0,1.9),tip(s+w/2,0,1.9),tip(s+w/2,.12,2.06),tip(s-w/2,.12,2.06))
      }
    }
  }
  fence(0,11.4)
  fence(16.2,len)
}

export default {
  name:'Cittadella del Volontariato, via degli Stadi 140',
  replace:[id],
  build(ground,buildings) {
    const site=buildings.find(b=>b.id===id)!, {ring,h,holes}=site
    const kit=new Kit()
    const base=ring.reduce((s,p)=>s+ground(...p),0)/ring.length
    // The roof has two levels in the LiDAR: the walls follow it, each side is dressed up to its own top.
    const survey=measuredRoof(site as Surveyed,base)
    const roof=survey ? survey.eave : base+h
    if (survey) {
      kit.walls('red',survey.dense(),(x,z)=>ground(x,z)-.7,(x,z)=>survey.at(x,z))
      survey.faces(kit,'roof','roof')
      roofEdge(kit,ring,survey.at)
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
      const y=ground(...at(len/2))
      const count=Math.round(len/3.5), w=len/count
      for (let j=0;j<count;j++) {
        const s=(j+.5)*w
        const sill=door ? y+4.43 : top-4.1, head=top-(door?1.28:1.53)
        if (head>sill+.3) {
          panel('frame',s,w*.81,sill,head)
          panel('glass',s,w*.77,sill+.1,head-.12,.11)
          panel('frame',s,.08,sill+.1,head-.12,.14)
          const bottom=door ? sill+(j===3?.65:.12) : Math.max(sill+.04,top-1.8-((i+j)%4)*.7)
          if (bottom<head-.05) {
            panel('shutter',s,w*.77,bottom,head-.05,.17)
            for (let y=bottom+.11;y<head-.12;y+=.16) panel('frame',s,w*.77,y,y+.018,.19)
          }
        }
        if (!door) {
          panel('glass',s,w*.72,base+2.35,top-5.4)
          panel('frame',s,.1,base+2.35,top-5.4,.15)
        }
      }
      if (!door) continue
      const awning=[at(.45),at(len-.45),at(len-.45,2.1),at(.45,2.1)]
      kit.prism('fascia',awning,y+2.67,y+2.88)
      kit.cap('frame',awning,y+2.67,[],true)
      obstacles.push({ring:awning,top:y+2.88,overhead:true})
      panel('signboard',len*.68,len*.4,y+2.98,y+4.25,.14)
      panel('signboard',len*.19,len*.24,y+2.98,y+4.25,.14)
      for (let j=0;j<3;j++) {
        const s=len*(j+.5)/3, span=len/3-1.02
        panel('frame',s,span,y,y+2.57)
        panel('glass',s,span-.24,y,y+2.43,.15)
        for (let d=-1;d<=1;d+=.125) panel('steel',s+d*(span-.24)*.5,.04,y,y+2.42,.22)
        panel('frame',s,span,y+1.98,y+2.07,.24)
      }
      for (let j=0;j<4;j++) {
        const s=.62+(len-1.24)*j/3, pier=[at(s-.2),at(s+.2),at(s+.2,2.08),at(s-.2,2.08)]
        kit.prism('red',pier,y-.64,y+2.72)
        obstacles.push({ring:pier,top:y+2.72})
      }
    }
    courtFence(kit,ground,obstacles)
    const object=kit.build({
      red:paint(0xab4935),roof:paint(0x85817c),fascia:paint(0x757984),
      glass:paint(0x344953,'smooth'),shutter:paint(0xd0c3a2,'smooth'),frame:paint(0xeee9da,'smooth'),
      steel:paint(0x969da0,'smooth'),fence:paint(0x59645f,'smooth'),
      signboard:paint(0xd6d5cc,'smooth'),wall:paint(0xb7b5ad,'stone')
    })
    return {object,obstacles}
  }
} satisfies Place
