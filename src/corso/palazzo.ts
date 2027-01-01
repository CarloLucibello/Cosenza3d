import * as THREE from 'three'
import { box, down, makeBatch, outline, quad, signedArea, tileUV, tri, up, type Batch, type Vec } from '../buildings.ts'
import { dist, random, type Ground, type Obstacle, type Point } from '../geo.ts'
import { litOrder, litPanes, surface, weather } from '../materials.ts'
import { poster } from '../places/ovest/insegne.ts'
import { freeAfterUpload } from '../telefono.ts'
import { lift, planeAt, planeHeight, roofBreaks, roofPlanes, roofTriangles, type Plane } from '../roofs.ts'
import type { Block, Look, Palazzo, Row, Side } from './types.ts'
import { localPhoto } from '../places/foto.ts'
import { bilottiWall } from './bilotti-ovest.ts'
import { cladding, kennedyWall, loggia, signboard } from './kennedy.ts'
import { porfidoArcade, porfidoPiers, porfidoWall } from './porfido.ts'
import { LETTERS, SIGNS, STOCK, WINDOWS, corners, region, vetrine } from './vetrine.ts'

// `panels` are the walls around the openings, which only the nearer half of the range draws; `shell` and `panes` are what stands for them from afar.
type Skin=Record<'walls'|'panels'|'shell'|'panes'|'brick'|'clad'|'details'|'glass'|'roofs'|'rails'|'voids'|'kennedy'|'bilotti'|'vetrine',Batch>
export type Front={ points:Point[], normals:Point[], at:number[], length:number, side:Side, look:Look, plain:boolean, yard:boolean, left?:Point, right?:Point }
export type Opening={ from:number, to:number, low:number, high:number, kind:string, roller?:number, margin?:number }

const paint=new Map<string,THREE.Color>()
// The light and the grading of the scene deepen saturated colours, so photo colours are softened first.
const hex=(value:string)=>{
  if (!paint.has(value)) {
    const c=new THREE.Color(value), grey=c.r*.3+c.g*.59+c.b*.11
    paint.set(value,c.lerp(new THREE.Color(grey,grey,grey),.24).multiplyScalar(1.12))
  }
  return paint.get(value)!
}
const shade=(color:THREE.Color,by:number)=>color.clone().multiplyScalar(by)
// A measure in metres: anything that is not a finite number from zero up leaves the usual value.
const measure=(value:number|undefined,usual:number)=>value!==undefined && Number.isFinite(value) && value>=0?value:usual
const signs=['#2b2d30','#f0ece3','#25382f','#5b2328','#d8cfbd','#1f2f49','#3b3632','#e9e6e0','#8c1f22']
const panes=['#2c3840','#39474d','#4b5d66','#27302f','#5d727d','#333537']
const wood=['#5a4030','#3e322a','#6b4c36','#2f3a35']
const windowColors=(rand:()=>number)=>({
  frame:rand()<.5?'#e7e3da':rand()<.6?'#6b4c36':'#4a4c4d',
  pane:panes[Math.floor(rand()*panes.length)],
})
const railRow={iron:0,bars:1,stone:2,glass:3} as const
export const rise=(p:Palazzo)=>p.heights?.reduce((sum,h)=>sum+h,0) ?? p.floors*p.floor
const cuts=(length:number,n:number,widths?:number[])=>{
  if (widths?.length!==n) return Array.from({length:n+1},(_,i)=>length*i/n)
  const total=widths.reduce((sum,w)=>sum+w,0), at=[0]
  for (const w of widths) at.push(at.at(-1)!+length*w/total)
  return at
}

function seed(text:string) {
  let state=2166136261
  for (let i=0;i<text.length;i++) state=Math.imul(state^text.charCodeAt(i),16777619)
  return random(state)
}

function contains([x,z]:Point,ring:Point[]) {
  let hit=false
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [a,b]=ring[j], [c,d]=ring[i]
    if ((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) hit=!hit
  }
  return hit
}

// Fronts run from left to right as seen from the street. Gentle bends stay in one front.
function fronts(p:Palazzo,ring:Point[],hole:boolean,others:Point[][]):Front[] {
  const walls=outline(ring,hole,[]), n=walls.length, result:Front[]=[]
  const touching=walls.map(({a,b,normal})=>[.2,.5,.8].filter(t=>{
    const q:Point=[a[0]+(b[0]-a[0])*t+normal[0]*.4,a[1]+(b[1]-a[1])*t+normal[1]*.4]
    return others.some(r=>contains(q,r))
  }).length>=2)
  const spec=(i:number)=>hole?undefined:p.sides?.[i]
  const bend=(i:number,j:number)=>walls[i].normal[0]*walls[j].normal[0]+walls[i].normal[1]*walls[j].normal[1]
  const taken=new Array(n).fill(false)
  const order=[...walls.keys()].sort((i,j)=>Number(!!spec(j))-Number(!!spec(i)))
  for (const i of order) {
    if (taken[i]) continue
    const side=spec(i) ?? {}
    let count=side.run ?? 1
    if (!spec(i)) {
      const joins=(k:number,l:number)=>!taken[l] && !spec(l) && touching[k]===touching[l] && bend(k,l)>.9
      let first=i
      for (let k=0;k<n-1 && joins(first,(first+n-1)%n);k++) first=(first+n-1)%n
      while (count<n && joins((first+count-1)%n,(first+count)%n)) count++
      if (first!==i) { order.push(first); if (order.length<4*n) continue }
    }
    const list=Array.from({length:Math.min(count,n)},(_,k)=>walls[(i+k)%n])
    for (let k=0;k<list.length;k++) taken[(i+k)%n]=true
    const {a,b,normal}=list[0]
    const forward=(b[0]-a[0])*normal[1]-(b[1]-a[1])*normal[0]>0
    let points=[list[0].a,...list.map(w=>w.b)], normals=list.map(w=>w.normal)
    if (!forward) { points=points.reverse(); normals=normals.reverse() }
    const at=[0]
    for (let k=1;k<points.length;k++) at.push(at[k-1]+dist(points[k-1],points[k]))
    const yard=hole || !!side.rear, simple=yard?{trim:undefined,shutters:null,hood:false,quoins:undefined,pilasters:undefined,bands:false}:{}
    result.push({points,normals,at,length:at.at(-1)!,side,look:{...p.look,...simple,...side},plain:!!side.blank || touching[i] || at.at(-1)!<1.6,yard})
  }
  const continuous=result.filter(f=>!f.plain && f.look.bands==='continuous')
  for (const f of continuous) {
    f.left=continuous.find(g=>g.points.at(-1)===f.points[0])?.normals.at(-1)
    f.right=continuous.find(g=>g.points[0]===f.points.at(-1))?.normals[0]
  }
  return result
}

/** Painted shop windows, signs, awnings and stone ground floors for a shopping street. `lamps` are wall lamps that no awning may cross. */
export type Street={ signs?:boolean, stone?:boolean, lamps?:number[][], firstShop?:number }
const white=new THREE.Color(1,1,1), cloths=['#cfc0a2','#ded3ba','#5d4030','#cfc0a2','#7a2a2e','#e4dcc8','#35503f']

export class Mason {
  skin:Skin={walls:makeBatch(),panels:makeBatch(),shell:makeBatch(),panes:makeBatch(),brick:makeBatch(),clad:makeBatch(),details:makeBatch(),glass:makeBatch(),roofs:makeBatch(),rails:makeBatch(),voids:makeBatch(),kennedy:makeBatch(),bilotti:makeBatch(),vetrine:makeBatch()}
  signs=new THREE.Group()
  shops=new Map<string,number>()
  finish?:THREE.Mesh
  detail:boolean
  street?:Street
  shopOffset:number
  constructor(detail:boolean,street?:Street) { this.detail=detail; this.street=street; this.shopOffset=street?.firstShop ?? 0 }

