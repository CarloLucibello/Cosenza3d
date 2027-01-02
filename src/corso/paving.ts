import * as THREE from 'three'
import { grid, type Ground, type Point } from '../geo.ts'
import { paved } from '../superfici.ts'

// `band` is a row of single slabs, with joints across it only. `worn` stones differ less from one another and have older joints.
// `seamless` is concrete with exposed gravel, or asphalt: grain and no joints.
// `plates` are large slabs in a square grid with pale joints, `gravel` is railway ballast, `grate` is steel grating over a shaft. The three before them are strips drawn along a path (see `cord`): slabs between purple courses, purple slabs between cream rows, setts between pale rows.
export const styles={plain:0,setts:1,slabs:2,grooves:3,tile:4,inlay:5,seamless:6,band:7,cordon:8,triple:9,double:10,plates:11,gravel:12,grate:13}
/** `origin` is where the first corner falls on the pattern, for strips made of several pieces. `level` takes the place of the ground under a raised floor. */
export type Slab={ ring:Point[], holes?:Point[][], color:string, kind?:keyof typeof styles, lift?:number, worn?:boolean, origin?:Point, level?:Ground }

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
  for (const {ring,holes=[],color,kind='slabs',lift=.035,worn=false,origin=[0,0],level=ground} of slabs) {
    tint.set(color)
    const [[x0,z0],[x1,z1]]=ring, length=Math.hypot(x1-x0,z1-z0)
    const dx=(x1-x0)/length, dz=(z1-z0)/length
    const points=[...ring,...holes.flat()], vectors=(r:Point[])=>r.map(p=>new THREE.Vector2(...p))
    const emit=(piece:Point[])=>{
      for (let k=1;k<piece.length-1;k++) for (const p of [piece[0],piece[k+1],piece[k]]) {
        position.push(p[0],level(...p)+lift,p[1])
        colors.push(tint.r,tint.g,tint.b)
        style.push(styles[kind]+(worn?.25:0))
        if (styles[kind]>2 && kind!=='seamless') {
          const u=p[0]-x0, v=p[1]-z0
          uv.push(origin[0]+v*dx-u*dz,origin[1]+u*dx+v*dz)
        } else uv.push(...course(...p))
      }
    }
    // Pieces by triangle of the terrain: one that is covered all over needs a single triangle, however the outline was split.
    const cells=new Map<string,{ half:Point[], pieces:Point[][], area:number }>()
    for (const face of THREE.ShapeUtils.triangulateShape(vectors(ring),holes.map(vectors))) {
      let t=face.map(i=>points[i])
      if (cross(t[0],t[1],t[2])<0) t=[t[0],t[2],t[1]]
      const xs=t.map(p=>p[0]), zs=t.map(p=>p[1])
      for (let i=Math.floor((Math.min(...xs)-grid.x)/step);i<=Math.floor((Math.max(...xs)-grid.x)/step);i++) {
        for (let j=Math.floor((Math.min(...zs)-grid.z)/step);j<=Math.floor((Math.max(...zs)-grid.z)/step);j++) {
          const x=grid.x+i*step, z=grid.z+j*step
          const cell:Point[]=[[x,z],[x+step,z],[x+step,z+step],[x,z+step]]
          for (const [h,half] of [[cell[0],cell[1],cell[3]],[cell[1],cell[2],cell[3]]].entries()) {
            let piece=t
            for (let k=0;k<3 && piece.length;k++) piece=clip(piece,half[k],half[(k+1)%3])
            if (piece.length<3) continue
            const key=i+','+j+','+h, own=cells.get(key) ?? { half, pieces:[], area:0 }
            own.pieces.push(piece)
            for (let k=1;k<piece.length-1;k++) own.area+=cross(piece[0],piece[k],piece[k+1])
            cells.set(key,own)
          }
        }
      }
    }
    for (const { half,pieces,area } of cells.values()) if (area>step*step*.9999) emit(half); else pieces.forEach(emit)
  }
  return pavingMesh(position,colors,style,uv)
}

export function pavingMesh(position:number[],colors:number[],style:number[],uv:number[]) {
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(position,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geo.setAttribute('style',new THREE.Float32BufferAttribute(style,1))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  const material=paved(new THREE.MeshLambertMaterial({vertexColors:true}))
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

/** A patterned strip along a polyline, one piece per segment: the pattern follows the bends. */
export function cord(path:Point[],width:number,color:string,kind:'cordon'|'triple'|'double',lift:number):Slab[] {
  const outline=ribbon(path,width), n=path.length, out:Slab[]=[]
  let along=0
  for (let i=0;i<n-1;i++) {
    const [a,b]=[path[i],path[i+1]], l=Math.hypot(b[0]-a[0],b[1]-a[1]), ring=[outline[i],outline[i+1],outline[2*n-2-i],outline[2*n-1-i]]
    // The lateral coordinate starts from the axis of the strip, not from its edge.
    const t=((ring[0][0]-a[0])*(b[0]-a[0])+(ring[0][1]-a[1])*(b[1]-a[1]))/l
    out.push({ ring, color, kind, lift, origin:[width/2,along+t] })
    along+=l
  }
  return out
}

/** A smooth curve through the points, with a vertex every `step` metres or so. */
export function spline(points:Point[],step:number):Point[] {
  const at=(i:number)=>points[Math.max(0,Math.min(points.length-1,i))], out:Point[]=[]
  for (let i=0;i<points.length-1;i++) {
    const [a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)], n=Math.max(1,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1])/step))
    for (let k=0;k<n;k++) {
      const t=k/n, q=(j:0|1)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)
      out.push([q(0),q(1)])
    }
  }
  return [...out,points[points.length-1]]
}

export function oval([x,z]:Point,rx:number,rz:number,angle=0,steps=40):Point[] {
  const c=Math.cos(angle), s=Math.sin(angle)
  return Array.from({length:steps},(_,i)=>{
    const a=i/steps*Math.PI*2, u=Math.cos(a)*rx, v=Math.sin(a)*rz
    return [x+u*c-v*s,z+u*s+v*c]
  })
}
