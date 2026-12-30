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

/** Patina of bronze: polished where the sky falls on it, dark below, streaked by the rain. */
function patina(g:THREE.BufferGeometry,fold?:(i:number)=>number) {
  const at=g.getAttribute('position'), n=g.getAttribute('normal')
  return g.setAttribute('shade',new THREE.Float32BufferAttribute(Array.from({length:at.count},(_,i)=>{
    const [x,y,z]=[at.getX(i),at.getY(i),at.getZ(i)], rain=Math.sin(23*x+3*Math.sin(5*y))*Math.sin(19*z+2.1*y)
    return Math.max(.22,(.92+.5*n.getY(i)+.16*rain)*(fold?1+fold(i):1))
  }),1))
}

/** Andromache's robe up to her bare back. Folds go down from her left hip to the right of the hem, which trails on the ground. */
function robe(p:Parts,y:number) {
  const knots=[[.2,0,.19,.325],[.17,.1,.2,.285],[.14,.4,.2,.26],[.08,.8,.19,.24],[.03,1.12,.18,.225],[0,1.38,.165,.185],[0,1.6,.15,.205],[-.005,1.76,.14,.235],[-.01,1.88,.12,.19],[-.02,1.96,.1,.09]]
  const curve=new THREE.CatmullRomCurve3(knots.map(([x,h,z])=>new THREE.Vector3(x,h,z))), radii=new THREE.CatmullRomCurve3(knots.map(([, ,,r])=>new THREE.Vector3(r,0,0)))
  const rows=p.coarse?20:44, sides=p.coarse?14:32, pos:number[]=[], folds:number[]=[], index:number[]=[], soft=(a:number,b:number,v:number)=>THREE.MathUtils.smoothstep(v,a,b)
  for (let i=0;i<=rows;i++) for (let k=0;k<=sides;k++) {
    const t=i/rows, c=curve.getPoint(t), r=radii.getPoint(t).x, a=k/sides*2*Math.PI, h=c.y
    const cloth=1-soft(1.3,1.42,h), wave=Math.sin(6*a+19*h+1.5*Math.sin(2*a+5*h)+.9*Math.sin(3*a-4*h)), fine=Math.sin(11*a+29*h+1.3)
    // Sharp ridges between broad hollows.
    const long=cloth*(1-.55*soft(.7,1.25,h))*(1.7*Math.pow(.5+.5*wave,3)-.55+.3*fine), sash=soft(1.12,1.2,h)*(1-soft(1.4,1.5,h))*Math.sin(52*h+3*Math.sin(a+.6))
    const spine=soft(1.5,1.62,h)*Math.exp(-((a-Math.PI)**2)/.03), f=.07*long+.03*sash-.045*spine
    pos.push(c.x-Math.sin(a)*r*(1+f),h+y,c.z-Math.cos(a)*r*.82*(1+f)); folds.push(.85*long+.35*sash-.35*spine)
    if (i<rows && k<sides) { const q=i*(sides+1)+k; index.push(q,q+sides+1,q+1,q+1,q+sides+1,q+sides+2) }
  }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(index); g.computeVertexNormals()
  // The seam runs in front of Hector, where nobody sees it.
  return patina(g,i=>folds[i])
}