  piece({at}:Front,s:number) { return Math.max(0,Math.min(at.length-2,at.findIndex((v,i)=>i>0 && v>=s-1e-6)-1)) }
  point(f:Front,s:number,y:number,out:number,k?:number,join=false):Vec {
    const {points,normals,at}=f
    k??=this.piece(f,s)
    const t=(s-at[k])/(at[k+1]-at[k] || 1), [a,b]=[points[k],points[k+1]]
    let offset=normals[k]
    if (join && out && t<1e-6 && k>0) offset=this.miter(normals[k-1],normals[k])
    else if (join && out && t>1-1e-6 && k<normals.length-1) offset=this.miter(normals[k],normals[k+1])
    else if (join && out && t<1e-6 && f.left) offset=this.miter(f.left,offset)
    else if (join && out && t>1-1e-6 && f.right) offset=this.miter(offset,f.right)
    return [a[0]+(b[0]-a[0])*t+offset[0]*out,y,a[1]+(b[1]-a[1])*t+offset[1]*out]
  }
  miter(a:Point,b:Point):Point {
    const length=Math.hypot(a[0]+b[0],a[1]+b[1])
    if (length<1e-6) return a
    const x=(a[0]+b[0])/length, z=(a[1]+b[1])/length
    const scale=Math.min(4,1/Math.max(.25,x*a[0]+z*a[1]))
    return [x*scale,z*scale]
  }
  /** Calls `draw` for every flat piece of the front between two abscissas. */
  pieces(f:Front,from:number,to:number,draw:(a:number,b:number,k:number,facing:Vec)=>void) {
    for (let k=0;k<f.normals.length;k++) {
      const a=Math.max(from,f.at[k]), b=Math.min(to,f.at[k+1])
      if (b-a>.004) draw(a,b,k,[f.normals[k][0],0,f.normals[k][1]])
    }
  }
  panel(batch:Batch,f:Front,from:number,to:number,low:number,high:number,out:number,color:THREE.Color,foot=1,join=false) {
    if (high-low<.004) return
    this.pieces(f,from,to,(a,b,k,facing)=>{
      const start=batch.colors.length
      quad(batch,this.point(f,a,low,out,k,join),this.point(f,b,low,out,k,join),this.point(f,b,high,out,k,join),this.point(f,a,high,out,k,join),color,facing)
      if (foot<1) for (let i=start;i<batch.colors.length;i+=3) if (batch.positions[i+1]<low+.01) for (let j=0;j<3;j++) batch.colors[i+j]*=foot
    })
  }
  /** A picture of the shopping street, laid from left to right across the front. */
  picture(f:Front,from:number,to:number,low:number,high:number,out:number,kind:'window'|'sign',index:number,tint=white) {
    this.pieces(f,from,to,(a,b,k,facing)=>{
      const uv=corners(region(kind,index),(a-from)/(to-from),(b-from)/(to-from)), p=[this.point(f,a,low,out,k),this.point(f,b,low,out,k),this.point(f,b,high,out,k),this.point(f,a,high,out,k)]
      tri(this.skin.vetrine,[p[0],p[1],p[2]],tint,facing,[uv[0],uv[1],uv[2]])
      tri(this.skin.vetrine,[p[0],p[2],p[3]],tint,facing,[uv[0],uv[2],uv[3]])
    })
  }
  /** Awning on arms with a scalloped valance: cloth, underside, sides open. */
  awning(f:Front,from:number,to:number,y:number,color:THREE.Color,out=1.35,drop=.62) {
    const {details}=this.skin, hem=.22
    this.pieces(f,from,to,(a,b,k,facing)=>{
      const p=this.point(f,a,y,.08,k), q=this.point(f,b,y,.08,k), r=this.point(f,b,y-drop,out,k), t=this.point(f,a,y-drop,out,k)
      quad(details,p,q,r,t,color,up)
      const n=this.detail?Math.max(1,Math.round((b-a)/.28)):0
      if (!n) { quad(details,t,r,[r[0],r[1]-hem,r[2]],[t[0],t[1]-hem,t[2]],shade(color,.9),facing); return }
      for (let i=0;i<n;i++) {
        const u=this.point(f,a+(b-a)*i/n,y-drop,out,k), v=this.point(f,a+(b-a)*(i+1)/n,y-drop,out,k), m=[(u[0]+v[0])/2,y-drop-hem,(u[2]+v[2])/2] as Vec, low=(w:Vec):Vec=>[w[0],w[1]-hem*.62,w[2]]
        quad(details,u,v,low(v),low(u),shade(color,.92),facing)
        tri(details,[low(u),low(v),m],shade(color,.92),facing)
      }
    })
    if (this.detail) for (const s of [from+.12,to-.12]) {
      const [x,,z]=this.point(f,s,0,.06), [u,,v]=this.point(f,s,0,out-.04), n=f.normals[this.piece(f,s)]
      quad(details,[x,y-.75,z],[x,y-.69,z],[u,y-drop-.02,v],[u,y-drop-.08,v],hex('#6d6b66'),[n[1],0,-n[0]])
    }
  }
  /** The same awning rolled up on its tube, with the valance hanging. */
  rolled(f:Front,from:number,to:number,y:number,color:THREE.Color) {
    this.slab(f,from,to,y-.16,y,.34,hex('#dcdad3'))
    this.pieces(f,from,to,(a,b,k,facing)=>quad(this.skin.details,this.point(f,a,y-.5,.33,k),this.point(f,b,y-.5,.33,k),this.point(f,b,y-.14,.33,k),this.point(f,a,y-.14,.33,k),color,facing))
    for (const s of [from+.12,to-.12]) this.slab(f,s-.04,s+.04,y-.13,y-.03,.22,hex('#6d6b66'))
  }
  /** Horizontal strip between two distances from the wall. */
  shelf(f:Front,from:number,to:number,y:number,near:number,far:number,color:THREE.Color,facing=up,batch=this.skin.details,join=false) {
    this.pieces(f,from,to,(a,b,k)=>quad(batch,this.point(f,a,y,near,k,join),this.point(f,b,y,near,k,join),this.point(f,b,y,far,k,join),this.point(f,a,y,far,k,join),color,facing))
  }
  /** Vertical face across the front, looking towards `sign` along it. */
  cheek(f:Front,s:number,low:number,high:number,near:number,far:number,color:THREE.Color,sign:number,batch=this.skin.details) {
    const n=f.normals[this.piece(f,s)]
    quad(batch,this.point(f,s,low,near),this.point(f,s,low,far),this.point(f,s,high,far),this.point(f,s,high,near),color,[-n[1]*-sign,0,n[0]*-sign])
  }
  slab(f:Front,from:number,to:number,low:number,high:number,out:number,color:THREE.Color,ends=true,join=false) {
    this.panel(this.skin.details,f,from,to,low,high,out,color,1,join)
    this.shelf(f,from,to,high,0,out,color,up,this.skin.details,join)
    this.shelf(f,from,to,low,0,out,color,down,this.skin.details,join)
    if (ends) { this.cheek(f,from,low,high,0,out,color,-1); this.cheek(f,to,low,high,0,out,color,1) }
  }

  railing(f:Front,from:number,to:number,y:number,out:number,look:Look,ends=true,join=false) {
    const kind=look.rail ?? 'bars', color=hex(look.railColor ?? (kind==='stone'?'#e6dcc8':kind==='solid'?look.wall:kind==='glass'?'#a9c4c9':'#34322f'))
    const top=y+1, foot=y+(kind==='solid'?1:look.railBase?.height ?? 0), open=kind!=='solid' && look.railBase?.ends, bottom=open?y:foot, {details,rails}=this.skin
    if (foot>y) {
      const base=kind==='solid'?color:hex(look.railBase!.color)
      if (open) for (const [a,b] of [[from,from+.12],[to-.12,to]]) this.slab(f,a,b,y-.05,foot,out,base,true,join)
      else {
        this.panel(details,f,from,to,y-.05,bottom,out,base,1,join)
        this.panel(details,f,from,to,y,bottom,out-.1,shade(base,.86),1,join)
        this.shelf(f,from,to,bottom,out-.1,out,base,up,details,join)
        if (ends) for (const [s,sign] of [[from,-1],[to,1]]) this.cheek(f,s,y-.05,bottom,0,out,base,sign)
      }
    }
    if (kind==='solid') return
    if (kind==='horizontal') {
      const bars=Math.ceil((top-bottom)/.23)
      for (let i=0;i<bars;i++) {
        const h=top-i*(top-bottom)/bars
        this.panel(details,f,from,to,h-.042,h,out,color,1,join)
        if (ends) for (const [s,sign] of [[from,-1],[to,1]]) this.cheek(f,s,h-.042,h,0,out,color,sign)
      }
      this.pieces(f,from,to,(a,b,k,facing)=>{
        // At a corner, space the uprights along the outer edge of the slab.
        const p=this.point(f,a,bottom,out,k,join), q=this.point(f,b,bottom,out,k,join)
        const dx=q[0]-p[0], dz=q[2]-p[2], length=Math.hypot(dx,dz), count=Math.ceil(length/1.35)
        const at=(d:number,y:number):Vec=>[p[0]+dx*d/length,y,p[2]+dz*d/length]
        for (let i=0;i<=count;i++) {
          const s=length*i/count, l=Math.max(0,s-.025), r=Math.min(length,s+.025)
          quad(details,at(l,bottom),at(r,bottom),at(r,top),at(l,top),color,facing)
        }
      })
      return
    }
    const row=railRow[kind], v0=(3-row)/4+.012, v1=(4-row)/4-.012
    const sheet=(a:Vec,b:Vec,length:number,facing:Vec)=>{
      const c:Vec=[b[0],top,b[2]], d:Vec=[a[0],top,a[2]], uv:Point[]=[[0,v0],[length,v0],[length,v1],[0,v1]]
      tri(rails,[a,b,c],color,facing,[uv[0],uv[1],uv[2]])
      tri(rails,[a,c,d],color,facing,[uv[0],uv[2],uv[3]])
    }
    this.pieces(f,from,to,(a,b,k,facing)=>sheet(this.point(f,a,bottom,out,k,join),this.point(f,b,bottom,out,k,join),b-a,facing))
    if (ends && out>.3) for (const s of [from,to]) sheet(this.point(f,s,foot,0),this.point(f,s,foot,out),out,[f.normals[0][1],0,-f.normals[0][0]])
    if (this.detail) {
      const thick=kind==='stone'?.16:.05
      this.panel(details,f,from,to,top-(kind==='stone'?.1:.02),top+.03,out+thick/2,color,1,join)
      this.shelf(f,from,to,top+.03,out-thick/2,out+thick/2,color,up,details,join)
    }
  }

