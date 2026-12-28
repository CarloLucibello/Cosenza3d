import * as THREE from 'three'

export type V3=[number,number,number]

/** What a vertex of a car is made of: the shader of `vernice.ts` reads it. */
export const Kind={paint:0,glass:1,trim:2,chrome:3,lamp:4,tail:5,plate:6,tyre:7,rim:8,under:9,amber:10} as const

export const sub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const add=(a:V3,b:V3):V3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const scale=(a:V3,k:number):V3=>[a[0]*k,a[1]*k,a[2]*k]
export const cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const length=(a:V3)=>Math.hypot(a[0],a[1],a[2])
export const unit=(a:V3):V3=>{ const l=length(a); return l>1e-12?scale(a,1/l):[0,0,0] }
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export const clamp=(v:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v))
export const smooth=(t:number)=>{ t=clamp(t); return t*t*(3-2*t) }
export const step=(edge0:number,edge1:number,x:number)=>smooth((x-edge0)/(edge1-edge0))

const paint=new THREE.Color()

/** A car as a list of triangles. Colours are for what the paint does not cover: the paint comes from the instance. */
export class Shape {
  position:number[]=[]
  normal:number[]=[]
  color:number[]=[]
  kind:number[]=[]
  index:number[]=[]

  get count() { return this.position.length/3 }
  get triangles() { return this.index.length/3 }

  vertex(p:V3,n:V3,kind:number,hex=0xffffff,detail=0) {
    this.position.push(...p)
    this.normal.push(...unit(n))
    const c=paint.setHex(hex)
    this.color.push(c.r,c.g,c.b)
    this.kind.push(kind,detail)
    return this.count-1
  }
  /** Lenses and glass get their colour from the shader, so their two colour channels are free for panel coordinates. */
  panel(p:V3,n:V3,kind:number,u:number,v:number,detail=0) {
    const i=this.vertex(p,n,kind,0,detail)
    this.color[3*i]=clamp(u)
    this.color[3*i+1]=clamp(v)
    return i
  }
  /** The triangle is wound to agree with the normal of its first vertex. */
  triangle(a:number,b:number,c:number) {
    const p=(i:number):V3=>[this.position[3*i],this.position[3*i+1],this.position[3*i+2]]
    const n=cross(sub(p(b),p(a)),sub(p(c),p(a))), m:V3=[this.normal[3*a],this.normal[3*a+1],this.normal[3*a+2]]
    if (length(n)<1e-9) return
    if (dot(n,m)<0) this.index.push(a,c,b)
    else this.index.push(a,b,c)
  }
  quad(a:number,b:number,c:number,d:number) { this.triangle(a,b,c); this.triangle(a,c,d) }

