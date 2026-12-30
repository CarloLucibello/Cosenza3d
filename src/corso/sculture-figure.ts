import * as THREE from 'three'
import type { Parts, V3, Work } from './sculture-forme.ts'

// The three works that stand in the middle of the way, read on the photographs of 8 March 2026. +Z is the front, +X the right of who looks at it.
type Knot=[x:number,y:number,z:number,r:number]

/** Rounded body along a line of joints with their radius. `flat` squeezes it across its own side. */
function limb(p:Parts,knots:Knot[],sides=8,steps=3,flat=1) {
  if (p.coarse) { sides=Math.max(5,Math.round(sides*.6)); steps=2 }
  const curve=new THREE.CatmullRomCurve3(knots.map(([x,y,z])=>new THREE.Vector3(x,y,z)),false,'centripetal'), n=(knots.length-1)*steps, frames=curve.computeFrenetFrames(n,false), pos:number[]=[], index:number[]=[]
  const ring=(c:THREE.Vector3,i:number,r:number)=>{ for (let k=0;k<sides;k++) { const a=k/sides*Math.PI*2, v=c.clone().addScaledVector(frames.normals[i],Math.cos(a)*r).addScaledVector(frames.binormals[i],Math.sin(a)*r*flat); pos.push(v.x,v.y,v.z) } }
  // The parameter of each joint is k/(n joints), as getPoint gives it, so the radii follow the joints.
  const at=(i:number)=>{ const t=i/n*(knots.length-1), k=Math.min(knots.length-2,Math.floor(t)), f=t-k, s=f*f*(3-2*f); return { c:curve.getPoint(i/n), r:knots[k][3]+(knots[k+1][3]-knots[k][3])*s } }
  const a=at(0), b=at(n)
  ring(a.c.clone().addScaledVector(frames.tangents[0],-a.r*.7),0,a.r*.45)
  for (let i=0;i<=n;i++) { const { c, r }=at(i); ring(c,i,r) }
  ring(b.c.clone().addScaledVector(frames.tangents[n],b.r*.7),n,b.r*.45)
  const rows=n+3
  for (let i=0;i+1<rows;i++) for (let k=0;k<sides;k++) { const p=i*sides+k, q=i*sides+(k+1)%sides; index.push(p,q,p+sides,q,q+sides,p+sides) }
  for (let k=1;k<sides-1;k++) index.push(0,k+1,k,(rows-1)*sides,(rows-1)*sides+k,(rows-1)*sides+k+1)
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(index); g.computeVertexNormals(); return g
}
const tone=(c:string,f:number)=>'#'+new THREE.Color(c).multiplyScalar(f).getHexString()

/** Emilio Greco: a crouching nude in green bronze, knees drawn up, head bowed on the hands. */
export function accoccolata(p:Parts,w:Work,y:number) {
  const c=w.color, up=(k:Knot[]):Knot[]=>k.map(([x,h,z,r])=>[x,h+y,z,r])
  p.add(limb(p,up([[0,.13,-.27,.17],[0,.25,-.36,.2],[0,.45,-.43,.18],[0,.64,-.37,.165],[0,.76,-.27,.1],[0,.84,-.2,.075]]),10,3,1.25),c)
  p.add(limb(p,up([[.01,.84,-.2,.075],[.02,.92,-.12,.115],[.02,.88,-.03,.1],[.02,.8,.02,.05]]),9),tone(c,1.06))
  for (const s of [-1,1]) {
    p.add(limb(p,up([[s*.1,.14,-.25,.155],[s*.12,.36,-.04,.125],[s*.11,.62,.16+s*.03,.085]]),8),c)
    p.add(limb(p,up([[s*.11,.63,.17+s*.03,.085],[s*.1,.36,.24+s*.03,.07],[s*.09,.08,.27+s*.04,.043],[s*.09,.045,.36+s*.04,.045],[s*.09,.03,.5+s*.04,.03]]),8),tone(c,.96))
  }
  // One arm folds back to the chin, the other lies across the knees.
  p.add(limb(p,up([[-.2,.7,-.33,.075],[-.24,.5,-.18,.06],[-.13,.62,-.04,.05],[-.03,.74,.02,.045]]),7),c)
  p.add(limb(p,up([[.2,.7,-.33,.075],[.24,.6,-.12,.06],[.13,.71,.1,.045],[-.12,.7,.2,.04]]),7),c)
}