  window(f:Front,o:Opening,look:Look,rand:()=>number,wall:THREE.Color) {
    const {details,glass}=this.skin, trim=hex(look.trim ?? '#e9e2d4'), depth=this.detail?measure(look.reveal,.17):.03
    const {from,to,low,high,kind}=o, w=to-from, french=low<o.high-2.05 && kind!=='S' && !look.paneRows
    if (this.detail) {
      const side=shade(wall,.9)
      this.cheek(f,from,low,high,-depth,0,side,1); this.cheek(f,to,low,high,-depth,0,side,-1)
      this.shelf(f,from,to,high,-depth,0,side,down); this.shelf(f,from,to,low,-depth,0,trim)
    }
    const colors=windowColors(rand), frame=hex(look.frames ?? colors.frame), pane=hex(look.glass ?? colors.pane)
    this.panel(details,f,from,to,low,high,-depth,frame)
    const leaves=kind==='S'?Math.max(2,Math.round(w/1.1)):f.side.fittings && this.detail?3:w>.95?2:1
    for (let i=0;i<leaves;i++) this.panel(glass,f,from+w*i/leaves+.05,from+w*(i+1)/leaves-.05,low+(french?(look.frames?.72:.12):.06),high-.06,-depth+.012,pane)
    if (this.detail && look.paneRows) for (let i=1;i<look.paneRows;i++) {
      const y=low+(high-low)*i/look.paneRows
      this.panel(details,f,from,to,y-.018,y+.018,-depth+.02,frame)
    }
    const arched=kind==='A' || kind==='Z' || kind==='Y'
    if (arched) {
      const middle=(from+to)/2, r=w/2, y=high
      const arc=(q:number,t:number):Vec=>this.point(f,middle+Math.cos(t)*q,y+Math.sin(t)*q,q>r?.05:.035)
      const facing:Vec=[f.normals[0][0],0,f.normals[0][1]]
      for (let i=0;i<8;i++) {
        const a=Math.PI*i/8, b=Math.PI*(i+1)/8
        tri(details,[this.point(f,middle,y,.035),arc(r,a),arc(r,b)],pane,facing)
        quad(details,arc(r+.01,a),arc(r+.01,b),arc(r+.17,b),arc(r+.17,a),trim,facing)
      }
    }
    if (look.shutters && kind!=='S') {
      const color=hex(look.shutters), half=w*.52
      const closed=rand()<.3
      if ((o.roller===undefined?closed:o.roller>=.5) && !arched) {
        this.panel(details,f,from-.02,to+.02,low+.02,high,.03,color)
        if (this.detail && look.shutterPanels) {
          const mid=(from+to)/2, bar=low+(high-low)*.47
          this.panel(details,f,mid-.014,mid+.014,low+.02,high,.05,shade(color,.45))
          for (const a of [from,mid]) for (const [y,z] of [[low+.12,bar-.055],[bar+.055,high-.09]])
            this.panel(details,f,a+.065,a+w/2-.065,y,z,.05,shade(color,.65))
        }
      } else for (const [a,b] of [[from-half-.03,from-.03],[to+.03,to+half+.03]]) if (a>0 && b<f.length) {
        this.panel(details,f,a,b,low+.02,high,.055,color)
        if (this.detail) this.panel(details,f,a+.06,b-.06,low+.12,high-.1,.062,shade(color,.72))
      }
    } else if (!arched) {
      const drop=rand()
      const lowered=o.roller ?? (drop>.35?(drop>.86?.97:(drop-.3)*.95):0)
      if (lowered>0) this.panel(details,f,from+.03,to-.03,high-(high-low)*lowered,high,-depth+.03,hex(look.blind ?? '#cfc6b2'))
    }
    if (look.trim && this.detail && kind!=='S' && !f.side.fittings) {
      for (const [a,b] of [[from-.15,from],[to,to+.15]]) this.panel(details,f,a,b,low,high,.045,trim)
      if (!arched) this.panel(details,f,from-.15,to+.15,high,high+.16,.045,trim)
    }
    if (look.hood && !arched) this.slab(f,from-.26,to+.26,high+.24,high+.38,.2,trim)
    if (!french) this.slab(f,from-.12,to+.12,low-.1,low,.1,trim,false)
  }

  // The ground can rise towards either jamb and into the recess behind the street line.
  grade(f:Front,from:number,to:number,ground:Ground) {
    let highest=-Infinity
    const n=Math.max(2,Math.ceil((to-from)/.35))
    for (let i=0;i<=n;i++) for (const out of [-.38,0,.3]) {
      const [x,,z]=this.point(f,from+(to-from)*i/n,0,out)
      highest=Math.max(highest,ground(x,z))
    }
    return highest
  }

  arcade(f:Front,row:Row,low:number,high:number,ground:Ground,look:Look,rand:()=>number,cladding:THREE.Color,bottom:number) {
    const {details,glass}=this.skin, n=row.length, at=cuts(f.length,n,f.side.shopWidths)
    const trim=hex(look.trim ?? '#e9e2d4'), steps=this.detail?16:8
    const openings:Opening[]=[]
    ;[...row].forEach((kind,i)=>{
      if (kind==='.') return
      const bay=at[i+1]-at[i], middle=(at[i]+at[i+1])/2
      const usual=kind==='S'?Math.min(bay*.84,bay-.5):kind==='O'?Math.max(1,bay-(look.pier ?? .55)):kind==='A'?Math.min(2.6,bay*.7):kind==='Q'?Math.min(2.3,bay*.8):kind==='G' || kind==='H'?Math.min(3,bay*.78):kind==='P'?Math.min(1.7,bay*.6):kind==='F'?Math.min(1.7,bay*.55):Math.min(1.2,bay*.45)
      const measured=f.side.shopOpenings?.[i], wide=measured!==undefined && measured>0 && Number.isFinite(measured)?Math.min(measured,bay-.24):usual
      const from=middle-wide/2, to=middle+wide/2, [x,,z]=this.point(f,middle,0,.8)
      const foot=this.street?Math.max(ground(x,z),this.grade(f,from,to,ground)+.04):Math.max(low+.6,ground(x,z),this.grade(f,from,to,ground)+.04)
      const head=Math.min(high-(kind==='F'?.85:.55),foot+(kind==='O'?Math.max(4.2,look.front ?? 0):kind==='P'?3:kind==='W'?2.7:kind==='F'?look.portal ?? 2.65:kind==='Q'?(look.front ?? 3.15)+.5:look.front ?? 3.15))-(kind==='A' || kind==='Q'?wide/2*.55:0)
      openings.push({from,to,low:kind==='W'?foot+1:foot,high:head,kind,margin:(bay-wide)/2})
    })
    // Along a sloping street the lintels stay level, the thresholds follow the paving.
    if (this.street) for (const kinds of ['SOG','AQ']) { const row=openings.filter(o=>kinds.includes(o.kind)), top=Math.min(high-.55,Math.max(...row.map(o=>o.high))); for (const o of row) o.high=top }
    let s=0
    const rustic=(a:number,b:number,y0:number,y1:number)=>{
      if (look.rustic && this.detail && b-a>.3) for (let y=Math.ceil(y0/.52)*.52;y<y1-.1;y+=.52) if (y>low) this.panel(details,f,a,b,y,y+.035,.012,shade(cladding,.62))
    }
    // Pale greys and creams are stone, stronger tints are painted plaster.
    const stone=this.detail && this.street && this.street.stone!==false && !f.yard && look.base && (look.rustic || cladding.getHSL({h:0,s:0,l:0},THREE.SRGBColorSpace).s<.45)
    const panels=look.brick?this.skin.brick:stone?this.skin.clad:this.skin.panels
    const plinth=(a:number,b:number)=>{
      if (!this.street || !this.detail || f.yard || b-a<.05) return
      const tone=cladding.clone().lerp(hex('#6f6c66'),.55), n=Math.ceil((b-a)/3), h=.36
      for (let i=0;i<n;i++) this.pieces(f,a+(b-a)*i/n,a+(b-a)*(i+1)/n,(p,q,k,facing)=>{
        const at=(s:number,up:number,out:number):Vec=>{ const [x,,z]=this.point(f,s,0,.05,k); return this.point(f,s,ground(x,z)+up,out,k) }
        quad(details,at(p,-.3,.04),at(q,-.3,.04),at(q,h,.04),at(p,h,.04),tone,facing)
        quad(details,at(p,h,.04),at(q,h,.04),at(q,h+.02,0),at(p,h+.02,0),tone,up)
      })
    }
    const shopFinish=(o:Opening)=>{
      const board=signs[Math.floor(rand()*signs.length)], tone=rand()<.6?'#2d2e30':'#c9c7c0'
      const inside=rand()<.35?'#8d8169':panes[Math.floor(rand()*panes.length)]
      const sign=o.kind==='S' && rand()<.8 && look.boards!==false && (!f.side.fascia || o.to<=(f.side.fascia.start??0))
      const awning=o.kind==='S' && look.awning && rand()<.6?look.awning:undefined
      return {board,tone,inside,sign,awning}
    }
    for (const o of [...openings,null]) {
      const end=o?o.from:f.length
      if (end-s>.01) { this.panel(panels,f,s,end,bottom,high,0,cladding,.8); rustic(s,end,bottom,high-.3); plinth(s,end) }
      if (!o) break
      s=o.to
      if (o.high-o.low<(o.kind==='W'?.55:1.55)) {
        this.panel(panels,f,o.from,o.to,bottom,high,0,cladding,.8)
        // Keep the frame, blind and door choices downstream stable when the hillside hides an opening.
        if (o.kind==='W') { windowColors(rand); rand() }
        if (o.kind==='P') rand()
        if ('ASO'.includes(o.kind)) shopFinish(o)
        continue
      }
      this.panel(panels,f,o.from,o.to,bottom,o.low,0,cladding,.8)
      this.panel(panels,f,o.from,o.to,o.high,high,0,cladding)
      if (o.kind==='W') plinth(o.from,o.to)
      if (!look.brick) this.pane(f,o)
      if (o.kind==='W') { this.window(f,o,{...look,shutters:null,hood:false},rand,cladding); continue }
      const deep=o.kind==='O'?2.4:this.detail?.38:.05, side=shade(cladding,.8)
      this.cheek(f,o.from,o.low,o.high,-deep,0,side,1); this.cheek(f,o.to,o.low,o.high,-deep,0,side,-1)
      this.shelf(f,o.from,o.to,o.high,-deep,0,shade(cladding,.7),down)
      this.shelf(f,o.from,o.to,o.low+.02,-deep,0,shade(trim,.7))
      if (o.kind==='G' || o.kind==='H') {
        const gate=hex(look.gate ?? '#9a9b98')
        this.panel(details,f,o.from,o.to,o.low,o.high,-deep*.5,gate)
        if (this.detail) for (let y=o.low+.2;y<o.high-.1;y+=.2) this.panel(details,f,o.from,o.to,y,y+.03,-deep*.5+.008,shade(gate,.72))
        if (o.kind==='H') this.lunette(f,(o.from+o.to)/2,(o.to-o.from)*.52,o.high+.45,high-.35,hex(wood[0]),cladding)
        continue
      }
      if (o.kind==='F') { this.portal(f,o,deep,look); continue }
      if (o.kind==='P') {
        this.panel(details,f,o.from,o.to,o.low,o.high,-deep,hex(wood[Math.floor(rand()*wood.length)]))
        this.panel(glass,f,o.from+.12,o.to-.12,o.high-.62,o.high-.1,-deep+.02,hex(panes[0]))
        for (const [a,b] of [[o.from-.2,o.from],[o.to,o.to+.2]]) this.panel(details,f,a,b,o.low,o.high+.2,.06,trim)
        this.panel(details,f,o.from-.2,o.to+.2,o.high,o.high+.24,.06,trim)
        continue
      }
      if (o.kind==='Q') {
        const leaf=hex(look.gate?'#46301f':wood[0]), middle=(o.from+o.to)/2, r=(o.to-o.from)/2, facing:Vec=[f.normals[0][0],0,f.normals[0][1]]
        const arc=(q:number,t:number,out:number):Vec=>this.point(f,middle+Math.cos(t)*q,o.high+Math.sin(t)*q*.8,out)
        this.panel(details,f,o.from,o.to,o.low,o.high,-deep,leaf)
        if (this.detail) for (const s of [-.75,-.25,.25,.75]) for (let y=o.low+.25;y<o.high-.5;y+=.75) this.panel(details,f,middle+r*s-r*.18,middle+r*s+r*.18,y,y+.58,-deep+.015,shade(leaf,.8))
        this.panel(details,f,middle-.02,middle+.02,o.low,o.high,-deep+.02,shade(leaf,.5))
        for (let i=0;i<steps;i++) {
          const a=Math.PI*i/steps, b=Math.PI*(i+1)/steps
          tri(details,[this.point(f,middle,o.high,.02),arc(r,a,.02),arc(r,b,.02)],shade(leaf,.62),facing)
          quad(details,arc(r,a,.07),arc(r,b,.07),arc(r+.26,b,.07),arc(r+.26,a,.07),trim,facing)
        }
        for (const [a,b] of [[o.from-.26,o.from],[o.to,o.to+.26]]) this.panel(details,f,a,b,o.low,o.high,.07,trim)
        continue
      }
      const {board,tone,inside,sign,awning}=shopFinish(o), metal=hex(look.gate?'#2b2422':tone)
      if (this.street && !f.side.fittings) { this.shop(f,o,look,deep,high,openings,sign); if (o.kind!=='A') continue }
      else {
      this.panel(details,f,o.from,o.to,o.low,o.high,-deep,metal)
      const leaves=Math.max(1,Math.round((o.to-o.from)/1.25)), w=(o.to-o.from)/leaves
      const lit=hex(f.side.fittings==='kennedy' && o.to<f.length-1?o.from<4?'#958778':'#819197':look.gate?panes[3]:inside)
      for (let i=0;i<leaves;i++) this.panel(glass,f,o.from+i*w+.05,o.from+(i+1)*w-.05,o.low+.14,o.high-.08,-deep+.015,lit)
      }
      if (o.kind==='A') {
        const middle=(o.from+o.to)/2, r=(o.to-o.from)/2, facing:Vec=[f.normals[0][0],0,f.normals[0][1]]
        const arc=(q:number,t:number,out:number):Vec=>this.point(f,middle+Math.cos(t)*q,o.high+Math.sin(t)*q*.55,out)
        for (let i=0;i<steps;i++) {
          const a=Math.PI*i/steps, b=Math.PI*(i+1)/steps
          tri(details,[this.point(f,middle,o.high,.03),arc(r,a,.03),arc(r,b,.03)],hex(panes[1]),facing)
          quad(details,arc(r,a,.05),arc(r,b,.05),arc(r+.2,b,.05),arc(r+.2,a,.05),trim,facing)
        }
        continue
      }
      if (sign) this.panel(details,f,o.from,o.to,o.high+.02,Math.min(high-.12,o.high+.55),.07,hex(look.gate?signs[0]:board))
      if (awning) {
        const cloth=hex(awning), y=o.high+.08
        this.pieces(f,o.from,o.to,(a,b,k,facing)=>{
          const p=this.point(f,a,y,.08,k), q=this.point(f,b,y,.08,k), r=this.point(f,b,y-.62,1.35,k), t=this.point(f,a,y-.62,1.35,k)
          quad(details,p,q,r,t,cloth,up)
          quad(details,t,r,[r[0],r[1]-.22,r[2]],[t[0],t[1]-.22,t[2]],shade(cloth,.9),facing)
        })
      }
    }
  }

