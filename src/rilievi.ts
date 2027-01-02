import * as THREE from 'three'
import type { Sector, Vec } from './buildings.ts'
import type { Point } from './geo.ts'
import { FRAME_COLORS, PIETRA, unpack } from './prospetto.ts'
import { aperture, attributiAperture, pareteForata, type Apertura, type AperturaShader, type MisureCampata } from './prospettoAperture.ts'

export const distanzaRilievi=(mobile:boolean)=>mobile?70:115
const frames=FRAME_COLORS.map(hex=>new THREE.Color(hex)), metal=new THREE.Color('#514d47')
const threshold=new THREE.Color('#b6a78e')
type Code=[number,number,number,number]
type Bay={origin:Vec,along:Point,normal:Point,width:number,bottom:number,top:number,code:Code,color:THREE.Color,misure?:MisureCampata}
type Vertex=[u:number,v:number,depth:number]

class Surface {
  positions:number[]=[]
  colors:number[]=[]
  uv:number[]=[]
  bay:number[]=[]
  setback:number[]=[]
  indices:number[]=[]

  face(b:Bay,corners:Vertex[],reverse:boolean,code?:Code,opening?:AperturaShader) {
    const {origin:[x,y,z],along:[dx,dz],normal:[nx,nz],color}=b
    const first=this.positions.length/3, {r,g,b:blue}=color
    for (const [u,v,d] of corners) {
      this.positions.push(x+u*dx+d*nx,y+v,z+u*dz+d*nz)
      this.colors.push(r,g,blue)
      if (code) {
        this.uv.push(u,v)
        this.bay.push(...code)
        this.setback.push(Math.max(0,-d))
      }
    }
    if (code && opening) this.measured.push([first,corners.length,opening])
    for (let i=2;i<corners.length;i++) this.indices.push(first,first+(reverse?i:i-1),first+(reverse?i-1:i))
  }

  measured: [number,number,AperturaShader][]=[]

  geometry() {
    const geometry=new THREE.BufferGeometry()
    for (const [name,numbers,size] of [['position',this.positions,3],['color',this.colors,3],['uv',this.uv,2],
      ['bay',this.bay,4],['setback',this.setback,1]] as const) {
      if (numbers.length) geometry.setAttribute(name,new THREE.Float32BufferAttribute(numbers,size))
    }
    if (this.measured.length) attributiAperture(geometry,this.measured)
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    return geometry
  }
}

function contour({left,right,bottom,head,rise}:Apertura,inset:number,depth:number):Vertex[] {
  const lo=left+inset, hi=right-inset, y=bottom+inset, top=head-inset
  if (!rise) return [[lo,y,depth],[hi,y,depth],[hi,top,depth],[lo,top,depth]]
  const mid=(left+right)*.5, radius=(hi-lo)*.5, arch=rise-inset, spring=top-arch
  const points:Vertex[]=[[lo,y,depth],[hi,y,depth]]
  for (let i=0;i<=10;i++) {
    const angle=Math.PI*i/10
    points.push([mid+radius*Math.cos(angle),spring+arch*Math.sin(angle),depth])
  }
  return points
}

function quads(x0:number,x1:number,y0:number,y1:number,d=0):Vertex[] {
  return [[x0,y0,d],[x1,y0,d],[x1,y1,d],[x0,y1,d]]
}

