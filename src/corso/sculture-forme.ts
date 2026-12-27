import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type V3=[number,number,number]
export type Work={
  id:string, x:number, z:number, heading:number, height:number, width:number, depth:number, color:string,
  plinth:{ kind:string, size:V3, color:string }
}

/** Collects geometry in the local frame of one work (+Y up, +Z towards the front), colours it and moves it into the world. */
export class Parts {
  private list:THREE.BufferGeometry[]=[]
  private world:THREE.Matrix4
  constructor(world=new THREE.Matrix4()) { this.world=world }
  /** Moves the following parts to another work. */
  at(world:THREE.Matrix4) { this.world=world; return this }
  add(geometry:THREE.BufferGeometry,color:string,at:V3=[0,0,0],rotate:V3=[0,0,0],scale:V3=[1,1,1]) {
    const g=geometry.index?geometry.toNonIndexed():geometry.clone()
    const m=new THREE.Matrix4().compose(new THREE.Vector3(...at),new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotate,'YXZ')),new THREE.Vector3(...scale))
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(this.world,m))
    for (const k of Object.keys(g.attributes)) if (k!=='position' && k!=='normal') g.deleteAttribute(k)
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    const c=new THREE.Color(color), n=g.getAttribute('position').count, rgb=new Float32Array(n*3)
    for (let i=0;i<n;i++) rgb.set([c.r,c.g,c.b],i*3)
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3))
    this.list.push(g)
    return this
  }
  box(w:number,h:number,d:number,color:string,at:V3,rotate?:V3) { return this.add(new THREE.BoxGeometry(w,h,d),color,at,rotate) }
  /** Cylinder or cone, base centre at `at`. */
  cyl(rb:number,rt:number,h:number,color:string,at:V3,seg=8,rotate?:V3,scale?:V3) { return this.add(new THREE.CylinderGeometry(rt,rb,h,seg).translate(0,h/2,0),color,at,rotate,scale) }
  ball(r:number,color:string,at:V3,scale?:V3,rotate?:V3) { return this.add(new THREE.SphereGeometry(r,8,6),color,at,rotate,scale) }
  /** Flat shape extruded along Z (the shape lies in X, Y). */
  slab(shape:THREE.Shape,depth:number,color:string,at:V3,rotate?:V3) { return this.add(new THREE.ExtrudeGeometry(shape,{ depth, bevelEnabled:false, curveSegments:6 }).translate(0,0,-depth/2),color,at,rotate) }
  loft(sections:{ x:number, y:number, z:number, a:number, b:number, turn:number }[],color:string) {
    const ring=(s:typeof sections[0]):V3[]=>[[-s.a,s.y,-s.b],[s.a,s.y,-s.b],[s.a,s.y,s.b],[-s.a,s.y,s.b]].map(([x,y,z])=>{
      const c=Math.cos(s.turn), n=Math.sin(s.turn); return [s.x+x*c+z*n,y,s.z-x*n+z*c] as V3
    })
    const pos:number[]=[]
    const tri=(a:V3,b:V3,c:V3)=>pos.push(...a,...b,...c)
    for (let i=0;i+1<sections.length;i++) {
      const lo=ring(sections[i]), hi=ring(sections[i+1])
      for (let k=0;k<4;k++) { const l=(k+1)%4; tri(lo[k],hi[l],lo[l]); tri(lo[k],hi[k],hi[l]) }
    }
    const r=ring(sections[sections.length-1])
    tri(r[0],r[2],r[1]); tri(r[0],r[3],r[2])
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.computeVertexNormals()
    return this.add(g,color)
  }
  mesh(name:string) {
    const mesh=new THREE.Mesh(mergeGeometries(this.list),new THREE.MeshLambertMaterial({ vertexColors:true }))
    mesh.name=name; mesh.castShadow=mesh.receiveShadow=true
    return mesh
  }
}