  /** Painted window, and above it a sign or an awning. Two or three openings in a row belong to one shop. */
  shop(f:Front,o:Opening,look:Look,deep:number,high:number,openings:Opening[],sign:boolean) {
    const {details}=this.skin, street=this.street!, fronts=openings.filter(q=>'ASO'.includes(q.kind)), i=fronts.indexOf(o)
    const [x0,z0]=f.points[0], own=(k:number)=>{ const r=random(Math.abs(Math.round(x0*13.7+z0*7.3))+k*101); r(); return r }
    const span=2+Math.floor(own(-1)()*2), shop=Math.floor(i/span), r=own(shop), first=Math.floor(r()*WINDOWS), style=r(), cloth=r()
    // Neighbouring shops never share a name.
    const key=x0+','+z0+':'+shop, turn=this.shops.get(key) ?? this.shops.size+this.shopOffset, name=f.side.trade ?? turn*7%SIGNS
    if (f.side.trade===undefined) this.shops.set(key,turn)
    const middle=(o.from+o.to)/2, [mx,,mz]=this.point(f,middle,0,.62)
    this.panel(details,f,o.from,o.to,o.low,o.high,-deep,hex('#4b4a47'))
    this.picture(f,o.from+.03,o.to-.03,o.low+.1,o.high-.03,-deep+.02,'window',style>.84?(first+(i%span)*7)%WINDOWS:STOCK[name][i%span%STOCK[name].length],shade(white,.94+.12*own(shop*9+i)()))
    if (o.kind==='A' || street.signs===false) { if (sign && o.kind!=='A') this.panel(details,f,o.from,o.to,o.high+.02,Math.min(high-.12,o.high+.55),.07,hex(signs[name%signs.length])); return }
    const bay=openings.indexOf(o), chosen=f.side.shopAwnings?.[bay], free=!street.lamps?.some(([x,z])=>Math.hypot(x-mx,z-mz)<(o.to-o.from)/2+.55)
    const color=chosen===undefined?(look.awning!==undefined && look.awning!==null && style<.5?look.awning:style<.24?cloths[Math.floor(cloth*cloths.length)]:null):chosen
    if (color && (free || chosen)) { if (f.side.shopAwningsRolled) this.rolled(f,o.from-.08,o.to+.08,o.high+.1,hex(color)); else this.awning(f,o.from-.08,o.to+.08,o.high+.1,hex(color)); return }
    const top=Math.min(high-.26,o.high+.56), low=o.high+.08
    if (style>.84 || top-low<.26 || look.boards===false) return
    const letters=name>=SIGNS-LETTERS
    if (letters && i%span) return
    const wide=Math.min(o.to-o.from,(top-low)*9), a=letters?middle-wide*.46:o.from, b=letters?middle+wide*.46:o.to
    if (!letters) { this.slab(f,a,b,low,top,.1,hex('#6f6a62')) }
    this.picture(f,a,b,low+(letters?.05:0),top,letters?.03:.106,'sign',name)
  }

  /** Segmental window between two heights, as over the shops of the old houses. */
  lunette(f:Front,middle:number,half:number,low:number,high:number,frame:THREE.Color,trim:THREE.Color) {
    if (high-low<.5) return
    const {details,glass}=this.skin, facing:Vec=[f.normals[0][0],0,f.normals[0][1]], n=10, straight=low+(high-low)*.35
    const arc=(k:number,q:number,out:number):Vec=>this.point(f,middle+Math.cos(Math.PI*k/n)*half*q,straight+Math.sin(Math.PI*k/n)*(high-straight)*q,out)
    this.panel(details,f,middle-half,middle+half,low,straight,.02,frame)
    for (let k=0;k<n;k++) {
      tri(details,[this.point(f,middle,straight,.02),arc(k,1,.02),arc(k+1,1,.02)],frame,facing)
      tri(glass,[this.point(f,middle,straight,.03),arc(k,.86,.03),arc(k+1,.86,.03)],hex(panes[0]),facing)
      quad(details,arc(k,1,.05),arc(k+1,1,.05),arc(k+1,1.12,.05),arc(k,1.12,.05),shade(trim,.9),facing)
    }
    for (const s of [-.45,0,.45]) this.panel(glass,f,middle+half*s-half*.18,middle+half*s+half*.18,low+.08,straight,.03,hex(panes[0]))
    for (const s of [-.66,-.23,.23,.66]) this.panel(details,f,middle+half*s-.03,middle+half*s+.03,low,straight+(high-straight)*Math.sqrt(1-s*s)*.9,.036,frame)
  }

  /** Rectangular opening with a set-back door of two glass leaves down to the ground, inside a wide flat surround that stands proud of the wall. */
  portal(f:Front,o:Opening,deep:number,look:Look) {
    const {details,glass}=this.skin, {from,to,low,high}=o, trim=hex(look.slabs ?? look.trim ?? '#e9e2d4'), frame=hex(look.frames ?? '#34373a')
    // The surround is narrower where the bay is, and thicker than the fascia (.055) that may run behind it.
    const proud=.08, side=Math.min(.26,Math.max(0,(o.margin ?? 0)-.02)), head=.3, edge=shade(trim,.88)
    this.panel(details,f,from-side,from,low,high+head,proud,trim)
    this.panel(details,f,to,to+side,low,high+head,proud,trim)
    this.panel(details,f,from,to,high,high+head,proud,trim)
    if (this.detail) {
      this.cheek(f,from-side,low,high+head,0,proud,edge,-1); this.cheek(f,to+side,low,high+head,0,proud,edge,1)
      this.shelf(f,from-side,to+side,high+head,0,proud,shade(trim,.94))
      this.cheek(f,from,low,high,0,proud,shade(trim,.8),1); this.cheek(f,to,low,high,0,proud,shade(trim,.8),-1)
      this.shelf(f,from,to,high,0,proud,shade(trim,.75),down)
    }
    this.panel(details,f,from,to,low,high,-deep,frame)
    const middle=(from+to)/2, rail=.05, pane=hex(look.glass ?? panes[1])
    for (const [a,b] of [[from+rail,middle-.02],[middle+.02,to-rail]]) this.panel(glass,f,a,b,low+.08,high-rail,-deep+.015,pane)
    if (this.detail && high-low>2.4) this.panel(details,f,from+rail,to-rail,low+2.05,low+2.09,-deep+.03,frame)
  }