function model(b:Bay,wall:Surface,trim:Surface) {
  const m=unpack(b.code), {width,bottom,top,code,misure}=b, {flip}=m
  const jamb={...b,color:b.color.clone().multiplyScalar(.78)}
  const stone={...b,color:m.material&2?new THREE.Color(PIETRA):b.color.clone().multiplyScalar(1.05).addScalar(.035)}
  const style=misure && {skip:misure.skip}
  const rect=(x0:number,x1:number,y0:number,y1:number,opening=style)=>{
    if (x1>x0 && y1>y0+.001) wall.face(b,quads(x0,x1,y0,y1),flip,code,opening)
  }
  const finish=(a:Apertura,opening:AperturaShader|undefined=style)=>{
    const {left,right,head,depth,rise,sill}=a, low=a.bottom
    const edge=contour(a,0,0), liner=contour(a,0,-depth), frame=a.frame?Math.min(.052,(right-left)*.12):0
    const pane=frame?contour(a,frame,opening?.misura?-depth:-depth-.022):liner
    const frameBay=frame?{...b,color:low<0 && m.ground!=='W'?metal:frames[m.frame]}:b
    for (let i=0;i<edge.length;i++) {
      const j=(i+1)%edge.length
      if (depth) trim.face(jamb,[edge[i],edge[j],liner[j],liner[i]],flip)
      if (frame) trim.face(frameBay,[liner[i],liner[j],pane[j],pane[i]],flip)
      if (rise && i>=2 && j>=3) {
        const [u,v]=edge[i], [s,t]=edge[j]
        // Fill above the curved head, between the same vertices as the reveal.
        const cap:Vertex[]=[[s,t,0],[u,v,0],[u,head,0],[s,head,0]]
        if (head-v<.0001) cap.splice(2,1)
        if (head-t<.0001) cap.pop()
        wall.face(b,cap,flip,code,opening)
      }
    }
    wall.face(b,pane,flip,code,opening)
    if (sill) {
      const l=Math.max(0,left-sill), r=Math.min(width,right+sill), top=low+.001, base=top-.057
      const ledge=low<0?{...b,color:threshold.clone().lerp(b.color,.26)}:stone
      trim.face(ledge,quads(l,r,base,top,sill),flip)
      trim.face(ledge,[[l,top,0],[l,top,sill],[r,top,sill],[r,top,0]],flip)
      trim.face(ledge,[[l,base,0],[r,base,0],[r,base,sill],[l,base,sill]],flip)
      trim.face(ledge,[[l,base,0],[l,base,sill],[l,top,sill],[l,top,0]],flip)
      trim.face(ledge,[[r,base,sill],[r,base,0],[r,top,0],[r,top,sill]],flip)
    }
  }
  let at=bottom
  const generated=aperture(m).filter(({left,right,head,bottom:low,rise})=>
    left>=.015 && right<=width-.015 && head<=top-.005 && right-left>=.22 && head-low>=.24 && (!rise || head-low>=rise+.05))
  if (misure) {
    const estimates=generated.filter(a=>a.bottom>=bottom && (a.floor===undefined || !(misure.skip&(1<<a.floor))))
    const contorni=Array.from(misure.aperture.values(),a=>a.contorno)
    pareteForata(width,bottom,top,[...estimates,...contorni],rect)
    for (const a of estimates) finish(a)
    for (const [piano,a] of misure.aperture) {
      const opening={skip:misure.skip,piano,misura:a}, c=a.contorno
      rect(c.left,c.right,c.bottom,a.bottom,opening)
      rect(c.left,a.left,a.bottom,a.head,opening)
      rect(a.right,c.right,a.bottom,a.head,opening)
      rect(c.left,c.right,a.head,c.head,opening)
      finish(a,opening)
    }
    return
  }
  for (const a of generated) {
    const {left,right,head,bottom:low}=a
    if (low<at-.001) continue
    rect(0,width,at,low)
    rect(0,left,low,head)
    rect(right,width,low,head)
    at=head
    finish(a)
  }
  rect(0,width,at,top)
}

/** Build the perforated walls and their fittings from the planar bays of the sector. */
export function rilievi({positions:p,uv,colors,bay,misure}:Sector['prospetti']) {
  const wall=new Surface(), trim=new Surface()
  // Both triangles start at the foot. The other two corners of the first triangle are at the far end of the bay.
  for (let v=0;v<p.length/3;v+=6) {
    const i=3*v, a=2*v, code=bay.slice(4*v,4*v+4) as Code, bottom=uv[a+1]
    const firstAtFoot=uv[a+3]===bottom, foot=firstAtFoot?v+1:v+2, head=firstAtFoot?v+2:v+1
    const dx=p[foot*3]-p[i], dz=p[foot*3+2]-p[i+2], len=Math.hypot(dx,dz), flip=(code[3]>>20)&1
    const along:Point=[dx/len,dz/len], normal:Point=flip?[along[1],-along[0]]:[-along[1],along[0]]
    model({origin:[p[i],p[i+1]-bottom,p[i+2]],along,normal,width:uv[foot*2],bottom,top:uv[head*2+1],code,misure:misure?.get(v),
      color:new THREE.Color(colors[i],colors[i+1],colors[i+2])},wall,trim)
  }
  if (trim.indices.length) return [wall.geometry(),trim.geometry()] as const
}