const dark=(c:string,f:number)=>'#'+new THREE.Color(c).multiplyScalar(f).getHexString()
const poly=(p:[number,number][],sx=1,sy=1,dx=0,dy=0)=>new THREE.Shape(p.map(([x,y])=>new THREE.Vector2(x*sx+dx,y*sy+dy)))
const hole=(shape:THREE.Shape,p:[number,number][],sx=1,sy=1,dx=0,dy=0)=>{ shape.holes.push(new THREE.Path(p.map(([x,y])=>new THREE.Vector2(x*sx+dx,y*sy+dy)))) }
const rectShape=(w:number,h:number)=>poly([[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]])
function heart(shape:THREE.Shape,cx:number,cy:number,s:number) {
  const h=new THREE.Path()
  h.moveTo(cx,cy-s); h.bezierCurveTo(cx-1.25*s,cy-.1*s,cx-.7*s,cy+.95*s,cx,cy+.45*s); h.bezierCurveTo(cx+.7*s,cy+.95*s,cx+1.25*s,cy-.1*s,cx,cy-s)
  shape.holes.push(h)
}

/** Silhouette of a standing man, x in -0.5..0.5 and y in 0..1 (the two Bronzi di Riace cut out of red slabs). */
const WARRIOR:[number,number][]=[[0,1],[.07,.985],[.1,.94],[.08,.9],[.1,.87],[.2,.85],[.3,.8],[.33,.7],[.3,.6],[.2,.56],[.22,.45],[.18,.3],[.2,.12],[.14,.02],[.06,.02],[.05,.2],[.03,.4],[-.03,.4],[-.06,.2],[-.08,.02],[-.15,.02],[-.2,.12],[-.19,.3],[-.22,.45],[-.2,.56],[-.34,.58],[-.4,.65],[-.3,.7],[-.28,.8],[-.2,.85],[-.1,.87],[-.08,.9],[-.1,.94],[-.07,.985]].map(([x,y])=>[x,y] as [number,number])
const WOLF:[number,number][]=[[-.46,.6],[-.32,.7],[-.2,.62],[-.12,.78],[-.08,1],[.02,.86],[.14,.88],[.18,.72],[.28,.64],[.4,.5],[.46,.38],[.44,.2],[.4,.05],[.3,0],[.26,.2],[.16,.12],[.1,0],[0,.02],[-.04,.2],[-.14,.14],[-.2,0],[-.3,.02],[-.28,.28],[-.38,.4],[-.44,.5]]

