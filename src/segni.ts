import * as THREE from 'three'
import { block, model, piece, populate, pose, reach, small, tube } from './arredo-strada.ts'
import { random, type Ground, type Point } from './geo.ts'
import type { Spot } from './instances.ts'

/** What the generator of the façades tells to whoever hangs things on them. `t` runs from 0 at `a` to 1 at `b`, heights are absolute. */
export type Front={
  id:string, a:Point, b:Point, normal:Point, length:number
  side:'fronte'|'fianco'|'retro'
  era:number, use:string
  bays:number, floors:number, storey:number
  /** Top of the last storey and highest ground along the wall. */
  top:number, foot:number
  ground:'shops'|'garage'|'homes'
  /** Slabs that stick out, with their height and depth. */
  balconies:{from:number, to:number, y:number, depth:number}[]
  /** Windows and doors, where known. */
  openings:{from:number, to:number, low:number, high:number}[]
}

const awning=[0xd8cfae,0x6c8a72,0xc9b27a,0xb87c68,0xe6e0cc,0x8a9eb3]
const white=[0xe9ebe8,0xdcdedb,0xf1f1ee,0xd3d6d3]
const pipes=[0x8d9094,0x5a4a3c,0x7a5a3d,0x3e4043]
const canvas=[0x6c8a72,0xc9b27a,0xe6e0cc,0xb87c68]

function models() {
  // An outdoor unit of an air conditioner, on its brackets: 0.8 m wide, 0.55 high, 0.3 deep.
  const unit=()=>model([block(.8,.55,.3,0xffffff,[0,.355,.15]),block(.52,.4,.012,0x8e9290,[-.06,.38,.305]),block(.12,.4,.012,0xc6c8c4,[.28,.38,.305]),
    block(.05,.05,.27,0x555759,[-.3,.05,.13]),block(.05,.05,.27,0x555759,[.3,.05,.13])])
  // Awnings are 1 m wide and are stretched to the balcony: a panel of stripes that slopes out and down, and a valance.
  const stripes=(count:number,reach:number,drop:number)=>{
    const length=Math.hypot(reach,drop), turn=Math.atan2(reach,-drop)
    return model([...Array.from({length:count},(_,k)=>piece(new THREE.PlaneGeometry(1/count,length).rotateX(turn),k%2?0xffffff:0xa6a6a0,[(k+.5)/count-.5,-drop/2,reach/2])),
      block(1,.16,.01,0xdedcd2,[0,-drop-.08,reach])])
  }
  const rolled=model([piece(new THREE.CylinderGeometry(.09,.09,1,10).rotateZ(Math.PI/2),0xffffff,[0,0,.12]),block(1,.02,.14,0xdedede,[0,-.1,.06]),block(.04,.2,.1,0x5a5a5a,[-.47,-.08,.05]),block(.04,.2,.1,0x5a5a5a,[.47,-.08,.05])])
  const pipe=model([tube(.045,.045,0,1,6,0xffffff)])
  const dish=model([piece(new THREE.CircleGeometry(.32,10),0xe4e6e3,[0,0,.1]),tube(.02,.02,-.25,0,5,0x777a7c,[0,0,.04]),block(.025,.025,.3,0x555555,[0,.06,.25])]).rotateX(-.6)
  const pot=(flowers:boolean)=>model([tube(.12,.15,0,.26,8,0x9c5a3d),piece(new THREE.IcosahedronGeometry(.21,0),0x547a42,[0,.42,0]),piece(new THREE.IcosahedronGeometry(.14,0),0x66903f,[.1,.55,.04]),
    ...(flowers?[[0,.62,.1],[-.14,.5,.14],[.16,.58,.12],[.04,.7,-.04]].map(at=>piece(new THREE.IcosahedronGeometry(.045,0),at[1]>.6?0xd8566b:0xf0eadf,at as [number,number,number])):[])])
  // A rack with some clothes: a frame 1 m wide and 1.1 m tall.
  const rack=model([block(.04,1.1,.04,0x9ea1a3,[-.5,.55,0]),block(.04,1.1,.04,0x9ea1a3,[.5,.55,0]),block(1,.025,.025,0x9ea1a3,[0,1.1,0]),block(1,.025,.025,0x9ea1a3,[0,.8,0]),
    ...[[-.36,0xe8e8e2],[-.12,0x6f93b8],[.12,0xc86c6c],[.36,0xf0e4a8]].map(([x,hex])=>block(.2,.55,.01,hex as number,[x as number,.78,0]))])
  return {unit:unit(),rolled,half:stripes(8,.55,.28),pipe,dish,pot:pot(false),flowers:pot(true),rack}
}

/** The direction of the dishes of television: south-south-east, towards the satellites. */
const dish=[Math.sin(155*Math.PI/180),-Math.cos(155*Math.PI/180)]

/**
 * The signs of life on the façades: air conditioners, awnings, downpipes, dishes, plants and clothes. The frequencies were counted on 16 photos of
 * the catalogue (about 250 balconies): air conditioners on 5% of the balconies and beside 6% of the windows of the recent blocks, rarely in the old
 * town; plants on 14%; clothes on 6%; dishes on 6%; downpipes at two out of three ends of a wall. The awnings stretched out, 8% of the
 * balconies, are already drawn with the façades.
 */