  storey(f:Front,row:Row,low:number,high:number,look:Look,rand:()=>number,wall:THREE.Color,floor:number,ground:Ground,rollers?:Row,joints=false) {
    const photo=this.detail && f.side.cladding==='kennedy'
    const walls=photo?this.skin.voids:look.brick?this.skin.brick:this.skin.panels, n=row.length, bays:Opening[]=[]
    const breaks=cuts(f.length,n,f.side.bayWidths), at=(i:number)=>breaks[i]
    ;[...row].forEach((kind,i)=>{
      if (kind==='.' || kind===' ' || kind==='-') return
      const width=at(i+1)-at(i), middle=(at(i)+at(i+1))/2, french='DBCZY'.includes(kind)
      const usual=kind==='S'?width-.24:kind==='L'?width-.35:Math.min('AZY'.includes(kind)?1.15:1.25,width*.46)
      const measured=f.side.openingWidths?.[i]
      const wide=measured===undefined?usual:Math.min(measured,width-.24)
      const head=kind==='L'?high-.32:low+Math.min(high-low-.5,look.head ?? 2.5)-('AZY'.includes(kind)?.35:0)
      const roller=rollers?.[i]===undefined?undefined:Number(rollers[i])/9
      const from=middle-wide/2, to=middle+wide/2
      const sill=kind==='L'?low+.02:french?low+.04:low+(kind==='S'?.8:measure(look.sill,.95))
      const foot=kind==='W'?Math.max(sill,this.grade(f,from,to,ground)+.15):sill
      bays.push({from,to,low:foot,high:head,kind,roller})
    })
    const blocked=(o:Opening)=>o.kind==='W' && o.high-o.low<.55
    const openings=bays.filter(o=>!blocked(o))
    if (photo) kennedyWall(this,f,openings,low,high,floor)
    if (this.detail && (f.side.cladding==='bilotti' || f.side.cladding==='scala-bilotti')) bilottiWall(this,f,openings,low,high,floor)
    if (f.side.cladding==='porfido') porfidoWall(this,f,openings,low,high,floor)
    // The wall is cut at the heights where an opening starts or ends: one piece across each strip free of openings, one between
    // every pair of openings in the others. A house with eight windows of one size takes eleven pieces and not twenty-five.
    const levels=[...new Set([low,high,...openings.flatMap(o=>[o.low,o.high])])].sort((a,b)=>a-b)
    for (let k=1;k<levels.length;k++) {
      const [y0,y1]=[levels[k-1],levels[k]]
      let s=0
      for (const o of openings) {
        if (o.low>=y1-1e-6 || o.high<=y0+1e-6) continue
        if (o.from-s>.01) this.panel(walls,f,s,o.from,y0,y1,0,wall)
        s=o.to
      }
      if (f.length-s>.01) this.panel(walls,f,s,f.length,y0,y1,0,wall)
    }
    if (f.side.bayWalls && !photo) for (let i=0;i<n;i++) {
      const own=f.side.bayWalls[i]; if (!own) continue
      let s=at(i)
      const color=hex(own)
      for (const o of [...openings.filter(o=>o.from>=at(i) && o.to<=at(i+1)),null]) {
        const end=o?o.from:at(i+1)
        if (end-s>.02) this.panel(this.skin.walls,f,s,end,low,high,.012,color)
        if (o) { this.panel(this.skin.walls,f,o.from,o.to,low,o.low,.012,color); this.panel(this.skin.walls,f,o.from,o.to,o.high,high,.012,color); s=o.to }
      }
    }
    if (joints && this.detail) for (let y=low+.3;y<high-.2;y+=.5) {
      let s=0
      for (const o of [...openings.filter(o=>o.low<y+.04 && o.high+.2>y),null]) {
        const end=o?o.from-.17:f.length
        if (end-s>.1) this.panel(this.skin.details,f,s,end,y,y+.035,.012,shade(wall,.68))
        if (o) s=o.to+.17
      }
    }
    for (const o of bays) {
      if (blocked(o)) { windowColors(rand); rand(); continue }
      if (!look.brick) this.pane(f,o)
      if (o.kind!=='L') {
        if (o.kind==='W' && look.spandrel && !photo) {
          const {color,motif}=look.spandrel, bottom=low+.06, top=o.low-.06
          this.panel(this.skin.details,f,o.from,o.to,bottom,top,.015,hex(color))
          if (motif && this.detail) {
            const facing:Vec=[f.normals[0][0],0,f.normals[0][1]], middle=(top+bottom)/2
            for(let i=1;i<=3;i++) {
              const s=o.from+(o.to-o.from)*i/4
              const diamond:Point[]=[[s,middle-.27],[s+.095,middle],[s,middle+.27],[s-.095,middle]]
              diamond.forEach(([a,y],j)=>{
                const [b,z]=diamond[(j+1)%diamond.length], length=Math.hypot(b-a,z-y), da=(z-y)*.012/length, dy=(a-b)*.012/length
                quad(this.skin.details,this.point(f,a-da,y-dy,.019),this.point(f,b-da,z-dy,.019),
                  this.point(f,b+da,z+dy,.019),this.point(f,a+da,y+dy,.019),hex(motif),facing)
              })
            }
          }
        }
        this.window(f,o,look,rand,wall)
        continue
      }
      const deep=measure(look.loggiaDepth,1.35), inner=look.loggiaColor?hex(look.loggiaColor):shade(wall,.92)
      this.cheek(f,o.from,o.low,o.high,-deep,0,inner,1); this.cheek(f,o.to,o.low,o.high,-deep,0,inner,-1)
      this.shelf(f,o.from,o.to,o.high,-deep,0,shade(inner,.9),down); this.shelf(f,o.from,o.to,o.low,-deep,0,hex('#a89f90'))
      this.panel(look.loggiaColor?this.skin.panels:walls,f,o.from,o.to,o.low,o.high,-deep,inner)
      const middle=(o.from+o.to)/2, half=Math.min(1.1,(o.to-o.from)*.36)
      this.panel(this.skin.details,f,middle-half,middle+half,o.low,o.low+2.3,-deep+.03,hex(look.blind ?? '#cfc6b2'))
      const open=rand()<.5?2.2:1.3, pane=hex(panes[Math.floor(rand()*panes.length)])
      const glassTop=o.roller===undefined?open:.08+2.12*(1-o.roller)
      const tint=f.side.fittings==='kennedy' && look.glass?hex(look.glass):pane
      this.panel(this.skin.glass,f,middle-half+.06,middle+half-.06,o.low+.08,o.low+glassTop,-deep+.045,tint)
      if (this.detail && f.side.fittings==='kennedy') loggia(this,f,o,look,deep,glassTop,floor)
      else this.railing(f,o.from,o.to,o.low,-.04,look,false)
    }
    const slabColor=hex(look.slabs ?? look.trim ?? '#d9d0bf')
    const balcony=(from:number,to:number)=>{
      const a=Math.max(.02,from), b=Math.min(f.length-.02,to), out=measure(look.balconyOut,look.rail==='stone'?.95:1.05)
      const join=f.normals.length>1 && f.at.slice(1,-1).some(s=>s>a+1e-4 && s<b-1e-4)
      if (look.waves) { this.waves(f,a,b,low,out,look); return }
      this.slab(f,a,b,low-.14,low+.02,out,slabColor,true,join)
      if (look.brackets && this.detail) for (const s of b-a>4.4?[a+.3,(a+b)/2,b-.3]:[a+.3,b-.3]) this.bracket(f,s,low-.14,out*.82,slabColor)
      this.railing(f,a,b,low+.02,out-.06,look,true,join)
    }
    for (let i=0;i<n;i++) {
      const kind=row[i], middle=(at(i)+at(i+1))/2, width=at(i+1)-at(i)
      if (kind==='B' || kind==='Z') {
        const half=measure(look.balconyWidth,2*Math.min(1.25,width*.44))/2
        balcony(middle-half,middle+half)
      }
      if (kind==='D') this.railing(f,middle-.68,middle+.68,low+.04,.07,look,false)
      const shared=(k:number)=>!!row[k] && 'CY-'.includes(row[k])
      if (shared(i) && !shared(i-1)) {
        let j=i
        while (shared(j+1)) j++
        balcony(at(i)+.18,at(j+1)-.18)
      }
    }
  }

  /** A dark pane standing out of the shell, for the opening seen from afar: far enough in front of it not to flicker with it. */
  /** Stone scroll under a balcony. */
  bracket(f:Front,s:number,top:number,out:number,color:THREE.Color) {
    const {details}=this.skin, h=.1, side:[number,number][]=[[0,top],[out,top],[out*.94,top-.13],[out*.5,top-.22],[out*.2,top-.46],[0,top-.52]], n=f.normals[this.piece(f,s)]
    for (const e of [-1,1]) for (let i=1;i<side.length-1;i++) tri(details,[side[0],side[i],side[i+1]].map(([o,y])=>this.point(f,s+e*h,y,o)),shade(color,.9),[-n[1]*-e,0,n[0]*-e])
    for (let i=1;i<side.length-1;i++) { const [o,y]=side[i], [p,z]=side[i+1]; quad(details,this.point(f,s-h,y,o),this.point(f,s+h,y,o),this.point(f,s+h,z,p),this.point(f,s-h,z,p),shade(color,.82),[n[0],-1.2,n[1]]) }
  }