type Form=(p:Parts,w:Work,y:number)=>void
const forms:Record<string,Form>={
  furia:(p,w,y)=>{
    const c=w.color
    p.box(.22,.6,.2,c,[0,y+.3,0]).box(.4,.05,.3,dark(c,.7),[0,y+.02,0])
    for (let i=0;i<7;i++) { const a=(-55+i*21)*Math.PI/180; p.box(.1,.62,.12,c,[Math.sin(a)*.2,y+.85+Math.cos(a)*.2,0],[0,0,-a]) }
    p.cyl(.16,.16,.08,c,[-.2,y+.78,.15],8,[Math.PI/2,0,0]).cyl(.13,.13,.08,c,[.3,y+1.0,.15],8,[Math.PI/2,0,0])
  },
  sibilla:(p,w,y)=>{
    const c=w.color
    p.box(.7,.05,.5,dark(c,.75),[0,y+.025,0])
    p.ball(.28,c,[0,y+.38,0],[1,1.15,.9]).box(.5,.22,.3,c,[0,y+.2,.15]).ball(.12,c,[.02,y+.88,.06],[1,1.15,1]).box(.12,.4,.12,c,[-.2,y+.55,.2],[0,0,.5]).box(.1,.5,.1,c,[.22,y+.45,.2],[.3,0,-.3])
  },
  cariatide:(p,w,y)=>{
    p.box(.55,1.83,.3,w.color,[0,y+.915,0]).box(.28,1.2,.05,'#f6f3ea',[0,y+1.0,.16]).ball(.12,'#f6f3ea',[0,y+1.5,.18],[1,1.2,.6])
  },
  martini:(p,w,y)=>{
    const c=w.color
    p.add(new THREE.CylinderGeometry(.6,.65,.08,12),dark(c,.95),[0,y+.04,0],[0,0,0],[1,1,.8]).ball(.3,c,[.05,y+.3,0],[1.5,.8,1]).ball(.14,c,[-.42,y+.55,.05],[1,1.1,1]).box(.5,.14,.18,c,[.45,y+.18,.18],[0,.3,0]).ball(.3,c,[.55,y+.3,-.1],[.9,.9,.9]).box(.45,.12,.14,c,[-.2,y+.45,.1],[0,0,.4])
  },
  spirale:(p,w,y)=>{
    // Two twisting shafts and the thin fin above the high shoulder (Le Pera, pp. 67–68).
    const section=(t:number,x:number,z:number,a:number,b:number,turn:number)=>({y:y+t*w.height,x,z,a,b,turn})
    p.loft([
      section(0,.27,-.03,.64,.53,-.14),
      section(.27,.18,.01,.58,.47,-.32),
      section(.54,.06,.06,.48,.4,-.54)
    ],w.color)
    p.loft([
      section(0,-.62,.02,.34,.57,.04),
      section(.52,-.65,.04,.28,.44,.17),
      section(.9,-.85,.02,.13,.24,.31)
    ],w.color)
    p.loft([section(.9,-.84,.02,.065,.18,.31),section(1,-.9,.05,.02,.045,.45)],w.color)
  },
  gonzales:(p,w,y)=>{
    const c=w.color
    p.box(1.7,.06,1.1,dark(c,.8),[0,y+.03,0]).ball(.42,c,[.15,y+.55,0],[1.7,.9,1]).ball(.22,c,[-.62,y+.7,.03],[1,1.1,1]).ball(.2,c,[-.62,y+.64,.2],[1,1.1,1]).ball(.18,c,[-.66,y+.62,-.14])
    for (const [a,b] of [[-.4,.28],[-.4,-.28],[.7,.28],[.7,-.28]]) p.cyl(.08,.06,.4,c,[a,y+.06,b])
  },
  modigliani:(p,w,y)=>{
    const c=w.color, light=dark(c,1.25), d=dark(c,.55)
    // Long oval face tapering to the chin, on a column neck, in front of a flat slab.
    const head=new THREE.SphereGeometry(1,20,16), v=head.getAttribute('position')
    for (let i=0;i<v.count;i++) {
      const [u,t,f]=[v.getX(i),v.getY(i),v.getZ(i)], taper=t<0?1-.42*t*t:1-.12*t*t
      v.setXYZ(i,u*.37*taper,t*.8,(f>0?f*.34:f*.3)*(t<0?1-.3*t*t:1))
    }
    head.computeVertexNormals()
    p.add(head,c,[0,y+1.16,.08]).cyl(.21,.19,.75,c,[0,y,0],14,[0,0,0],[1,1,1.1]).box(.56,1.3,.2,dark(c,.85),[0,y+1.615,-.2])
    p.box(.055,.62,.13,light,[0,y+1.2,.42],[-.09,0,0]).ball(.05,light,[0,y+.92,.43],[1.1,.8,1])
    for (const side of [-1,1]) {
      p.ball(.1,light,[side*.155,y+1.31,.345],[1,.42,.5],[0,side*.35,side*.12]).box(.17,.014,.03,d,[side*.155,y+1.3,.395],[0,side*.4,side*.12])
      p.box(.2,.026,.05,light,[side*.13,y+1.47,.355],[0,side*.4,side*-.2])
    }
    p.ball(.075,light,[0,y+.735,.335],[1.15,.34,.5]).box(.11,.012,.03,d,[0,y+.735,.375])
    for (let i=-4;i<=4;i++) p.ball(.07,dark(c,.8),[Math.sin(i*.36)*.35,y+1.66+.09*Math.cos(i*.36)-.012*i*i,.08+Math.cos(i*.36)*.24],[1,.8,.7])
  },
  cardinale:(p,w,y)=>{
    const c=w.color
    // bell-shaped cape: concave profile narrowing into the shoulders, flattened front to back
    const profile=[[.62,0],[.58,.25],[.5,.6],[.4,1.0],[.31,1.35],[.24,1.6],[.2,1.72]].map(([r,h])=>new THREE.Vector2(r,h))
    p.add(new THREE.LatheGeometry(profile,14),c,[0,y+.04,0],[0,0,0],[1,1,.72])
    p.ball(.19,dark(c,1.05),[0,y+1.86,.02],[.9,1.15,.95]).cyl(.19,.02,.5,c,[0,y+1.95,0],8,[0,0,0],[1,1,.8]).box(.2,.34,.05,dark(c,.9),[0,y+2.02,-.17],[.3,0,0])
    p.box(.06,1.15,.05,dark(c,.85),[.05,y+.8,.27]).box(.16,.1,.14,dark(c,1.1),[.2,y+1.2,.2],[0,0,.4]).box(.5,.04,.65,'#2d2a27',[0,y+.02,0])
  },
  colonna:(p,w,y)=>{
    const s=rectShape(1.075,2.51)
    hole(s,[[-.17,.26],[.17,.26],[.17,2.12],[.28,2.17],[.28,2.3],[-.28,2.3],[-.28,2.17],[-.17,2.12]].map(([x,z])=>[x,z] as [number,number]))
    hole(s,[[-.3,.08],[.3,.08],[.3,.2],[-.3,.2]])
    p.slab(s,.05,w.color,[0,y,0])
  },
  dali:(p,w,y)=>{
    const c=w.color, black='#3f4a3c', q=y+.26
    // the horse faces -X: the front of the work looks along +Z at its flank
    p.box(1.6,.26,1,'#3b2e22',[0,y+.13,0]).box(1.64,.03,1.04,'#4d3d2e',[0,y+.275,0])
    for (let i=0;i<11;i++) { const a=i/11*5.6+.3; p.ball(.17-.006*i,black,[Math.cos(a)*(.52-.025*i),q+.12+.025*i,Math.sin(a)*(.34-.02*i)],[1.15,.9,1.15]) }
    p.ball(.15,black,[-.62,q+.14,.22],[1.7,.8,1]).ball(.06,black,[-.8,q+.13,.28])
    p.ball(1,c,[.18,q+.78,0],[.4,.26,.2],[0,0,-.75]).ball(1,c,[-.12,q+1.0,0],[.27,.23,.2],[0,0,-.9])
    p.cyl(.14,.09,.5,c,[-.28,q+1.05,0],8,[0,0,.5]).ball(1,c,[-.5,q+1.58,0],[.22,.09,.08],[0,0,.55])
    for (const dz of [-.04,.04]) p.cyl(.02,0,.1,c,[-.4+dz*0,q+1.66,dz*2.5],5)
    for (const dz of [-.1,.1]) {
      p.cyl(.06,.045,.36,c,[-.3,q+1.0,dz],6,[0,0,1.25]).cyl(.045,.04,.3,c,[-.62,q+1.1,dz],6,[0,0,2.5]).ball(.05,black,[-.81,q+.9,dz],[1,.8,1])
      p.cyl(.07,.05,.5,c,[.38+dz*.5,q+.2,dz*1.5],6,[0,0,-.15])
    }
    p.box(.08,.8,.05,dark(c,.8),[.14,q+1.28,-.14],[0,0,-.12]).box(.06,.5,.04,dark(c,.8),[.24,q+1.2,-.14],[0,0,-.3]).box(.06,.4,.04,dark(c,.8),[.04,q+1.3,-.15],[0,0,.1])
    p.ball(1,'#7a5c3e',[.14,q+1.28,0],[.13,.22,.1],[0,0,-.2]).ball(.1,'#7a5c3e',[.12,q+1.6,0],[1,1.05,1]).box(.07,.28,.07,'#7a5c3e',[.0,q+1.22,.1],[.3,0,.6]).box(.07,.35,.07,'#7a5c3e',[.18,q+1.02,.12],[.8,0,-.2])
    p.cyl(.014,.014,1.45,'#2b2724',[-.34,q-.02,.14],5,[0,0,-.24])
  },
  dechirico:(p,w,y)=>{
    const c=w.color, d=dark(c,.8)
    if (w.id==='dechirico-archeologi') {
      for (const dx of [-.34,.34]) p.box(.5,.55,.55,d,[dx,y+.28,0]).box(.5,.6,.1,d,[dx,y+.85,-.3]).box(.42,.7,.28,c,[dx,y+1.0,-.1]).ball(.17,c,[dx,y+1.58,-.08],[.85,1.3,.85]).box(.16,.16,.45,c,[dx,y+.62,.3]).box(.2,.5,.2,c,[dx*1.25,y+1.0,.1],[0,0,dx*.8])
    } else if (w.id==='dechirico-metafisico') {
      p.box(.86,.9,1,d,[0,y+.45,0]).box(.34,.55,.04,'#2a2622',[0,y+.3,.51]).box(.62,.6,.6,c,[0,y+1.2,0]).cyl(.1,.1,.5,c,[-.22,y+1.5,.26],6).cyl(.1,.1,.5,c,[.22,y+1.5,.26],6)
      p.add(new THREE.ExtrudeGeometry(poly([[-.4,0],[.4,0],[0,.3]]),{ depth:.5, bevelEnabled:false }).translate(0,0,-.25),c,[0,y+1.5,0])
      p.add(new THREE.CylinderGeometry(.24,.34,.95,8).translate(0,.475,0),c,[0,y+1.85,0]).box(.62,.12,.45,c,[0,y+2.5,0]).add(new THREE.CylinderGeometry(.12,.16,.3,8).translate(0,.15,0),c,[0,y+2.55,0]).ball(.17,c,[0,y+3.0,0],[.85,1.35,.85])
      p.box(.12,.6,.12,c,[.35,y+2.2,0],[0,0,-.15])
    } else { // Ettore e Andromaca: she in a long ribbed robe in front, he in the back with a crested helmet, spear on the left
      const yy=y+.1, robe=[[.38,0],[.35,.3],[.3,.8],[.24,1.25],[.2,1.55],[.17,1.7]].map(([r,h])=>new THREE.Vector2(r,h))
      p.box(1.5,.1,1.1,'#222225',[0,y+.05,0])
      p.add(new THREE.LatheGeometry(robe,10),c,[-.12,yy,.12],[0,0,0],[1,1,.78]).ball(.16,dark(c,1.05),[-.12,yy+1.9,.12],[.9,1.15,.95]).box(.42,.18,.2,c,[-.12,yy+1.65,.12]).box(.12,.5,.1,dark(c,.9),[.08,yy+1.5,.05],[0,0,.5])
      p.cyl(.07,.055,1.0,d,[.26,yy,-.14],6,[0,0,-.05]).cyl(.06,.05,.9,d,[.1,yy,-.22],6).box(.2,.06,.4,d,[.34,yy+.03,-.05]).add(new THREE.CylinderGeometry(.19,.24,.85,8).translate(0,.425,0),d,[.2,yy+.95,-.2])
      p.box(.4,.3,.22,d,[.1,yy+1.6,-.2]).ball(.14,d,[.0,yy+2.12,-.12],[.95,1.15,.95]).cyl(.15,.12,.1,c,[0,yy+2.2,-.12],8).box(.04,.3,.2,c,[0,yy+2.38,-.12],[0,0,.15])
      p.box(.5,.08,.1,d,[-.22,yy+1.75,.0],[0,.2,.4]).cyl(.016,.016,2.55,'#2b2724',[-.58,yy,.1],5).cyl(.07,0,.2,'#2b2724',[-.58,yy+2.55,.1],5).box(.22,.02,.02,'#2b2724',[-.58,yy+2.5,.1])
    }
  },
  rotella:(p,w,y)=>{
    const c=w.color
    if (w.id==='rotella-lupo') { p.slab(poly(WOLF,1,1.13),.18,c,[0,y,0]); return }
    for (let i=0;i<5;i++) p.box(.9-i*.08,.22,.8-i*.06,i%2?dark(c,.8):c,[(i%2-.5)*.1,y+.12+i*.23,0],[.05*i,.15*i,.04*i])
    for (let i=0;i<4;i++) p.box(.08,.7,.3,dark(c,.9),[-.2+i*.15,y+1.55,0],[0,0,(i-1.5)*.35])
  },
  greco:(p,w,y)=>{
    const c=w.color
    if (w.id==='greco-bagnante') {
      p.ball(.5,'#47392e',[0,y+.07,0],[1.2,.14,1]).cyl(.07,.05,1.1,c,[-.1,y+.08,0],6).cyl(.07,.05,1.0,c,[.12,y+.1,-.04],6,[.1,0,-.15]).ball(.2,c,[.0,y+1.2,0],[1,1.3,.7]).box(.3,.5,.18,c,[0,y+1.55,0]).ball(.1,c,[.02,y+2.05,0],[.9,1.2,.9]).box(.05,.5,.05,c,[-.2,y+1.6,0],[0,0,.4])
    } else { // crouching nude: back, knees drawn up, arms around the shins, head turned on the arms
      p.ball(.3,c,[0,y+.33,-.1],[1,1.1,.9]).ball(.14,c,[-.16,y+.55,.22]).ball(.14,c,[.16,y+.55,.22]).cyl(.07,.05,.5,c,[-.14,y+.04,.42],6,[.2,0,0]).cyl(.07,.05,.5,c,[.14,y+.04,.42],6,[.2,0,0])
      p.box(.46,.12,.12,c,[0,y+.6,.28]).box(.3,.34,.24,c,[0,y+.6,.0],[.3,0,0]).ball(.1,c,[.05,y+.82,.18],[.9,1.15,.9]).box(.5,.07,.34,dark(c,.8),[0,y+.035,.3])
    }
  },
  paracarro:(p,w,y)=>{
    const c=w.color
    p.box(.58,.5,.5,dark(c,.85),[0,y+.25,0]).box(.46,1.0,.4,c,[0,y+1.0,0])
    p.ball(.3,c,[0,y+1.7,0],[1,1.7,.9]).add(new THREE.TorusGeometry(.22,.07,5,10,Math.PI*1.4),c,[.0,y+2.05,0],[0,0,-.3]).box(.16,.5,.38,dark(c,1.08),[.15,y+1.55,0],[0,0,-.4])
  },
  sedile:(p,w,y)=>{
    p.ball(.25,w.color,[-.2,y+.25,0],[1.35,.75,1.1]).ball(.25,w.color,[.2,y+.25,0],[1.35,.75,1.1])
  },
  medusa:(p,w,y)=>{
    p.cyl(.28,.26,.2,w.color,[0,y+.5,.1],10,[Math.PI/2,0,0]).ball(.2,w.color,[0,y+.5,.2],[1,1,.4])
  },
  raphael:(p,w,y)=>{
    const c=w.color
    if (w.id==='raphael-sorelle') {
      p.ball(.3,c,[0,y+.25,.15],[1.2,.8,1]).ball(.16,c,[0,y+.6,.1],[1,1.1,1]).add(new THREE.CylinderGeometry(.2,.25,.75,8).translate(0,.375,0),c,[-.2,y+.1,-.1]).add(new THREE.CylinderGeometry(.2,.25,.8,8).translate(0,.4,0),c,[.2,y+.1,-.12]).ball(.14,c,[-.2,y+.95,-.1]).ball(.14,c,[.2,y+.98,-.12])
    } else {
      p.box(.6,1.0,.45,c,[0,y+.5,0]).add(new THREE.CylinderGeometry(.2,.3,.4,8).translate(0,.2,0),c,[0,y+1.0,0]).ball(.18,c,[0,y+1.55,.05]).ball(.1,dark(c,1.05),[.08,y+.8,.35]).box(.22,.5,.18,dark(c,1.05),[.1,y+.5,.32])
    }
  },
  sosno:(p,w,y)=>{
    if (w.id==='sosno-sette-cuori') {
      const s=rectShape(1.27,2.0)
      for (const [x,h] of [[-.38,.35],[.38,.35],[0,.75],[-.38,1.2],[.38,1.2],[-.38,1.7],[.38,1.7]] as [number,number][]) heart(s,x,h,.14)
      p.slab(s,.15,w.color,[0,y,0])
    } else { // Bronzi di Riace
      const s=rectShape(1.08,2.5)
      hole(s,WARRIOR,1.0,2.15,0,.18)
      p.slab(s,.05,w.color,[0,y,0])
    }
  },
  consagra:(p,w,y)=>{
    const s=rectShape(1.13,1.3)
    for (const [x,h,r] of [[-.3,.35,.14],[.0,.75,.17],[.3,.35,.13],[-.28,1.0,.12],[.28,1.0,.14],[0,.15,.1]] as [number,number,number][]) hole(s,Array.from({length:10},(_,i)=>[x+Math.cos(i/10*6.283)*r,h+Math.sin(i/10*6.283)*r*1.3] as [number,number]))
    p.slab(s,.03,w.color,[0,y,0])
  },
}
const alias:Record<string,string>={ mastroianni:'furia', fazzini:'sibilla', sironi:'cariatide', pomodoro:'spirale' }
const key=(id:string)=>id==='manzu-cardinale'?'cardinale':id==='manzu-medusa'?'medusa':alias[id.split('-')[0]] ?? (id.startsWith('consagra-par')?'paracarro':id.startsWith('consagra-sedile')?'sedile':id.startsWith('consagra-ferro')?'consagra':id.startsWith('sosno-col')?'colonna':id.startsWith('sosno-guerrieri')?'sosno':id.split('-')[0])

