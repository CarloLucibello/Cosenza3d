import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { random, type Ground } from '../geo.ts'

// Purple-leaved street trees, bare in the photographs of March 2026: the game keeps the open branches and a few dark leaves all year.
/** Whips tied to a stake, with the ragged grass of the pit. */
export const YOUNG:[number,number][]=[[-311.1,-650.3],[-324.9,-659.8],[-324.2,-675],[-334.9,-687.6],[-330.9,-690]]
export const BARE:[number,number][]=[
  [-302.81,-603.92],[-301.23,-595.75],[-297.42,-590.41],[-297.41,-587.02],[-294.83,-583.87],[-293.24,-580.51],[-291.9,-573],
]
/** Trees of 8-9 m, crown 5 m: the round crowns of the 2024 orthophoto, moved to the foot of the trunk. Third value: scale. */
export const GROWN:[number,number,number][]=[[-336.8,-703.7,1.02],[-348.5,-718.8,.95],[-347.4,-729.7,.7],[-359.2,-762.7,.93],[-367.2,-769.1,1],[-373.5,-785.9,1.05],[-371.2,-794.8,1]]

const UP=new THREE.Vector3(0,1,0), WOOD='#5d4e45', LEAF='#6a3f49'
const vec=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z)

/** Collects tapered rods and small leaves in one coloured geometry. */
class Bush {
  private wood:THREE.BufferGeometry[]=[]
  private at:number[]=[]
  private tint:number[]=[]
  private rand:()=>number
  constructor(rand:()=>number) { this.rand=rand }
  rod(a:THREE.Vector3,b:THREE.Vector3,low:number,high:number,sides:number,color=WOOD) {
    const d=b.clone().sub(a), l=d.length(), c=new THREE.Color(color), g=new THREE.CylinderGeometry(high,low,l,sides,1,true).toNonIndexed()
    g.deleteAttribute('uv')
    g.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({ length:g.getAttribute('position').count },()=>[c.r,c.g,c.b]).flat(),3))
    this.wood.push(g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(UP,d.normalize()),vec(1,1,1))))
  }
  private triangles(points:THREE.Vector3[],color:string) {
    const c=new THREE.Color(color).multiplyScalar(.75+this.rand()*.5)
    for (const p of points) { this.at.push(p.x,p.y,p.z); this.tint.push(c.r,c.g,c.b) }
  }
  leaves(tip:THREE.Vector3,count:number,size:number,spread:number) {
    const r=this.rand
    for (let i=0;i<count;i++) {
      const c=tip.clone().add(vec(r()-.5,r()-.5,r()-.5).multiplyScalar(spread)), a=r()*6.283, t=(r()-.5)*1.6, s=size*(.8+r()*.5)
      const u=vec(Math.cos(a),0,Math.sin(a)).multiplyScalar(s*.6), v=vec(-Math.sin(a)*Math.cos(t),Math.sin(t),Math.cos(a)*Math.cos(t)).multiplyScalar(s)
      const [n,e,z,w]=[c.clone().add(v),c.clone().add(u),c.clone().sub(v),c.clone().sub(u)]
      this.triangles([z,e,n,z,n,w],LEAF)
    }
  }
  blade(foot:THREE.Vector3,size:number) {
    const a=this.rand()*6.283, u=vec(Math.cos(a),0,Math.sin(a)).multiplyScalar(size*.3)
    this.triangles([foot.clone().sub(u),foot.clone().add(u),foot.clone().add(vec((this.rand()-.5)*size,size,(this.rand()-.5)*size))],'#6f8544')
  }
  geometry() {
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.at,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(this.tint,3)); g.computeVertexNormals()
    return mergeGeometries([...this.wood,g])!
  }
}