  /** Balcony whose edge swells in petals of about `waves` metres: solid foot in the wall colour, iron bars above. */
  waves(f:Front,from:number,to:number,low:number,out:number,look:Look) {
    const {details,rails}=this.skin, petals=Math.max(1,Math.round((to-from)/look.waves!)), steps=this.detail?6:3, foot=look.railBase?.height ?? .45, base=hex(look.railBase?.color ?? look.wall), iron=hex(look.railColor ?? '#2c2c2a'), under=hex(look.slabs ?? '#cfc6b2')
    const edge=Array.from({length:petals*steps+1},(_,i)=>{ const t=i%steps/steps; return { s:from+(to-from)*i/(petals*steps), o:out*.62+out*.5*Math.sin(Math.PI*t) } })
    for (let i=1;i<edge.length;i++) {
      const p=edge[i-1], q=edge[i], n=f.normals[this.piece(f,(p.s+q.s)/2)], v=(e:typeof p,y:number,o=e.o)=>this.point(f,e.s,y,o), d=(q.o-p.o)/(q.s-p.s), facing:Vec=[n[0]+n[1]*d,0,n[1]-n[0]*d]
      quad(details,v(p,low-.12),v(q,low-.12),v(q,low+foot),v(p,low+foot),base,facing)
      quad(details,v(p,low-.12,0),v(q,low-.12,0),v(q,low-.12),v(p,low-.12),under,down)
      quad(details,v(p,low+.02,0),v(q,low+.02,0),v(q,low+.02),v(p,low+.02),shade(under,.9),up)
      const a=v(p,low+foot), b=v(q,low+foot), c=v(q,low+1.02), e=v(p,low+1.02), v0=2/4+.012, v1=3/4-.012
      tri(rails,[a,b,c],iron,facing,[[p.s,v0],[q.s,v0],[q.s,v1]]); tri(rails,[a,c,e],iron,facing,[[p.s,v0],[q.s,v1],[p.s,v1]])
    }
    for (const e of [edge[0],edge.at(-1)!]) { const n=f.normals[this.piece(f,e.s)], sign=e===edge[0]?-1:1; quad(details,this.point(f,e.s,low-.12,0),this.point(f,e.s,low-.12,e.o),this.point(f,e.s,low+foot,e.o),this.point(f,e.s,low+foot,0),base,[-n[1]*-sign,0,n[0]*-sign]) }
  }

  pane(f:Front,o:Opening) {
    this.panel(this.skin.panes,f,o.from,o.to,o.low,o.high,.3,hex('#59626a'))
  }

  /** Sloping awning on thin posts: cloth in strips with a valance, open at the sides. The posts stand on the ground and are not obstacles. */
  canopy(f:Front,level:number,ground:Ground) {
    const {details,shell}=this.skin
    for (const c of f.side.canopy ?? []) {
      const from=Math.max(0,c.from), to=Math.min(f.length,c.to), {high,low,out}=c
      if (![c.from,c.to,high,low,out].every(Number.isFinite) || to-from<.3 || low>high || out<.3) continue
      const color=hex(c.color), top=level+high, edge=level+low, drop=top-edge, cut=.035
      const join=f.normals.length>1 && f.at.slice(1,-1).some(s=>s>from+1e-4 && s<to-1e-4)
      const at=(s:number,y:number,o:number,k:number)=>this.point(f,s,y,o,k,join)
      const lean=([x,,z]:Vec,sign=1):Vec=>[x*drop*sign,out*sign,z*drop*sign]
      const strips=this.detail?Math.max(1,Math.round((to-from)/1.4)):1
      for (let i=0;i<strips;i++) {
        const tint=i%2?.965:1
        this.pieces(f,from+(to-from)*i/strips,from+(to-from)*(i+1)/strips,(a,b,k,facing)=>{
          quad(details,at(a,top,0,k),at(b,top,0,k),at(b,edge,out,k),at(a,edge,out,k),shade(color,tint),lean(facing))
          quad(details,at(a,top-cut,0,k),at(b,top-cut,0,k),at(b,edge-cut,out,k),at(a,edge-cut,out,k),shade(color,1.08*tint),lean(facing,-1))
        })
      }
      const hang=edge-measure(c.valance,.22)
      this.pieces(f,from,to,(a,b,k,facing)=>{
        quad(details,at(a,edge,out,k),at(b,edge,out,k),at(b,hang,out,k),at(a,hang,out,k),shade(color,.95),facing)
        quad(shell,at(a,top,0,k),at(b,top,0,k),at(b,edge,out,k),at(a,edge,out,k),color,lean(facing))
      })
      const count=c.posts===undefined || !Number.isFinite(c.posts)?Math.ceil((to-from)/3.5)+1:Math.max(0,Math.floor(c.posts))
      for (let i=0;i<count;i++) {
        const s=count===1?(from+to)/2:from+.12+(to-from-.24)*i/(count-1), k=this.piece(f,s), [x,,z]=this.point(f,s,0,out-.1,k)
        this.post(x,z,ground(x,z)-.02,top-cut-drop*(out-.1)/out,f.normals[k])
      }
    }
  }
  /** Thin square post: four sides on the computer, two crossed planes on the phone. */
  post(x:number,z:number,base:number,top:number,[nx,nz]:Point) {
    if (top-base<.3) return
    const {details}=this.skin, metal=hex('#45423e'), h=.027, t:Point=[nz*h,-nx*h], p:Point=[nx*h,nz*h]
    const wall=(a:Point,b:Point,facing:Vec)=>quad(details,[x+a[0],base,z+a[1]],[x+b[0],base,z+b[1]],[x+b[0],top,z+b[1]],[x+a[0],top,z+a[1]],metal,facing)
    if (!this.detail) {
      wall([-t[0],-t[1]],t,[nx,0,nz])
      wall([-p[0],-p[1]],p,[t[0],0,t[1]])
      return
    }
    const corners:Point[]=[[-t[0]-p[0],-t[1]-p[1]],[t[0]-p[0],t[1]-p[1]],[t[0]+p[0],t[1]+p[1]],[-t[0]+p[0],-t[1]+p[1]]]
    corners.forEach((a,i)=>{
      const b=corners[(i+1)%4]
      wall(a,b,[a[0]+b[0],0,a[1]+b[1]])
    })
  }

  front(f:Front,p:Pick<Palazzo,'ground'|'floors'|'floor'|'heights'|'street'|'from'|'bay'|'roof'>,level:number,eave:number,ground:Ground,rand:()=>number,foot:number) {
    const {look,side}=f, wall=hex(look.wall), {walls,details}=this.skin
    const start=level+(p.from ?? 0), first=start+p.ground
    if (f.plain) {
      this.panel(look.brick?this.skin.brick:walls,f,0,f.length,p.from?start:foot-.9,eave,0,wall,p.from?1:.8)
      return
    }
    const n=Math.max(1,Math.round(f.length/(side.bay ?? (f.yard?5.4:p.bay ?? 3.4))))
    const trim=hex(look.slabs ?? look.trim ?? '#e9e2d4'), cladding=look.base===null?wall:look.base?hex(look.base):wall.clone().lerp(hex('#efe7d8'),.35)
    // Seen from afar, a solid wall with dark panes stands for the panels around the openings. Brick keeps a dark shell behind them.
    // Neighbouring floors with the same finish share one piece.
    const far:{low:number,high:number,wall?:THREE.Color,base?:boolean}[]=[]
    const cover=(low:number,high:number,wall?:THREE.Color,base=false)=>{
      const last=far.at(-1)
      if (last && last.wall===wall && !last.base) last.high=high
      else far.push({low,high,wall,base:base && !!wall})
    }
    if (p.ground>0) cover(look.brick?start:foot,first,look.brick?undefined:cladding,true)
    for (let i=0,y=first;i<p.floors;y+=p.heights?.[i] ?? p.floor,i++) {
      const own=side.storeys?.[i]
      cover(y,y+(p.heights?.[i] ?? p.floor),own?.brick ?? look.brick?undefined:own?.wall?hex(own.wall):wall)
    }
    if (!p.floors) cover(first,eave,look.brick?undefined:wall)
    else far.at(-1)!.high=eave
    for (const {low,high,wall,base} of far) if (high-low>.01) {
      if (wall) this.panel(this.skin.shell,f,0,f.length,low,high,0,wall,base?.8:1)
      else this.panel(this.skin.voids,f,0,f.length,low,high===eave?eave-.2:high,-.25,hex('#59626a'))
    }
    const band=(low:number,high:number,out:number)=>this.slab(f,0,f.length,low,high,out,trim,false,look.bands==='continuous')
    if (p.ground>0) {
      const row=side.shops ?? (f.yard?'W'.repeat(n):null) ?? Array.from({length:n},(_,i)=>i===n>>1?'P':'WSG.W'[Math.floor(rand()*5)]).join('')
      if (side.cladding==='porfido') porfidoArcade(this,f,level,first,ground,f.length>30?'left':'right')
      else this.arcade(f,row,p.street===undefined && !side.fittings?level:level-.6,first,ground,look,rand,cladding,foot)
      this.shopOffset+=side.skipShops ?? 0
      const fasciaStart=Math.max(0,side.fascia?.start??0), fasciaWidth=f.length-fasciaStart
      if (side.fascia && f.normals.length===1 && fasciaWidth>=.2) {
        const {labels,color,background}=side.fascia, y=first-.6, height=.76
        this.panel(details,f,fasciaStart,f.length,y-height/2,y+height/2,.055,hex(background))
        const [x,,z]=this.point(f,fasciaStart+fasciaWidth/2,y,.06)
        poster(this.signs,[x,z],f.normals[0],y,fasciaWidth,height,labels.join('|')+color+background,background,(g,w,h)=>{
          g.fillStyle=color
          g.font='500 '+Math.floor(h*.76)+'px sans-serif'
          g.textAlign='center'
          g.textBaseline='middle'
          labels.forEach((label,i)=>{
            g.save()
            g.translate(w*(i+.5)/labels.length,h/2)
            g.scale(1.4,1)
            g.fillText(label,0,0,w/labels.length*.6)
            g.restore()
          })
        })
      }
      if (look.base!==null) band(first-.2,first,.1)
    }
    this.canopy(f,level,ground)
    const pattern=['BW','WB','CC','WWB','B'][Math.floor(rand()*5)]
    const usual=f.yard?'W'.repeat(n):Array.from({length:n},(_,i)=>pattern[i%pattern.length]).join('')
    const rows=side.rows?.length?side.rows:[usual]
    for (let i=0,y=first;i<p.floors;y+=p.heights?.[i] ?? p.floor,i++) {
      const own=side.storeys?.[i], style=own?{...look,...own}:look
      this.storey(f,rows[Math.min(i,rows.length-1)] || usual,y,y+(p.heights?.[i] ?? p.floor),style,rand,own?.wall?hex(own.wall):wall,i,ground,side.rollers?.[i],!!own?.rustic)
      if (look.bands && i>0) band(y-.1,y+.06,.08)
    }
    if (this.detail && side.fittings==='kennedy') signboard(this,f,first+2*p.floor)
    if (look.pilasters) {
      const count=(rows[0] || usual).length, color=hex(look.pilasters)
      for (let i=0;i<=count;i++) {
        const s=Math.max(.2,Math.min(f.length-.2,i*f.length/count))
        this.panel(details,f,s-.2,s+.2,first,eave,.1,color)
        if (this.detail) for (const e of [-1,1]) this.cheek(f,s+e*.2,first,eave,0,.1,color,e)
      }
    }
    if (look.quoins && this.detail) for (let y=first,i=0;y<eave-.3;y+=.42,i++) {
      const w=i%2?.4:.62
      this.panel(details,f,0,w,y+.02,y+.4,.05,hex(look.quoins))
      this.panel(details,f,f.length-w,f.length,y+.02,y+.4,.05,hex(look.quoins))
    }
    // Without eaves (`over` under 5 cm) there is no moulding either.
    if (p.roof.kind!=='flat' && (p.roof.over ?? .6)>=.05) {
      band(eave-.34,eave-.12,.16)
      band(eave-.12,eave,.3)
    }
  }