export function facadeDetails(scene:THREE.Object3D,fronts:Front[],mobile:boolean,ground:Ground=()=>0) {
  const shapes=models(), lists:Record<string,Spot[]>={}
  const put=(kind:string,front:Front,t:number,y:number,out:number,scale:[number,number,number]=[1,1,1],hex?:number)=>{
    const [nx,nz]=front.normal, x=front.a[0]+(front.b[0]-front.a[0])*t+nx*out, z=front.a[1]+(front.b[1]-front.a[1])*t+nz*out
    ;(lists[kind]??=[]).push({matrix:pose(x,y,z,nx,nz,scale),paint:hex})
  }
  const pick=<T,>(list:T[],r:number)=>list[Math.floor(r*list.length)%list.length]
  for (const front of fronts) {
    const {length,normal:[nx,nz],era,side,storey,floors,top,openings,balconies}=front
    if (length<3 || floors<1 || !(storey>2)) continue
    const rng=random(Math.imul(front.id.length*2654435761+Math.round(front.a[0]*7)^Math.round(front.a[1]*13),0x9e3779b1)>>>0)
    const modern=era>=10, old=era<=8, quiet=side==='fronte' && old
    const behind=side==='retro'?1:side==='fianco'?.7:.4
    const flats=front.use==='residential' || front.use==='other'
    const residential=flats?1:.5
    const ac=(modern?.07:old?.015:.04)*(.45+behind)*(flats?1:2.2)
    // Downpipes at the ends of the wall, where no window is.
    for (const end of [0,1]) {
      if (rng()>(quiet?.2:.5)) continue
      let t=end?1-.14/length:.14/length
      const clear=(u:number)=>openings.every(o=>u<o.from-.3/length || u>o.to+.3/length)
      for (let k=0;k<4 && !clear(t);k++) t+=(end?-1:1)*.25/length
      if (!clear(t)) continue
      const [x,z]=[front.a[0]+(front.b[0]-front.a[0])*t,front.a[1]+(front.b[1]-front.a[1])*t]
      const low=ground(x,z)+.08, high=top-.35
      if (high-low>2) put('pipe',front,t,low,.045,[1,high-low,1],pick(pipes,rng()))
    }
    // Per storey: units beside the windows, in the gaps between them and away from the balconies.
    for (let j=0;j<floors;j++) {
      const floorY=top-(j+1)*storey
      if (front.ground==='shops' && floorY<front.foot+storey*.8 && j===floors-1) continue
      const here=openings.filter(o=>(o.low+o.high)/2>floorY && (o.low+o.high)/2<floorY+storey).sort((p,q)=>p.from-q.from)
      const slabs=balconies.filter(b=>Math.abs(b.y-floorY)<.6)
      const gaps:[number,number][]=[]
      let from=0
      for (const o of here) { gaps.push([from,o.from]); from=o.to }
      gaps.push([from,1])
      for (const [g0,g1] of gaps) {
        const room=(g1-g0)*length
        if (room<1.5) continue
        const t=(g0+g1)/2, unit=.4/length
        if (g0===0 || g1===1) { if (room<1.4+.5) continue }
        if (slabs.some(b=>t+unit>b.from-.4/length && t-unit<b.to+.4/length)) continue
        if (rng()<ac*.6*(floorY>front.foot+2?1:0)) put('unit',front,t+(g1===1?-.2:g0===0?.2:0)/length,floorY+1.72,0,[1,1,1],pick(white,rng()))
      }
    }
    // Per balcony.
    for (const b of balconies) {
      const wide=(b.to-b.from)*length
      if (wide<1) continue
      const edge=b.depth-.12, y=b.y+.02
      const middle=(b.from+b.to)/2
      if (rng()<ac*.7) put('unit',front,b.from+(.45+.4*rng())/length,y+.14,.1,[1,1,1],pick(white,rng()))
      if (rng()<(old&&quiet?.3:.17)*residential) {
        const pots=1+Math.floor(rng()*Math.min(3,wide/.9))
        for (let k=0;k<pots;k++) put(rng()<.45?'flowers':'pot',front,b.from+(.3+(wide-.6)*rng())/length,y,edge,[.85+.5*rng(),.85+.4*rng(),.85+.5*rng()])
      }
      if (rng()<(side==='fronte'?.03:.09)*residential && wide>1.3) put('rack',front,middle,y,b.depth*.55,[Math.min(1.4,wide/1.5),1,1])
      if (rng()<.035 && wide>1.2) put('rolled',front,middle,y+2.42,0,[wide,1,1],pick(canvas,rng()))
      else if (rng()<.02 && wide>1.2) put('half',front,middle,y+2.4,0,[wide,1,1],pick(awning,rng()))
      // Dishes face south-south-east: only the walls that look that way carry them, on the rail of a balcony.
      if (nx*dish[0]+nz*dish[1]>.45 && rng()<(side==='fronte'?.03:.09)*residential && !old) {
        const [dx,dz]=dish, x=front.a[0]+(front.b[0]-front.a[0])*(b.to-.35/length)+nx*(b.depth+.08), z=front.a[1]+(front.b[1]-front.a[1])*(b.to-.35/length)+nz*(b.depth+.08)
        ;(lists.dish??=[]).push({matrix:pose(x,y+1.15,z,dx,dz,[.9+.5*rng(),.9+.5*rng(),1]),paint:pick(white,rng())})
      }
    }
  }
  const material=small(), near=reach(mobile)
  const kinds:Record<string,string>={unit:'Condizionatori',rolled:'Tende arrotolate',half:'Tende a metà',pipe:'Pluviali',dish:'Parabole',pot:'Vasi',flowers:'Vasi fioriti',rack:'Stendini'}
  for (const [kind,name] of Object.entries(kinds)) {
    // On a phone: only what is seen from the street, the units and the downpipes.
    if (mobile && !['unit','pipe','pot'].includes(kind)) continue
    if (lists[kind]?.length) populate(scene,name,shapes[kind as keyof typeof shapes],material,lists[kind],near)
  }
}