/** Giorgio de Chirico: Andromache in a long robe, seen from the back, holds Hector, who stands astride with helmet and spear. */
export function ettore(p:Parts,w:Work,y0:number) {
  const c=w.color, d=tone(c,.78), y=y0+.1, up=(k:Knot[]):Knot[]=>k.map(([x,h,z,r])=>[x,h+y,z,r])
  p.box(1.5,.1,1.15,'#25272a',[0,y0+.05,0])
  p.add(limb(p,up([[.17,.03,.2,.34],[.12,.3,.2,.28],[.07,.7,.19,.245],[.02,1.15,.18,.245],[0,1.45,.16,.2],[0,1.72,.14,.235],[-.01,1.86,.12,.2],[-.02,1.95,.1,.09]]),12,3,.82),c)
  p.add(limb(p,up([[-.03,1.94,.06,.07],[-.05,2.05,.02,.13],[-.05,2.12,0,.09]]),9),tone(c,1.08))
  // Folds of the robe, winding down from the left hip.
  for (const [a,h,b,k] of [[-.2,1.2,.27,.75],[-.21,.98,.3,.5],[-.2,.72,.33,.25],[-.17,.45,.36,.1]]) p.add(limb(p,up([[a,h,.24,.02],[(a+b)/2,(h+k)/2,.41,.026],[b,k,.36,.02]]),5),tone(c,1.12))
  p.add(limb(p,up([[.22,1.84,.1,.075],[.34,1.68,-.02,.062],[.26,1.86,-.18,.05],[.12,1.98,-.2,.045]]),7),c)
  p.add(limb(p,up([[-.22,1.82,.1,.075],[-.33,1.68,-.04,.062],[-.26,1.9,-.18,.05]]),7),c)
  // Hector behind her.
  p.add(limb(p,up([[0,1.15,-.24,.2],[0,1.4,-.26,.19],[0,1.72,-.28,.25],[0,1.98,-.27,.19],[0,2.12,-.24,.08]]),10,3,.75),d)
  p.add(limb(p,up([[0,2.14,-.2,.1],[0,2.27,-.19,.145],[0,2.4,-.21,.12],[0,2.46,-.22,.04]]),10),c).box(.13,.2,.06,'#1b1c1e',[0,2.24+y,-.06])
  p.add(limb(p,up([[-.05,2.42,-.14,.035],[.0,2.52,-.2,.05],[.05,2.5,-.32,.05],[.07,2.36,-.42,.04]]),6,3,.6),d)
  p.add(limb(p,up([[-.24,2,-.25,.1],[-.42,1.86,-.16,.075],[-.55,1.82,-.05,.06],[-.66,2,.06,.05],[-.71,2.12,.12,.055]]),7),c)
  p.add(limb(p,up([[-.3,1.95,-.2,.1],[-.36,1.6,-.16,.11],[-.38,1.3,-.14,.1],[-.33,1.12,-.12,.05]]),7),d)
  for (const [hip,knee,ankle,toe] of [[-.2,-.28,-.44,-.62],[.22,.4,.58,.76]]) {
    p.add(limb(p,up([[hip,1.18,-.24,.13],[(hip+knee)/2,.88,-.2,.115],[knee,.58,-.16,.08],[(knee+ankle)/2,.36,-.17,.078],[ankle,.09,-.2,.045]]),8),c).add(limb(p,up([[ankle,.05,-.24,.045],[(ankle+toe)/2,.045,-.14,.05],[toe,.03,-.04,.032]]),6,2),c)
  }
  p.add(limb(p,up([[-.4,0,.3,.017],[-.6,1.4,.2,.017],[-.77,2.66,.1,.015]]),5,1),'#2b2d30').add(limb(p,up([[-.77,2.6,.1,.012],[-.775,2.66,.1,.06],[-.79,2.84,.09,.006]]),5,1,.3),'#2b2d30')
}