  roof(p:Palazzo,sides:Front[],eave:number,rand:()=>number) {
    const {details,roofs}=this.skin, holes=p.holes ?? [], wall=hex(p.look.wall), trim=hex(p.look.slabs ?? p.look.trim ?? '#e9e2d4')
    const {kind,pitch=.3,over=.6,attic=.95}=p.roof
    if (kind==='flat') {
      const cover=hex(p.roof.color ?? '#b7b3aa')
      for (const {triangle} of roofTriangles(p.ring,holes,[[0,0,0]])) tri(this.skin.walls,triangle.map(([x,z]):Vec=>[x,eave+.04,z]),cover,up)
      if (attic>.05) for (const f of sides) {
        this.panel(this.skin.walls,f,0,f.length,eave,eave+attic,0,hex(f.look.wall))
        this.pieces(f,0,f.length,(a,b,k,[x,,z])=>quad(details,this.point(f,a,eave,-.22,k),this.point(f,b,eave,-.22,k),this.point(f,b,eave+attic,-.22,k),this.point(f,a,eave+attic,-.22,k),shade(wall,.9),[-x,0,-z]))
        this.shelf(f,0,f.length,eave+attic,-.24,.05,trim)
      }
      if (p.roof.equipment!==false) this.rooftop(p,eave,wall,rand)
      return attic
    }
    const c=hex(p.roof.color ?? '#b06a4c').clone().lerp(hex('#b39a7c'),.3), cover=new THREE.Color(Math.min(1.5,c.r/.58),Math.min(1.5,c.g/.43),Math.min(1.5,c.b/.33))
    // Pale and grey roofs are sheet metal, the others tiles.
    const bright=Math.max(c.r,c.g,c.b), metal=bright-Math.min(c.r,c.g,c.b)<.2*bright
    const slope=(points:Vec[],flat:Point[],plane:Plane)=>metal?tri(this.skin.walls,points,shade(c,.9),up):tri(roofs,points,cover,up,flat.map(q=>tileUV(q,plane)))
    if (kind==='court') return this.court(p.ring,holes[0],eave,pitch,over,slope,trim)
    const [x0,z0]=p.ring[0]
    const measured=p.roof.planes?.map(([a,b,c]):Plane=>[a,b,c-a*x0-b*z0-eave])
    const form=measured ? {planes:measured,rise:0} : roofPlanes(p.ring,kind,pitch,()=>.7), {planes}=form
    if (p.roof.joined!==undefined) {
      const [a,b]=[p.ring[p.roof.joined],p.ring[(p.roof.joined+1)%p.ring.length]], heights=planes.map(q=>planeHeight(q,[(a[0]+b[0])/2,(a[1]+b[1])/2]))
      planes.splice(heights.indexOf(Math.min(...heights)),1)
    }
    let highest=form.rise
    for (const {plane,triangle} of roofTriangles(p.ring,holes,planes)) {
      const heights=triangle.map(q=>planeHeight(plane,q))
      if (measured) highest=Math.max(highest,...heights)
      slope(triangle.map(([x,z],i):Vec=>[x,eave+heights[i],z]),triangle,plane)
    }
    for (const [ring,hole] of [[p.ring,false],...holes.map(h=>[h,true])] as [Point[],boolean][]) {
      const walls=outline(ring,hole,[])
      walls.forEach(({a,b,normal},i)=>{
        const spot=(t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t], facing:Vec=[normal[0],0,normal[1]]
        const cuts=roofBreaks(a,b,planes), tops=cuts.map(t=>eave+lift(planes,spot(t))), inner=cuts.map(spot)
        for (let k=1;k<cuts.length;k++) if (Math.max(tops[k-1],tops[k])>eave+.02) {
          const [[x0,z0],[x1,z1]]=[inner[k-1],inner[k]]
          quad(this.skin.walls,[x0,eave,z0],[x1,eave,z1],[x1,tops[k],z1],[x0,tops[k-1],z0],wall,facing)
        }
        if (over<.05) return
        const corner=(at:Point,other:typeof walls[number]):Point=>{
          const k=1+normal[0]*other.normal[0]+normal[1]*other.normal[1]
          const s=k<.45?normal:[(normal[0]+other.normal[0])/k,(normal[1]+other.normal[1])/k]
          return [at[0]+s[0]*over,at[1]+s[1]*over]
        }
        const outer=inner.map(([x,z]):Point=>[x+normal[0]*over,z+normal[1]*over])
        outer[0]=corner(a,walls[(i+walls.length-1)%walls.length])
        outer[outer.length-1]=corner(b,walls[(i+1)%walls.length])
        for (let k=1;k<cuts.length;k++) {
          const plane=planeAt(planes,spot((cuts[k-1]+cuts[k])/2))
          const at=(q:Point,drop=0):Vec=>[q[0],eave+(p.roof.levelEaves?0:planeHeight(plane,q))+.03-drop,q[1]]
          const loop=[inner[k-1],inner[k],outer[k],outer[k-1]]
          for (const t of [[0,1,2],[0,2,3]]) slope(t.map(j=>at(loop[j])),t.map(j=>loop[j]),plane)
          quad(details,at(outer[k-1]),at(outer[k]),at(outer[k],.2),at(outer[k-1],.2),shade(trim,.62),facing)
          quad(details,at(outer[k-1],.2),at(outer[k],.2),at(inner[k],.2),at(inner[k-1],.2),shade(trim,.9),down)
        }
      })
    }
    if (p.roof.equipment===false) return highest
    const [x,z]=p.ring.reduce(([a,b],q)=>[a+q[0]/p.ring.length,b+q[1]/p.ring.length],[0,0])
    for (let i=0;i<2;i++) {
      const q=p.ring[Math.floor(rand()*p.ring.length)], t=.35+rand()*.3, at:Point=[x+(q[0]-x)*t,z+(q[1]-z)*t]
      if (!contains(at,p.ring) || holes.some(h=>contains(at,h))) continue
      const y=eave+lift(planes,at)
      box(details,[at[0],y-.4,at[1]],[.8,1.7,.55],rand()*3,hex('#c4b8a5'))
      box(details,[at[0],y+1.3,at[1]],[1,.12,.75],0,shade(trim,.7))
    }
    return highest
  }

  /** Two slopes around a courtyard, meeting on a ridge halfway. */
  court(ring:Point[],hole:Point[],eave:number,pitch:number,over:number,slope:(points:Vec[],flat:Point[],plane:Plane)=>void,trim:THREE.Color) {
    const inner=ring.map(q=>hole.reduce((best,h)=>dist(q,h)<dist(q,best)?h:best))
    const ridge=ring.map((q,i):Point=>[(q[0]+inner[i][0])/2,(q[1]+inner[i][1])/2])
    // Mitred corners: the distance from a side, not from the corner, gives the height.
    const depth=(q:Point,a:Point,b:Point)=>Math.abs((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]))/dist(a,b)
    const n=ring.length, rise=pitch*ring.reduce((sum,a,i)=>sum+depth(ridge[i],a,ring[(i+1)%n])/n,0)
    for (const [edge,out] of [[ring,over],[inner,over*.6]] as [Point[],number][]) {
      const eaves=edge.map((q,i):Point=>{
        const a=ring[i], h=inner[i], side=edge===ring?1:-1, length=dist(a,h), k=out*Math.SQRT2*side/length
        return [q[0]+(a[0]-h[0])*k,q[1]+(a[1]-h[1])*k]
      })
      for (let i=0;i<n;i++) {
        const j=(i+1)%n, low=eave-rise*out/Math.max(.1,depth(ridge[i],edge[i],edge[j]))
        const flat=[eaves[i],eaves[j],ridge[j],ridge[i]], points=flat.map((q,k):Vec=>[q[0],(k<2?low:eave+rise)+.03,q[1]])
        const [a,b,c]=points, det=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2])
        const u=((b[1]-a[1])*(c[2]-a[2])-(c[1]-a[1])*(b[2]-a[2]))/det, v=((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/det
        for (const t of [[0,1,2],[0,2,3]]) slope(t.map(m=>points[m]),t.map(m=>flat[m]),[u,v,a[1]-u*a[0]-v*a[2]])
        const drop=(q:Vec):Vec=>[q[0],q[1]-.2,q[2]], wall=(q:Point):Vec=>[q[0],eave-.17,q[1]]
        const facing:Vec=[a[0]-c[0],0,a[2]-c[2]]
        quad(this.skin.details,a,b,drop(b),drop(a),shade(trim,.62),facing)
        quad(this.skin.details,drop(a),drop(b),wall(edge[j]),wall(edge[i]),shade(trim,.9),down)
      }
    }
    return rise
  }

  /** Stair heads, water tanks and air conditioners of the terraces. */
  rooftop(p:Palazzo,eave:number,wall:THREE.Color,rand:()=>number) {
    const area=Math.abs(signedArea(p.ring)), [a,b]=p.ring, angle=Math.atan2(b[1]-a[1],b[0]-a[0])
    const xs=p.ring.map(q=>q[0]), zs=p.ring.map(q=>q[1]), min=[Math.min(...xs),Math.min(...zs)], max=[Math.max(...xs),Math.max(...zs)]
    const clear=(x:number,z:number,r:number)=>[[0,0],[r,r],[r,-r],[-r,r],[-r,-r]].every(([u,v])=>contains([x+u,z+v],p.ring) && !(p.holes ?? []).some(h=>contains([x+u,z+v],h)))
    const place=(r:number,put:(x:number,z:number)=>void)=>{
      for (let i=0;i<12;i++) {
        const x=min[0]+rand()*(max[0]-min[0]), z=min[1]+rand()*(max[1]-min[1])
        if (clear(x,z,r)) return put(x,z)
      }
    }
    const {details}=this.skin
    if (area>120) place(3,(x,z)=>{
      box(details,[x,eave,z],[4.2,2.6,3.2],angle,shade(wall,.95))
      box(details,[x,eave+2.6,z],[4.7,.18,3.7],angle,hex('#c9c4ba'))
    })
    for (let i=0;i<Math.min(5,area/110);i++) place(1.2,(x,z)=>box(details,[x,eave,z],rand()<.5?[1.1,1.3,1.1]:[1.5,.8,.7],angle,hex(rand()<.5?'#d9dbd8':'#7f8f9b')))
  }
}