/** Giorgio de Chirico: Andromache in a long robe, seen from the back, holds Hector, who stands astride with helmet and spear. His face is a smooth egg. */
export function ettore(p:Parts,w:Work,y0:number) {
  const c=w.color, d=tone(c,.72), y=y0+.1, up=(k:Knot[]):Knot[]=>k.map(([x,h,z,r])=>[x,h+y,z,r])
  const body=(k:Knot[],sides:number,steps=3,flat=1)=>patina(limb(p,up(k),sides,steps,flat))
  p.box(1.5,.1,1.15,'#2d2b29',[0,y0+.05,0])
  p.add(robe(p,y),c)
  // Her bowed head, with the hair in thick locks.
  p.add(body([[-.03,1.9,.07,.075],[-.05,2,.03,.128],[-.05,2.07,.01,.085]],9),c)
  for (let i=-2;i<=2;i++) p.add(body([[-.05+i*.018,2.1,-.03,.03],[-.05+i*.052,2.04,.12-Math.abs(i)*.018,.036],[-.04+i*.03,1.93,.15-Math.abs(i)*.01,.026]],6,2),tone(c,i%2?1.06:.9))
  p.add(body([[.2,1.85,.1,.085],[.34,1.68,-.02,.066],[.26,1.86,-.18,.052],[.12,1.98,-.2,.045]],8),c)
  p.add(body([[-.2,1.83,.1,.085],[-.33,1.66,-.04,.066],[-.26,1.9,-.18,.052]],8),c)
  // Hector behind her, in a cuirass with a fringed skirt.
  p.add(body([[0,1.15,-.24,.2],[0,1.4,-.26,.19],[0,1.72,-.28,.25],[0,1.98,-.27,.19],[0,2.12,-.24,.08]],10,3,.75),d)
  for (let i=0;i<9;i++) { const a=(-124+i*31)*Math.PI/180, x=Math.sin(a), z=-Math.cos(a); p.add(body([[x*.2,1.42,-.25+z*.15,.06],[x*.27,1.2,-.24+z*.21,.08],[x*.31,.97,-.23+z*.25,.045]],6,2),i%2?d:tone(c,.88)) }
  const egg=new THREE.SphereGeometry(1,p.coarse?10:18,p.coarse?8:14), v=egg.getAttribute('position')
  for (let i=0;i<v.count;i++) { const t=v.getY(i), k=t<0?1-.3*t*t:1; v.setXYZ(i,v.getX(i)*.118*k,t*.19,v.getZ(i)*.13*k) }
  egg.computeVertexNormals()
  p.add(patina(egg),tone(c,.8),[0,2.32+y,-.17],[.12,0,0])
  // Helmet: a cap whose rim crosses the forehead, the tail of the crest hanging behind.
  const cap=new THREE.SphereGeometry(1,p.coarse?10:18,p.coarse?6:9,0,Math.PI*2,0,Math.PI*.54).scale(.134,.175,.155)
  p.add(patina(cap),d,[0,2.35+y,-.19],[-.3,0,0]).add(new THREE.TorusGeometry(.131,.009,5,p.coarse?10:20).rotateX(Math.PI/2).scale(1,1,1.14),tone(c,1.2),[0,2.345+y,-.188],[-.3,0,0])
  p.add(body([[0,2.47,-.06,.02],[-.04,2.57,-.13,.045],[.0,2.61,-.23,.062],[.05,2.53,-.36,.06],[.05,2.33,-.43,.03]],8,3,.7),tone(c,.9))
  p.add(body([[-.24,2,-.25,.1],[-.42,1.86,-.16,.078],[-.55,1.82,-.05,.06],[-.66,2,.06,.05],[-.71,2.12,.12,.055]],8),c)
  p.add(body([[-.24,2.02,-.24,.09],[-.29,1.9,-.2,.105],[-.31,1.6,-.18,.1],[-.33,1.36,-.16,.1],[-.31,1.1,-.14,.075]],7),d)
  for (const [hip,knee,ankle,toe] of [[-.2,-.28,-.44,-.62],[.22,.4,.58,.76]]) {
    p.add(body([[hip*.6,1.3,-.25,.11],[hip*.95,1.1,-.24,.135],[(hip+knee)/2,.88,-.2,.115],[knee,.58,-.16,.08],[(knee+ankle)/2,.36,-.17,.078],[ankle,.09,-.2,.045]],9),c).add(body([[ankle,.05,-.24,.045],[(ankle+toe)/2,.045,-.14,.05],[toe,.03,-.04,.032]],6,2),c)
  }
  const head=new THREE.Shape([[0,.2],[.03,.1],[.095,.015],[.085,0],[.02,.03],[.017,-.04],[-.017,-.04],[-.02,.03],[-.085,0],[-.095,.015],[-.03,.1]].map(([a,b])=>new THREE.Vector2(a,b)))
  p.add(limb(p,up([[-.4,0,.3,.017],[-.6,1.4,.2,.017],[-.77,2.66,.1,.015]]),5,1),'#35302b').slab(head,.03,'#443c34',[-.773,2.64+y,.1],[0,0,.1])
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