function whip(bush:Bush,rand:()=>number,foot:THREE.Vector3,ground:Ground,mobile:boolean,bare=false) {
  const lean=vec((rand()-.5)*.2,3.7+rand()*.7,(rand()-.5)*.2), top=foot.clone().add(lean), tips=[top]
  bush.rod(foot,top,.034,.009,mobile?4:6)
  if (!bare) bush.rod(foot.clone().add(vec(.12,0,.05)),foot.clone().add(vec(.1,2.5,.04)),.022,.02,mobile?4:6,'#b98a45')
  for (let i=0,n=mobile?5:8;i<n;i++) {
    const t=.5+.42*(i+.5)/n, a=i*2.4+rand(), l=(1.15-t*.75)*(.8+rand()*.5), start=foot.clone().addScaledVector(lean,t)
    const end=start.clone().add(vec(Math.cos(a)*l*.55,l*.85,Math.sin(a)*l*.55))
    bush.rod(start,end,.011,.004,3)
    if (bare) for (let j=0;j<(mobile?2:5);j++) {
      const fork=start.clone().lerp(end,.26+.12*j), dir=a+1.6*(j%2?1:-1)
      const twig=fork.clone().add(vec(.25*Math.cos(dir),.14+rand()*.28,.25*Math.sin(dir)))
      bush.rod(fork,twig,.006,.002,3)
      bush.leaves(twig,1,.028,.03)
    }
    tips.push(start.clone().lerp(end,.55),end)
  }
  if (!bare) for (const tip of tips) bush.leaves(tip,mobile?2:4,mobile?.09:.055,.42)
  for (let i=0,n=mobile?16:60;i<n;i++) {
    const a=rand()*6.283, r=.1+.5*Math.sqrt(rand()), x=foot.x+Math.cos(a)*r, z=foot.z+Math.sin(a)*r
    bush.blade(vec(x,ground(x,z)+.04,z),(bare?.055:mobile?.2:.13)*(.7+rand()*.6))
  }
}

/** One tree of 8.8 m at the origin: trunk to 3 m, then limbs that open and turn up, each with two orders of twigs. */
function tree(mobile:boolean) {
  const rand=random(911), bush=new Bush(rand), steps=mobile?2:4, sides=mobile?3:5
  const fork=vec(.06,2.9,-.04), top=vec(-.1,8.6,.12)
  bush.rod(vec(0,-.1,0),fork,.17,.125,mobile?5:9)
  const branch=(from:THREE.Vector3,a:number,length:number,open:number,radius:number,order:number)=>{
    const n=order===0?steps:order===1 && !mobile?2:1
    let at=from
    for (let k=0;k<n;k++) {
      const lift=open+(1.35-open)*(k/n)**.8, l=length/n, turn=a+(rand()-.5)*.5
      const next=at.clone().add(vec(Math.cos(turn)*Math.cos(lift)*l,Math.sin(lift)*l,Math.sin(turn)*Math.cos(lift)*l))
      bush.rod(at,next,radius*(1-k/n*.75),radius*(1-(k+1)/n*.75),order===0?sides:3)
      at=next
      if (order<2) for (const side of [-1,1]) branch(at,a+side*(.7+rand()*.5),length*(order?.42:.3)*(1.15-k/n*.45)*(.8+rand()*.4),.45+rand()*.45,radius*.42,order+1)
      else if (rand()<.55) bush.leaves(at,mobile?1:2,mobile?.13:.075,.35)
    }
  }
  const limbs=mobile?6:9
  for (let i=0;i<limbs;i++) {
    const t=i/(limbs-1)
    branch(fork.clone().lerp(top,t*.52),i*2.4+rand()*.4,4.5-t*1.9,.75+t*.3,.075-.035*t,0)
  }
  for (let k=0;k<steps;k++) bush.rod(fork.clone().lerp(top,k/steps),fork.clone().lerp(top,(k+1)/steps),.11*(1-k/steps*.85),.11*(1-(k+1)/steps*.85),sides)
  return bush.geometry()
}

export function alberelli(ground:Ground,mobile:boolean) {
  const rand=random(4127), material=new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide }), bush=new Bush(rand)
  for (const [x,z] of YOUNG) whip(bush,rand,vec(x,ground(x,z)-.05,z),ground,mobile)
  for (const [x,z] of BARE) whip(bush,rand,vec(x,ground(x,z)-.05,z),ground,mobile,true)
  const whips=new THREE.Mesh(bush.geometry(),material), grown=new THREE.InstancedMesh(tree(mobile),material,GROWN.length)
  GROWN.forEach(([x,z,s],i)=>grown.setMatrixAt(i,new THREE.Matrix4().compose(vec(x,ground(x,z),z),new THREE.Quaternion().setFromAxisAngle(UP,i*1.9),vec(s,s,s))))
  whips.name='Alberelli del Corso'; grown.name='Alberi spogli del Corso'
  for (const mesh of [whips,grown]) mesh.castShadow=mesh.receiveShadow=true
  grown.computeBoundingSphere()
  whips.userData.range=mobile?160:320; grown.userData={ zone:grown.boundingSphere, range:mobile?250:500 }
  return [whips,grown]
}
