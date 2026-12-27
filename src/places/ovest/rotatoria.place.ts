import * as THREE from 'three'
import { random, type Ground, type Obstacle } from '../../geo.ts'
import type { Place } from '../../places.ts'
import { frame, Kit, paint, type P2, type P3 } from '../kit.ts'

const cx=-1381.1, cz=-2259.1

function cobbles() {
  const mat=paint(0x988f7f,'smooth')
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 paving;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n paving=(modelMatrix*vec4(position,1.)).xz-vec2('+cx+','+cz+');')
    shader.fragmentShader='varying vec2 paving;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float row=length(paving)*6.;
      float count=floor((floor(row)+.5)*4.5);
      float col=atan(paving.y,paving.x)*count/6.283185+mod(floor(row),2.)*.5;
      vec2 cell=vec2(col,row);
      vec2 edge=abs(fract(cell)-.5);
      float joint=smoothstep(.39,.5,max(edge.x,edge.y));
      float seed=fract(sin(dot(floor(cell),vec2(65.22,7.597)))*458.4345);
      float detail=1.-smoothstep(.2,1.3,fwidth(row));
      diffuseColor.rgb*=1.+detail*((seed-.5)*.49-joint*.34);
    `)
  }
  return mat
}

function build(ground:Ground) {
  const kit=new Kit(), y=ground(cx,cz), rng=random(20241121), up:P3=[0,1,0]
  const circle=(r:number):P2[]=>Array.from({length:96},(_,i)=>
    [cx+Math.cos(i*Math.PI/48)*r,cz+Math.sin(i*Math.PI/48)*r])
  // The ground is not level here (about 0.7 m across the roundabout): the surfaces follow it.
  const lifted=(h:number)=>(x:number,z:number):P3=>[x,ground(x,z)+h,z]
  function disk(m:string,r:number,h:number,inner:number) {
    const at=lifted(h), rings=Math.max(1,Math.ceil((r-inner)/1.5))
    for (let k=0;k<rings;k++) for (let i=0;i<48;i++) {
      const p=(j:number,q:number)=>at(cx+Math.cos(j*Math.PI/24)*q,cz+Math.sin(j*Math.PI/24)*q)
      const a=inner+(r-inner)*k/rings, b=inner+(r-inner)*(k+1)/rings
      if (a===0) kit.face(m,up,p(i,b),p(i+1,b),p(0,0))
      else kit.face(m,up,p(i,a),p(i+1,a),p(i+1,b),p(i,b))
    }
  }
  const wheelKerbOuter=circle(10.5), wheelKerbInner=circle(10.06)
  const outer=lifted(.025), inner=lifted(.14)
  for (let i=0;i<wheelKerbOuter.length;i+=2) {
    const next=(i+2)%wheelKerbOuter.length
    kit.face('stone',up,outer(...wheelKerbOuter[i]),outer(...wheelKerbOuter[next]),
      inner(...wheelKerbInner[next]),inner(...wheelKerbInner[i]))
  }
  disk('paving',10.06,.14,5.25)
  disk('stone',5.25,.25,4.84)
  kit.walls('stone',circle(5.25),(x,z)=>ground(x,z)+.08,(x,z)=>ground(x,z)+.25)
  disk('white',4.84,.23,0)
  const garden=frame(cx,cz,106)
  const wave=(v:number)=>.38*Math.cos(.69*v)-.19*v
  function plant([x,z]:P2,h:number,r:number) {
    kit.add(rng()>.57?'olive':'leaf',new THREE.IcosahedronGeometry(r).scale(1,1.36,1).translate(x,h+r*.6,z))
  }
  function pink(v:number,side:number) {
    const limit=Math.sqrt(4.82**2-v*v)
    const [x,z]=garden.p2(Math.max(-limit,Math.min(limit,wave(v)+side*1.52)),v)
    return [x,ground(x,z)+.246,z] as P3
  }
  for (let i=-32;i<32;i++) {
    const v=i*.15
    kit.face('pink',up,pink(v,-1),pink(v,1),pink(v+.15,1),pink(v+.15,-1))
  }
  for (let i=-6;i<=6;i++) for (let j=-6;j<=6;j++) {
    const u=i*.68+rng()*.26, v=j*.68+rng()*.26
    if (Math.hypot(u,v)>4.57 || (Math.abs(u-wave(v))<1.53 && (i%2 || j%2))) continue
    const p=garden.p2(u,v)
    plant(p,ground(...p)+.23,.11+rng()*.085)
  }
  kit.add('metal',new THREE.CylinderGeometry(.048,.1,8.5,10).translate(cx,y+4.4,cz))
  kit.prism('metal',garden.rect(-.82,.82,-.055,.055),y+8.54,y+8.65)
  for (const s of [-1,1]) kit.prism('stone',garden.rect(s*.68-.24,s*.68+.24,-.14,.14),y+8.47,y+8.6)
  const obstacles:Obstacle[]=[{ring:garden.rect(-.93,.93,-.2,.2),top:y+8.65},{ring:circle(5.25),top:y+2.02}]

  for (const angle of [18,106,210,298]) {
    const f=frame(cx,cz,angle)
    const near=ground(...f.p2(11.2,0))
    const r=4.6
    kit.prism('yellow',f.rect(r-.08,r+.08,-.09,.09),(x,z)=>ground(x,z)+.25,ground(...f.p2(r,0))+1.66)
    const front=f.p2(1,0), normal:P3=[front[0]-cx,0,front[1]-cz]
    const point=(v:number,h:number,d=.025)=>f.p3(r+.08+d,y+1.64+h,v)
    for (const [m,radius,depth] of [['stone',.38,0],['blue',.345,.012]] as const) {
      const disk=Array.from({length:24},(_,i)=>point(radius*Math.sin(i*Math.PI/12),radius*Math.cos(i*Math.PI/12),depth))
      kit.face(m,normal,...disk)
      if (m==='stone') kit.face('metal',[-normal[0],0,-normal[2]],...disk)
    }
    kit.face('white',normal,point(-.21,.09),point(.11,-.14),point(.17,-.05),point(-.15,.18))
    kit.face('white',normal,point(-.06,-.2),point(.23,-.19),point(.18,.1))
    const offset=angle===106?1.2:angle===18?0:1.75
    for (let i=0;i<5;i++) {
      const v=-offset-.77*i
      kit.face('white',up,f.p3(10.91,near+.09,v-.32),f.p3(10.91,near+.09,v+.32),f.p3(11.65,near+.09,v))
    }
    if (angle!==18) {
      const end=angle===106?24:angle===298?18:15
      const ring=[f.p2(10.78,-1.23),f.p2(end,0),f.p2(10.78,1.23),f.p2(10.55,0)]
      const island=ground(...f.p2((10.78+end)/2,0))
      kit.prism('stone',ring,(x,z)=>ground(x,z)-.1,island+.14,'white')
      for (const side of [-1,1]) for (let u=10.95;u<end-1;u+=2.4) {
        const v=(d:number)=>side*1.23*(end-d)/(end-10.78)
        const p=f.p2(u,v(u)), q=f.p2(u+1.2,v(u+1.2))
        kit.panel('red',p,q,island-.04,island+.15,[p[0]-cx,p[1]-cz],.03)
      }
      for (let u=11.4;u<end-1;u+=1.3) plant(f.p2(u,0),island+.16,.17)
    }
  }
  for (const [u0,u1,v] of [[14,48,-10.9],[53,80,-10.9],[15,26,12.6]]) {
    for (let u=u0;u<u1;u+=.48) {
      const p=garden.p2(u,v)
      plant(p,ground(...p),.46+rng()*.21)
    }
  }
  const rail=frame(-1378,-2245,200)
  for (let u=0;u<26;u+=2.6) {
    const y=ground(...rail.p2(u,0))
    kit.prism('stone',rail.rect(u,u+.29,-.15,.15),y-.23,y+1.97)
    kit.prism('red',rail.rect(u,u+2.6,-.1,.1),y-.2,y+.46)
    kit.prism('green',rail.rect(u,u+2.6,-.06,.06),y+1.58,y+1.67)
    for (let i=1;i<13;i++) kit.prism('green',rail.rect(u+i*.2,u+i*.2+.046,-.036,.036),y+.46,y+1.59)
  }
  const gate=frame(-1378,-2245,110)
  for (let i=0;i<21;i++) {
    const p=gate.p2(i,0), level=ground(...p)
    if (i<6) {
      for (let j=0;j<5;j++)
        kit.prism('green',gate.rect(i+j*.2,i+j*.2+.061,-.045,.045),level,level+2.06)
      kit.prism('green',gate.rect(i,i+1,-.08,.08),level+1.97,level+2.1)
    } else kit.prism('red',gate.rect(i,i+1,-.12,.12),level-.18,level+1.02)
    if (i%3===0) kit.prism('stone',gate.rect(i-.16,i+.16,-.16,.16),level-.16,level+2.2)
  }
  return {object:kit.build({
    green:paint(0x457850,'smooth'),red:paint(0xbb573e),
    paving:cobbles(),stone:paint(0xd8cebc),pink:paint(0xdd9679),white:paint(0xf4f3e8),
    leaf:paint(0x506021,'smooth'),olive:paint(0x75852e,'smooth'),blue:paint(0x1558ae,'smooth'),
    metal:paint(0x353942,'smooth'),yellow:paint(0xeda91a,'smooth')
  }),obstacles}
}

export default {name:'Rotatoria di Città 2000',replace:[],build} satisfies Place