/** The base of a work, then the work itself, and the footprint and height for the collision. */
export function work(p:Parts,w:Work,ground:(x:number,z:number)=>number) {
  const y0=ground(w.x,w.z)-.1, [pw,ph,pd]=w.plinth.size, c=w.plinth.color
  p.at(new THREE.Matrix4().makeRotationY(Math.PI-w.heading*Math.PI/180).setPosition(w.x,y0,w.z))
  let y=0
  const kind=w.plinth.kind
  if (kind==='round-planter') {
    p.cyl(pw/2,pw/2,ph+.1,c,[0,0,0],20).cyl(pw/2-.25,pw/2-.25,.02,'#6c7a45',[0,ph+.09,0],20)
    for (const [a,r] of [[.5,1.7],[2.2,2.0],[3.6,1.6],[5.0,2.1]]) p.ball(.55,'#4e6d37',[Math.cos(a)*r,ph+.4,Math.sin(a)*r],[1,.8,1])
    y=ph+.1
  } else if (kind==='tower') {
    p.box(pw,ph+.1,pd,c,[0,(ph+.1)/2,0]); y=ph+.1
  } else if (kind!=='wall-slab') {
    p.box(pw,ph+.1,pd,kind==='glass-box'?'#bcd6cc':c,[0,(ph+.1)/2,0]); y=ph+.1
    if (kind==='glass-box') p.box(pw+.02,.04,pd+.02,'#d8ece4',[0,ph+.1,0])
  } else { p.box(pw,ph,pd,c,[0,.9+ph/2,-.05]); y=.9 }
  if (kind!=='wall-slab') p.cyl(.025,.025,1.25,'#1e3b2f',[pw/2+.5,0,pd/2+.25],5).box(.4,.26,.03,'#26453a',[pw/2+.5,1.3,pd/2+.25],[-.5,0,0])
  const f=forms[key(w.id)]
  if (!f) throw new Error('Forma mancante: '+w.id)
  f(p,w,y)
  return { top:y0+y+w.height, base:y0+ph+.1, wide:Math.max(pw,pd)>Math.max(w.width,w.depth)+.4, size:[w.width,w.depth] as [number,number], plinth:[pw,pd] as [number,number] }
}