const materials=new Map<string,THREE.Material>()
function material(name:keyof Skin,aged:boolean) {
  const key=aged && name==='walls'?'aged':name
  if (materials.has(key)) return materials.get(key)!
  // Only the faces turned away from the sun enter the shadow map: lit walls and terraces cannot shade themselves in stripes.
  const common={vertexColors:true,side:THREE.DoubleSide,shadowSide:THREE.BackSide}
  const made=name==='walls'?weather(new THREE.MeshLambertMaterial(common),aged?'plaster':'render')
    :name==='brick'?weather(new THREE.MeshLambertMaterial(common),'brick')
    :name==='clad'?weather(new THREE.MeshLambertMaterial(common),'stone')
    :name==='bilotti'?new THREE.MeshLambertMaterial({...common,map:localPhoto('bilotti-ceramica')})
    :name==='kennedy'?new THREE.MeshLambertMaterial({...common,map:cladding()})
    :name==='roofs'?weather(new THREE.MeshLambertMaterial({...common,map:surface('roof')}),'tiles')
    :name==='vetrine'?litPanes(new THREE.MeshPhongMaterial({...common,map:vetrine(),alphaTest:.45,specular:0x3a444b,shininess:60}),true)
    :name==='glass'?litPanes(new THREE.MeshPhongMaterial({...common,specular:0x8fa6b5,shininess:70}),false)
    :name==='rails'?new THREE.MeshLambertMaterial({...common,map:lattice(),transparent:true,depthWrite:false})
    :new THREE.MeshLambertMaterial(common)
  materials.set(key,made)
  return made
}

// One metre of railing per row: scrolled iron, plain bars, stone balusters, glass.
function lattice() {
  if (typeof document==='undefined') return null
  const canvas=document.createElement('canvas')
  canvas.width=256
  canvas.height=512
  const g=canvas.getContext('2d')!
  g.strokeStyle=g.fillStyle='#fff'
  g.lineWidth=6
  for (let i=0;i<8;i++) {
    const x=16+i*32
    g.fillRect(x-3,0,6,122)
    g.fillRect(x-3,130,6,120)
    g.beginPath()
    g.arc(x+16,62,11,0,7)
    g.stroke()
  }
  for (const y of [0,118,130,246]) g.fillRect(0,y,256,7)
  g.fillRect(0,30,256,4)
  for (let i=0;i<4;i++) {
    const x=32+i*64
    for (const [y,w,h] of [[258,38,12],[270,18,14],[284,34,40],[324,20,30],[354,36,24]]) g.fillRect(x-w/2,y,w,h)
  }
  g.fillRect(0,256,256,9)
  g.fillRect(0,372,256,10)
  g.fillStyle='#ffffff85'
  g.fillRect(0,386,256,126)
  const map=freeAfterUpload(new THREE.CanvasTexture(canvas),canvas)
  map.wrapS=THREE.RepeatWrapping
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=8
  return map
}

/** With `aged` the plaster has the stains and the bare masonry of the old town. */
export function palazzi(blocks:Block[],ground:Ground,mobile=false,aged=false,far=mobile?230:900,street?:Street) {
  const list=blocks.flatMap(b=>b.palazzi), mason=new Mason(!mobile,street), obstacles:Obstacle[]=[]
  for (const p of list) {
    const rand=seed(p.name), others=list.filter(q=>q!==p && !q.from).map(q=>q.ring)
    const level=p.street ?? p.ring.reduce((sum,q)=>sum+ground(...q),0)/p.ring.length
    const foot=p.street===undefined?level-1.3:Math.min(level,...p.ring.map(q=>ground(...q)))-1.3
    const eave=level+(p.from ?? 0)+p.ground+rise(p)
    const sides=[...fronts(p,p.ring,false,p.from?[]:others),...(p.holes ?? []).flatMap(h=>fronts(p,h,true,[]))]
    for (const f of sides) mason.front(f,p,level,eave,ground,rand,foot)
    const top=mason.roof(p,sides,eave,rand)
    const height=p.roof.equipment===false ? Math.max(top,.04) : Math.max(top+.9,p.roof.kind==='flat'?2.8:0)
    if (p.core) {
      obstacles.push({ring:p.core,top:eave+height,edificio:p.edificio},{ring:p.ring,top:eave+height,edificio:p.edificio,overhead:true})
      for (const f of sides) if (f.side.cladding==='porfido') obstacles.push(...porfidoPiers(f.points,level+p.ground))
    } else obstacles.push({ring:p.ring,holes:p.holes,top:eave+height,edificio:p.edificio})
  }
  return {object:facadeGroup(mason,mobile,aged,far),obstacles}
}

export function facadeGroup(mason:Mason,mobile:boolean,aged:boolean,far=mobile?230:900) {
  const object=new THREE.Group(), {skin}=mason
  // The distance to every level of the building is measured from the box that holds it.
  const zone=new THREE.Box3(), corner=new THREE.Vector3()
  for (const batch of Object.values(skin)) for (let i=0;i<batch.positions.length;i+=3) zone.expandByPoint(corner.fromArray(batch.positions,i))
  const build=(batches:Batch[])=>{
    const geo=new THREE.BufferGeometry(), sum=(key:'positions'|'colors'|'uv')=>batches.reduce((n,b)=>n+b[key].length,0)
    for (const [name,key,size] of [['position','positions',3],['color','colors',3],['uv','uv',2]] as const) {
      if (!sum(key)) continue
      const array=new Float32Array(sum(key))
      batches.reduce((at,b)=>{ array.set(b[key],at); return at+b[key].length },0)
      geo.setAttribute(name,new THREE.BufferAttribute(array,size))
    }
    geo.computeVertexNormals()
    return geo
  }
  const place=(name:string,geo:THREE.BufferGeometry,data:object,cast:boolean)=>{
    const mesh=new THREE.Mesh(geo,material(name as keyof Skin,aged))
    mesh.name=name
    mesh.castShadow=cast
    mesh.receiveShadow=true
    if (name==='rails') mesh.renderOrder=2
    Object.assign(mesh.userData,data)
    object.add(mesh)
  }
  for (const [name,batch] of Object.entries(skin) as [keyof Skin,Batch][]) {
    if (name==='panels' || name==='shell' || name==='panes') continue
    if (name!=='walls' && !batch.positions.length) continue
    if (name==='walls') {
      if (![skin.panels,skin.walls,skin.shell,skin.panes].some(b=>b.positions.length)) continue
      // One buffer: the panels around the openings, what stays, then the shell and its panes. Near the building draws the first two,
      // from afar the last two. Only the near version casts shadows, as the panels were the only walls before.
      const count=(b:Batch)=>b.positions.length/3, [panels,rest,shell,panes]=[skin.panels,skin.walls,skin.shell,skin.panes].map(count)
      const whole=build([skin.panels,skin.walls,skin.shell,skin.panes])
      if (!panels && !shell) { place('walls',whole,{},true); continue }
      whole.setDrawRange(0,panels+rest)
      place('walls',whole,{zone,range:far},true)
      const coarse=new THREE.BufferGeometry()
      for (const [key,attribute] of Object.entries(whole.attributes)) coarse.setAttribute(key,attribute)
      coarse.setDrawRange(panels,rest+shell+panes)
      whole.computeBoundingSphere()
      coarse.boundingSphere=whole.boundingSphere
      place('walls',coarse,{zone,beyond:far},false)
      continue
    }
    const data=name==='rails'?{zone,range:mobile?150:520}:name==='details' || name==='glass' || name==='clad' || name==='kennedy' || name==='bilotti' || name==='vetrine'?{zone,range:far}:name==='voids'?{zone,beyond:far}:{}
    const geo=build([batch])
    if (name==='glass' || name==='vetrine') litOrder(batch.positions,geo.getAttribute('color') as THREE.BufferAttribute,name==='vetrine')
    place(name,geo,data,name!=='rails' && name!=='glass' && name!=='voids' && name!=='vetrine')
  }
  if (mason.finish) {
    mason.finish.userData={zone,range:far}
    object.add(mason.finish)
  }
  if (mason.signs.children.length) {
    for (const sign of mason.signs.children) sign.userData.range=mobile?110:500
    object.add(mason.signs)
  }
  return object
}