  /** Flat shaded polygon, wound so that its normal has a positive component along `out`. */
  flat(points:V3[],out:V3,kind:number,hex=0xffffff) {
    const n=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])))
    const wound=dot(n,out)<0?[...points].reverse():points
    const normal=dot(n,out)<0?scale(n,-1):n
    const ids=wound.map(p=>this.vertex(p,normal,kind,hex))
    for (let i=1;i<ids.length-1;i++) this.triangle(ids[0],ids[i],ids[i+1])
  }

  /** Axis aligned box from `a` to `b`, with a face for each direction in `faces` (+x, -x, +y, -y, +z, -z). */
  box(a:V3,b:V3,kind:number,hex=0xffffff,faces='+x-x+y-y+z-z') {
    const [x0,y0,z0]=a, [x1,y1,z1]=b
    const f:Record<string,[V3[],V3]>={
      '+x':[[[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]],[1,0,0]],
      '-x':[[[x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1]],[-1,0,0]],
      '+y':[[[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],[0,1,0]],
      '-y':[[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],[0,-1,0]],
      '+z':[[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],[0,0,1]],
      '-z':[[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0]],[0,0,-1]]
    }
    for (let i=0;i<faces.length;i+=2) {
      const [points,out]=f[faces.slice(i,i+2)]
      this.flat(points,out,kind,hex)
    }
  }

  /** Appends `other`, moved by `matrix`. */
  merge(other:Shape,matrix:THREE.Matrix4) {
    const base=this.count, normal=new THREE.Matrix3().getNormalMatrix(matrix), p=new THREE.Vector3(), n=new THREE.Vector3()
    for (let i=0;i<other.count;i++) {
      p.set(other.position[3*i],other.position[3*i+1],other.position[3*i+2]).applyMatrix4(matrix)
      n.set(other.normal[3*i],other.normal[3*i+1],other.normal[3*i+2]).applyMatrix3(normal).normalize()
      this.position.push(p.x,p.y,p.z)
      this.normal.push(n.x,n.y,n.z)
    }
    this.color.push(...other.color)
    this.kind.push(...other.kind)
    // A mirror flips the winding.
    const flip=matrix.determinant()<0
    for (let i=0;i<other.index.length;i+=3) {
      const [a,b,c]=[other.index[i],other.index[i+1],other.index[i+2]].map(v=>v+base)
      if (flip) this.index.push(a,c,b)
      else this.index.push(a,b,c)
    }
  }

  geometry() {
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.position,3))
    g.setAttribute('normal',new THREE.Float32BufferAttribute(this.normal,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.color,3))
    g.setAttribute('kind',new THREE.Float32BufferAttribute(this.kind,2))
    g.setIndex(this.index)
    return g
  }
}

/** The y of a polyline of (x, y) pairs sorted by x, flat beyond its ends. */
export function table(points:[number,number][]) {
  return (x:number)=>{
    if (x<=points[0][0]) return points[0][1]
    for (let i=1;i<points.length;i++) {
      if (x<=points[i][0]) {
        const [x0,y0]=points[i-1], [x1,y1]=points[i]
        return x1===x0?y1:y0+(y1-y0)*(x-x0)/(x1-x0)
      }
    }
    return points.at(-1)![1]
  }
}

/** A polyline through `points` with each inner corner rounded by the radius beside it, sampled so that it can be read as y(x). */
export function filleted(points:[number,number][],radii:number[]) {
  const out:[number,number][]=[points[0]]
  for (let i=1;i<points.length-1;i++) {
    const p=points[i], r=radii[i]??0
    if (!(r>0)) { out.push(p); continue }
    const a=points[i-1], b=points[i+1]
    const u:[number,number]=[a[0]-p[0],a[1]-p[1]], v:[number,number]=[b[0]-p[0],b[1]-p[1]]
    const lu=Math.hypot(...u), lv=Math.hypot(...v)
    u[0]/=lu; u[1]/=lu; v[0]/=lv; v[1]/=lv
    const angle=Math.acos(clamp(u[0]*v[0]+u[1]*v[1],-1,1))
    if (angle>Math.PI-1e-3) { out.push(p); continue }
    const reach=Math.min(r/Math.tan(angle/2),lu*.48,lv*.48), radius=reach*Math.tan(angle/2)
    const t0:[number,number]=[p[0]+u[0]*reach,p[1]+u[1]*reach], t1:[number,number]=[p[0]+v[0]*reach,p[1]+v[1]*reach]
    const bis:[number,number]=[u[0]+v[0],u[1]+v[1]], lb=Math.hypot(...bis)
    const centre:[number,number]=[p[0]+bis[0]/lb*radius/Math.sin(angle/2),p[1]+bis[1]/lb*radius/Math.sin(angle/2)]
    const a0=Math.atan2(t0[1]-centre[1],t0[0]-centre[0]), a1=Math.atan2(t1[1]-centre[1],t1[0]-centre[0])
    let d=a1-a0
    while (d>Math.PI) d-=2*Math.PI
    while (d<-Math.PI) d+=2*Math.PI
    const n=Math.max(2,Math.ceil(Math.abs(d)/.12))
    for (let k=0;k<=n;k++) out.push([centre[0]+radius*Math.cos(a0+d*k/n),centre[1]+radius*Math.sin(a0+d*k/n)])
  }
  out.push(points.at(-1)!)
  return table(out)
}