/** Salvador Dalí: Saint George on a rearing horse over the coils of the dragon. The horse faces -X. */
export function sanGiorgio(p:Parts,w:Work,y0:number) {
  const horse=w.color, dragon='#50665a', knight='#544a3c', y=y0+.31, up=(k:Knot[]):Knot[]=>k.map(([x,h,z,r])=>[-x,h+y,z,r])
  p.box(1.5,.24,.82,'#84683f',[0,y0+.12,0]).box(1.54,.07,.86,'#5d7466',[0,y0+.275,0])
  // Barrel, neck and head.
  p.add(limb(p,up([[-.5,.56,.02,.15],[-.36,.6,.02,.185],[-.14,.65,.02,.17],[.08,.74,.02,.18],[.18,.84,.02,.15]]),10),horse)
  p.add(limb(p,up([[.12,.8,.02,.16],[.17,.98,.02,.115],[.18,1.14,.02,.085],[.2,1.24,.02,.07]]),9,3,.75),horse)
  p.add(limb(p,up([[.17,1.25,.02,.075],[.27,1.2,-.01,.07],[.38,1.09,-.04,.045],[.42,1.04,-.05,.04]]),8,3,.8),tone(horse,1.12))
  for (const z of [-.05,.07]) p.add(limb(p,up([[.15,1.29,z,.025],[.14,1.4,z*1.3,.008]]),5,1),horse)
  for (let i=0;i<6;i++) p.add(limb(p,up([[.12-.01*i,1.27-i*.085,.02,.03],[.02-.012*i,1.18-i*.085,-.05,.034],[-.03,1.08-i*.08,-.08,.014]]),5,2),tone(horse,.8))
  p.add(limb(p,up([[-.6,.6,.02,.04],[-.74,.52,.02,.06],[-.75,.32,.02,.05],[-.7,.18,.02,.015]]),6),tone(horse,.8))
  for (const [z,o] of [[-.13,0],[.17,.09]]) {
    p.add(limb(p,up([[-.44,.55,z*.8,.12],[-.42+o,.37,z,.075],[-.53+o,.24,z,.045],[-.46+o,.06,z,.034],[-.43+o,.02,z,.05]]),7),horse)
    p.add(limb(p,up([[.16,.72,z*.8,.09],[.36+o,.68,z,.062],[.48+o,.62,z,.05],[.53+o,.42,z,.032],[.56+o,.33,z,.048]]),7),tone(horse,1.08))
  }
  // The knight leans back; both hands on the lance.
  p.add(limb(p,up([[-.16,.78,.0,.12],[-.2,.92,.0,.115],[-.23,1.06,.0,.135],[-.22,1.12,.0,.06]]),9,3,.8),knight).add(limb(p,up([[-.22,1.14,.0,.055],[-.2,1.22,.0,.085],[-.19,1.29,.0,.05]]),8),tone(knight,1.25)).box(.03,.08,.06,'#17181a',[.12,1.21+y,.0])
  p.add(limb(p,up([[-.16,.76,-.08,.085],[.02,.77,-.2,.075],[.06,.72,-.23,.06],[-.04,.56,-.24,.05],[-.06,.42,-.24,.035],[.02,.38,-.25,.03]]),7),knight)
  p.add(limb(p,up([[-.16,.76,.08,.085],[.02,.77,.22,.075],[-.02,.5,.25,.05],[.02,.38,.26,.03]]),7),knight)
  p.add(limb(p,up([[-.24,1.08,-.13,.055],[-.38,.96,-.26,.045],[-.28,.86,-.34,.035]]),6),knight).add(limb(p,up([[-.22,1.08,.12,.055],[-.12,.9,-.08,.045],[-.2,.78,-.33,.035]]),6),knight)
  p.add(limb(p,up([[-.44,1.2,-.34,.014],[-.2,.78,-.35,.014],[.24,-.02,-.36,.012]]),5,1),'#6d5836')
  // Dragon: tail and coils on the base, a loop under the belly, the neck rising like a flame in front of the horse.
  p.add(limb(p,up([[-.8,.05,-.2,.025],[-.6,.07,-.32,.055],[-.42,.09,-.18,.07],[-.3,.16,.08,.085],[-.12,.36,.16,.09],[.08,.4,.12,.095],[.24,.24,.12,.11],[.44,.13,.02,.12],[.4,.12,-.24,.125],[.16,.13,-.34,.13],[-.02,.17,-.3,.11],[-.06,.22,-.22,.06]]),8),dragon)
  p.add(limb(p,up([[.4,.12,.14,.1],[.5,.34,.18,.1],[.46,.6,.18,.115],[.42,.82,.18,.105],[.44,1.0,.18,.06],[.43,1.13,.18,.02]]),8),dragon)
  for (let i=0;i<9;i++) { const a=i*2.4, h=.5+i*.065; p.add(limb(p,up([[.44+Math.cos(a)*.07,h,.18+Math.sin(a)*.07,.03],[.44+Math.cos(a)*.13,h+.07,.18+Math.sin(a)*.13,.024],[.44+Math.cos(a)*.1,h+.17,.18+Math.sin(a)*.1,.006]]),5,1),tone(dragon,i%2?.82:1.16)) }
  for (let i=0;i<7;i++) p.add(limb(p,up([[.06+i*.02,.5-i*.03,-.02,.02],[.22+i*.035,.36-i*.03,-.1,.022],[.3+i*.04,.16,-.12,.012]]),5,1,.6),tone(dragon,i%2?.7:.55))
}
