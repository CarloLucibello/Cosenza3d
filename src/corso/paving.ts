import * as THREE from 'three'
import { grid, type Ground, type Point } from '../geo.ts'

const styles={plain:0,setts:1,slabs:2,grooves:3,tile:4,inlay:5}
export type Slab={ ring:Point[], holes?:Point[][], color:string, kind?:keyof typeof styles, lift?:number }

const cross=(o:Point,a:Point,b:Point)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])

function clip(poly:Point[],a:Point,b:Point) {
  const out:Point[]=[]
  poly.forEach((p,i)=>{
    const q=poly[(i+1)%poly.length], s=cross(a,b,p), t=cross(a,b,q)
    if (s>=0) out.push(p)
    if (s*t<0) out.push([p[0]+(q[0]-p[0])*s/(s-t),p[1]+(q[1]-p[1])*s/(s-t)])
  })
  return out
}

// Across and along the Corso, in metres. Keep the courses continuous at the bends.
function course(x:number,z:number):Point {
  const across=x+318.6-(z+647.7)*.395+.035*Math.min(z+710,0)+.09*Math.min(z+855,0)-.2*Math.min(z+1265,0)
  return [.94*across,.35*(x+318.6)+.937*(z+647.7)]
}

/** Cuts flat shapes along the triangles of the terrain, so that they lie on it exactly. */
export function pavement(slabs:Slab[],ground:Ground) {
  const position:number[]=[], colors:number[]=[], style:number[]=[], uv:number[]=[], tint=new THREE.Color(), {step}=grid
  for (const {ring,holes=[],color,kind='slabs',lift=.035} of slabs) {
    tint.set(color)
    const [[x0,z0],[x1,z1]]=ring, length=Math.hypot(x1-x0,z1-z0)
    const dx=(x1-x0)/length, dz=(z1-z0)/length
    const points=[...ring,...holes.flat()], vectors=(r:Point[])=>r.map(p=>new THREE.Vector2(...p))
    for (const face of THREE.ShapeUtils.triangulateShape(vectors(ring),holes.map(vectors))) {
      let t=face.map(i=>points[i])
      if (cross(t[0],t[1],t[2])<0) t=[t[0],t[2],t[1]]
      const xs=t.map(p=>p[0]), zs=t.map(p=>p[1])
      for (let i=Math.floor((Math.min(...xs)-grid.x)/step);i<=Math.floor((Math.max(...xs)-grid.x)/step);i++) {
        for (let j=Math.floor((Math.min(...zs)-grid.z)/step);j<=Math.floor((Math.max(...zs)-grid.z)/step);j++) {
          const x=grid.x+i*step, z=grid.z+j*step
          const cell:Point[]=[[x,z],[x+step,z],[x+step,z+step],[x,z+step]]
          for (const half of [[cell[0],cell[1],cell[3]],[cell[1],cell[2],cell[3]]]) {
            let piece=t
            for (let k=0;k<3 && piece.length;k++) piece=clip(piece,half[k],half[(k+1)%3])
            for (let k=1;k<piece.length-1;k++) for (const p of [piece[0],piece[k+1],piece[k]]) {
              position.push(p[0],ground(...p)+lift,p[1])
              colors.push(tint.r,tint.g,tint.b)
              style.push(styles[kind])
              if (kind==='grooves' || kind==='tile' || kind==='inlay') {
                const u=p[0]-x0, v=p[1]-z0
                uv.push(v*dx-u*dz,u*dx+v*dz)
              } else uv.push(...course(...p))
            }
          }
        }
      }
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(position,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geo.setAttribute('style',new THREE.Float32BufferAttribute(style,1))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  const material=new THREE.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6})
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float style; varying float vStyle; varying vec2 vStone;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vStyle=style; vStone=uv;')
    shader.fragmentShader=`varying float vStyle; varying vec2 vStone;
      float h21(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      {
        bool arcs=vStyle>.5 && vStyle<1.5;
        bool setts=arcs || vStyle>4.5;
        vec2 size=setts?vec2(.1):vStyle>3.5?vec2(1./3.):vStyle>2.5?vec2(.3,.6):vec2(.55,.27);
        vec2 q=vStone/size, pixel=fwidth(q);
        if (arcs) {
          // Circular courses with radial joints, staggered by half a stone.
          float x=mod(vStone.x+.7,1.4)-.7;
          q.y+=sqrt(1.12-x*x)/size.y;
          q.x-=(fract(q.y)-.5)*x;
        }
        if (vStyle<2.5) q.x+=.5*mod(floor(q.y),2.);
        float detail=1.-smoothstep(.32,1.35,max(pixel.x,pixel.y));
        vec2 edge=.5-abs(fract(q)-.5);
        float chip=h21(floor(vStone*96.))-.5;
        float gap=min(edge.x,edge.y)+(setts?.045:.009)*chip;
        float joint=1.-smoothstep(.0,setts?.10:.027,gap);
        float shade=h21(floor(q))-.5, hue=h21(floor(q)+71.)-.5;
        vec3 stone=vec3(shade*(setts?.52:.29))+hue*vec3(.21,.015,-.09);
        if (!setts && (vStyle>2.5 || vStyle<.5)) stone*=.38;
        if (vStyle>2.5 && vStyle<3.5)
          stone+=.09*cos(vStone.x*125.664)*(1.-smoothstep(.03,.16,pixel.x));
        diffuseColor.rgb*=1.+detail*(stone+chip*.09+joint*(setts?.32:-.33));
      }`)
  }
  const mesh=new THREE.Mesh(geo,material)
  mesh.name='Pavimentazione'
  mesh.receiveShadow=true
  return mesh
}

/** Outline of a band of constant width along a polyline. */
export function ribbon(path:Point[],width:number):Point[] {
  const side=(s:number)=>path.map((p,i):Point=>{
    const a=path[Math.max(0,i-1)], b=path[Math.min(path.length-1,i+1)]
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]) || 1
    let k=1
    if (i>0 && i<path.length-1) {
      const c=Math.hypot(p[0]-a[0],p[1]-a[1]) || 1
      k=Math.max(.5,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/(c*l))
    }
    return [p[0]-(b[1]-a[1])/l*s/k,p[1]+(b[0]-a[0])/l*s/k]
  })
  return [...side(width/2),...side(-width/2).reverse()]
}

export function oval([x,z]:Point,rx:number,rz:number,angle=0,steps=40):Point[] {
  const c=Math.cos(angle), s=Math.sin(angle)
  return Array.from({length:steps},(_,i)=>{
    const a=i/steps*Math.PI*2, u=Math.cos(a)*rx, v=Math.sin(a)*rz
    return [x+u*c-v*s,z+u*s+v*c]
  })
}
