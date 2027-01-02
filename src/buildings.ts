import * as THREE from 'three'
import { cellAtlas, frenchWindow, plasterSill, plasterSpan, plasterU, prospetti, surface, tileTint, weather, distantWindows } from './materials.ts'
import { dist, random, type Ground, type Obstacle, type Point } from './geo.ts'
import { sagoma, type IdEdificio } from './edifici.ts'
import { lift, planeAt, planeHeight, roofBreaks, roofPlanes, roofTriangles, type Plane, type RoofKind } from './roofs.ts'
import { center, east, north, rende, west } from './areas.ts'
import { apartmentBlock, blank, blockColours, buildingLooks, houseKey, type Profile } from './palazzi.ts'
import { panelUV, parapet, railing, solidPanel } from './parapetti.ts'
import { addContext, type Block } from './context.ts'
import { usaEdifici, type Balcone, apertura, letteraAl, unpack } from './prospetto.ts'
import { attributiAperture, pareteForata, type AperturaShader, type MisureCampata } from './prospettoAperture.ts'
import { facadeDetails, type Front } from './segni.ts'
import { distanzaRilievi, rilievi } from './rilievi.ts'

export type BuildingPart = {
  id: string
  edificio?: IdEdificio
  ring: Point[]
  holes?: Point[][]
  h: number
  source: string
  party?: number[]
  // For each party side, the lowest roof of the neighbours along it. Null if unknown.
  over?: (number|null)[]
  // Measured planes, relative to the first corner, with absolute heights.
  roof?: Plane[]
  // Facade group within the source outline.
  look?: number
  y?: number
  modern?: true
  flat?: boolean
  // Colours read on photographs and on the orthophoto by scripts/colori.py. `sheet` is a pitched roof without tiles.
  wall?: string
  cover?: string
  sheet?: true
  profile?: Profile
}

export type Vec=[number,number,number]
export type Batch={ positions:number[],colors:number[],uv:number[], /** Four numbers per vertex, for the walls drawn by the shader of `prospetti`. */ bay?:number[], aperture?:Map<number,AperturaShader> }
// `details` hold plain walls and boxes that stay visible from afar, `fixtures` the small relief that only shows up close.
export type Sector=Record<'walls'|'roofs'|'eaves'|'details'|'fixtures'|'terraces'|'rails'|'parapets'|'reliefs',Batch>&{
  x:number, z:number, prospetti:Batch&{bay:number[],misure?:Map<number,MisureCampata>}, fronts?:THREE.Object3D[], notes?:Front[], panels?:Panel[]
}
type Panel={corners:Vec[],slab:THREE.Color,facing:Vec,kind:Balcone,thickness:number,hold:boolean}
export type Shape={ bottom:number, eave:number, top:number, kind:RoofKind, planes:Plane[], faces:ReturnType<typeof roofTriangles> }

const palette=(...hex:string[])=>hex.map(c=>new THREE.Color(c))
const shutters=palette('#4d5b48','#5d4a3b','#6b5846'), iron=new THREE.Color('#3b3936'), wood=new THREE.Color('#5a4334')
const trim=palette('#eee2cb','#d8c6a9','#c9b99f','#f3e8d2')
const canvas=palette('#a06852','#ede1c4','#d4b87b','#6f8274','#eeeada')
const clay=new THREE.Color('#914e33'), glass=new THREE.Color('#465664')
const raw=new THREE.Color('#c3b5a0'), slabColor=new THREE.Color('#cfc2ac'), gutter=palette('#8d7a68','#77695c','#b8a88f','#6d6660')

export function signedArea(ring:Point[]) {
  return ring.reduce((sum,[x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length]
    return sum+x*v-u*z
  },0)/2
}

function seeded(id:string) {
  let state=2166136261
  for (let i=0;i<id.length;i++) state=Math.imul(state^id.charCodeAt(i),16777619)
  return random(state)
}

export function buildingBase(b:BuildingPart,ground:Ground) {
  return b.y ?? b.ring.reduce((sum,[x,z])=>sum+ground(x,z),0)/b.ring.length
}

const shapes=new WeakMap<BuildingPart,Shape>()
export function shapeOf(b:BuildingPart,ground:Ground):Shape {
  const known=shapes.get(b)
  if (known) return known
  if (b.roof) {
    const [[x0,z0]]=b.ring, eave=Math.min(...b.ring.map(([x,z])=>lift(b.roof!,[x-x0,z-z0])))
    const planes=b.roof.map(([a,c,d]):Plane=>[a,c,d-a*x0-c*z0-eave])
    const flat=planes.length===1 && !planes[0][0] && !planes[0][1]
    // A hip or a ridge inside the outline can be higher than every corner.
    const faces=roofTriangles(b.ring,b.holes??[],planes)
    let top=eave
    for (const {plane,triangle} of faces) for (const p of triangle) top=Math.max(top,eave+planeHeight(plane,p))
    const shape={bottom:Math.min(...b.ring.map(([x,z])=>ground(x,z)))-1.2,eave,top,kind:flat?'flat' as const:'gable' as const,planes,faces}
    shapes.set(b,shape)
    return shape
  }
  const rand=seeded(b.id+':roof'), area=Math.abs(signedArea(b.ring)), h=THREE.MathUtils.clamp(b.h,3.2,42)
  const pick=rand(), attached=(b.party?.length??0)>1
  const kind:RoofKind=b.flat!==undefined ? b.flat?'flat':'hip'
    : b.modern && pick<.47?'flat':area<62 || pick>.84?'mono':(attached?pick<.3:pick<.62)?'hip':'gable'
  const {planes,rise}=roofPlanes(b.ring,kind,b.y===undefined?.27+rand()*.11:.31,rand)
  const levels=b.ring.map(([x,z])=>ground(x,z))
  // On a slope the uphill side must still show a wall.
  const eave=Math.max(buildingBase(b,ground)+h-rise,Math.max(...levels)+2.3)
  const shape={bottom:Math.min(...levels)-1.2,eave,top:eave+rise,kind,planes,faces:roofTriangles(b.ring,b.holes??[],planes)}
  shapes.set(b,shape)
  return shape
}

export function buildingTop(b:BuildingPart,ground:Ground) {
  const {top,kind}=shapeOf(b,ground)
  if (b.profile?.campus) return top+(kind==='flat'?.16:0)
  return top+(b.modern && kind==='flat'?2.85:.95)
}

export function buildingObstacle(b:BuildingPart,ground:Ground):Obstacle {
  return {ring:b.ring,holes:b.holes,top:buildingTop(b,ground),edificio:b.edificio,origine:{tipo:'parte',parte:b.id}}
}

export const makeBatch=():Batch=>({positions:[],colors:[],uv:[]})
// Faces are wound towards `facing`: the shadow bias follows the normals.
export function tri(batch:Batch,[a,b,c]:Vec[],color:THREE.Color,facing:Vec,uv?:Point[],bay?:number[]) {
  const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]
  const nx=u[1]*v[2]-u[2]*v[1], ny=u[2]*v[0]-u[0]*v[2], nz=u[0]*v[1]-u[1]*v[0]
  // A quad with two corners on one point (the gable of a hip) has a triangle without area.
  if (nx*nx+ny*ny+nz*nz<1e-10) return
  const side=nx*facing[0]+ny*facing[1]+nz*facing[2]
  const [p,q]=side<0?[c,b]:[b,c], {r,g,b:blue}=color
  batch.positions.push(a[0],a[1],a[2],p[0],p[1],p[2],q[0],q[1],q[2])
  batch.colors.push(r,g,blue,r,g,blue,r,g,blue)
  if (uv) {
    const [m,n]=side<0?[uv[2],uv[1]]:[uv[1],uv[2]]
    batch.uv.push(uv[0][0],uv[0][1],m[0],m[1],n[0],n[1])
  }
  if (bay && batch.bay) for (let i=0;i<3;i++) batch.bay.push(...bay)
}
export function quad(batch:Batch,a:Vec,b:Vec,c:Vec,d:Vec,color:THREE.Color,facing:Vec) {
  tri(batch,[a,b,c],color,facing)
  tri(batch,[a,c,d],color,facing)
}
export const up:Vec=[0,1,0], down:Vec=[0,-1,0]
export function box(batch:Batch,[x,y,z]:Vec,[w,h,d]:Vec,angle:number,color:THREE.Color) {
  const c=Math.cos(angle), s=Math.sin(angle)
  const p=(u:number,v:number,k:number):Vec=>[x+u*w*c-v*d*s,y+k*h,z+u*w*s+v*d*c]
  const loop:Point[]=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]
  loop.forEach(([u,v],i)=>{
    const [m,n]=loop[(i+1)%4]
    const mid=p((u+m)/2,(v+n)/2,0)
    quad(batch,p(u,v,0),p(m,n,0),p(m,n,1),p(u,v,1),color,[mid[0]-x,0,mid[2]-z])
  })
  quad(batch,p(-.5,-.5,1),p(.5,-.5,1),p(.5,.5,1),p(-.5,.5,1),color,up)
}

const tileSize=4.8
export function tileUV([x,z]:Point,[a,b]:Plane):Point {
  const steep=Math.hypot(a,b)
  if (steep<.001) return [x/tileSize,z/tileSize]
  return [(x*b-z*a)/steep/tileSize,(x*a+z*b)/steep*Math.hypot(1,steep)/tileSize]
}

export type Wall={ a:Point, b:Point, normal:Point, shared:boolean }
// A surveyed front replaces one wall up to its roof line. The roof and the solid stay with the building.
export type Facades=Record<number,((wall:Wall,foot:number,cuts:number[],tops:number[])=>THREE.Object3D) & {parapet?:boolean}>
export function outline(ring:Point[],hole:boolean,party:number[]) {
  const turn=(Math.sign(signedArea(ring)) || 1)*(hole?-1:1)
  return ring.map((a,i):Wall=>{
    const b=ring[(i+1)%ring.length], length=Math.hypot(b[0]-a[0],b[1]-a[1]) || 1
    return {a,b,normal:[(b[1]-a[1])/length*turn,-(b[0]-a[0])/length*turn],shared:!hole && party.includes(i)}
  })
}

export function railPanel(sector:Sector,corners:Vec[],slab:THREE.Color,facing:Vec,kind:Balcone,thickness=0,hold=false) {
  if (sector.panels) sector.panels.push({corners,slab,facing,kind,thickness,hold})
  else drawPanel(sector,{corners,slab,facing,kind,thickness,hold})
}

// Phones: solid and open parapets are two draws for each sector. The few of one sort take the most common look of the other.
function settlePanels(sector:Sector) {
  const panels=sector.panels
  if (!panels) return
  const solid=panels.filter(p=>solidPanel(p.kind)), open=panels.filter(p=>!solidPanel(p.kind)), [few,many]=solid.length<open.length?[solid,open]:[open,solid]
  if (few.length<=24 && many.length && !few.some(p=>p.hold)) {
    const counts=new Map<Balcone,number>()
    for (const {kind} of many) counts.set(kind,(counts.get(kind)??0)+1)
    const kind=[...counts].sort((a,b)=>b[1]-a[1])[0][0]
    for (const p of few) p.kind=kind
  }
  for (const p of panels) drawPanel(sector,p)
}

function drawPanel(sector:Sector,{corners:[a,b,c,d],slab,facing,kind,thickness}:Panel) {
  const solid=solidPanel(kind), out=solid?sector.parapets:sector.rails
  if (!solid && thickness) {
    const top=(p:Vec):Vec=>[p[0],p[1]+thickness,p[2]]
    const l=top(a), r=top(b)
    quad(sector.fixtures,a,b,r,l,slab,facing)
    a=l
    b=r
  }
  const [u,v,w,x]=panelUV(kind,Math.hypot(b[0]-a[0],b[2]-a[2]))
  tri(out,[a,b,c],slab,facing,[u,v,w])
  tri(out,[a,c,d],slab,facing,[u,w,x])
}

function balcony(sector:Sector,point:(t:number,y:number,d?:number)=>Vec,length:number,t:number,y:number,half:number,facing:Vec) {
  const l=t-half/length, r=t+half/length, depth=.78
  quad(sector.fixtures,point(l,y,.02),point(r,y,.02),point(r,y,depth),point(l,y,depth),slabColor,up)
  railPanel(sector,[point(l,y-.13,depth),point(r,y-.13,depth),point(r,y+.93,depth),point(l,y+.93,depth)],slabColor,facing,'pietra',.13)
  for (const s of [l,r]) {
    const sign=s===r?1:-1
    railPanel(sector,[point(s,y-.13),point(s,y-.13,depth),point(s,y+.93,depth),point(s,y+.93)],slabColor,[-sign*facing[2],0,sign*facing[0]],'pietra',.13)
  }
}

// The cap along the seams of a roof triangle.
export function ridges(out:Batch,triangle:Point[],plane:Plane,planes:Plane[],eave:number,color:THREE.Color) {
  // Exactly one of the planes sharing a ridge contributes its cap.
  for (let k=0;k<planes.indexOf(plane);k++) {
    const seam=(p:Point)=>Math.abs(planeHeight(planes[k],p)-planeHeight(plane,p))<.0001
    const ends=triangle.filter(seam)
    if (ends.length!==2) continue
    const [a,c]=ends, dx=c[0]-a[0], dz=c[1]-a[1], length=Math.hypot(dx,dz)
    if (length<1.6) continue
    const crest=([x,z]:Point,s:number):Vec=>{
      const q:Point=[x-dz/length*s,z+dx/length*s]
      return [q[0],eave+lift(planes,q)+(s?.022:.115),q[1]]
    }
    for (const s of [-.135,.135]) quad(out,crest(a,0),crest(c,0),crest(c,s),crest(a,s),color,up)
  }
}

// Offset of a corner of the outline, mitred with the other side there when that one is offset too.
export function mitre(at:Point,side:Wall,other:Wall,joined:boolean,reach:number):Point {
  const {normal}=side, k=1+normal[0]*other.normal[0]+normal[1]*other.normal[1]
  const s=!joined || k<.45?normal:[(normal[0]+other.normal[0])/k,(normal[1]+other.normal[1])/k]
  return [at[0]+s[0]*reach,at[1]+s[1]*reach]
}

// The overhang follows the roof plane beyond the wall, mitred with the next exposed side.
export function overhang(sides:Wall[],i:number,cuts:number[],planes:Plane[],eave:number,hole:boolean,
  slope:(corners:Point[],drop:number[],plane:Plane)=>void,fascia:(a:Vec,b:Vec,c:Vec,d:Vec,soffit:boolean)=>void) {
  const {a,b:c,normal}=sides[i], side=sides[i], reach=hole?.25:.42
  const spot=(t:number):Point=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t]
  const corner=(at:Point,other:Wall)=>mitre(at,side,other,!other.shared,reach)
  const inner=cuts.map(spot), outer=inner.map(([x,z]):Point=>[x+normal[0]*reach,z+normal[1]*reach])
  outer[0]=corner(a,sides[(i+sides.length-1)%sides.length])
  outer[outer.length-1]=corner(c,sides[(i+1)%sides.length])
  for (let k=1;k<cuts.length;k++) {
    const plane=planeAt(planes,spot((cuts[k-1]+cuts[k])/2))
    const p=(q:Point,drop=0):Vec=>[q[0],eave+planeHeight(plane,q)+.03-drop,q[1]]
    slope([inner[k-1],inner[k],outer[k],outer[k-1]],[0,0,0,0],plane)
    fascia(p(outer[k-1]),p(outer[k]),p(outer[k],.17),p(outer[k-1],.17),false)
    fascia(p(outer[k-1],.17),p(outer[k],.17),p(inner[k],.17),p(inner[k-1],.17),true)
  }
}

export function addBuildings(scene:THREE.Object3D,data:BuildingPart[],ground:Ground,mobile=false,area=center,shopEdges?:Set<Point>,fronts?:Record<string,Facades>) {
  const zones=new Map<number,Sector>(), district=[west,north,east,rende].includes(area), standIns=new Map<number,Block[]>()
  usaEdifici(data)
  const looks=buildingLooks(data), tones=blockColours(data), side=4, notes:Front[]=[]
  for (const b of data) {
    if (b.ring.length<3 || Math.abs(signedArea(b.ring))<3 || !b.roof && b.h<2) continue
    const rand=seeded(b.id), tint=b.look!==undefined?seeded(sagoma(b.id)+':'+b.look):b.y===undefined?rand:seeded(sagoma(b.id)), [x0,z0]=b.ring[0]
    const x=Math.floor(x0/250), z=Math.floor(z0/250), key=x+32*z
    if (!zones.has(key)) zones.set(key,{x,z,walls:makeBatch(),roofs:makeBatch(),eaves:makeBatch(),details:makeBatch(),fixtures:makeBatch(),terraces:makeBatch(),rails:makeBatch(),parapets:makeBatch(),prospetti:{...makeBatch(),bay:[]},reliefs:makeBatch(),notes,...mobile && {panels:[]}})
    const sector=zones.get(key)!, {walls,roofs,eaves,details,fixtures,terraces}=sector
    const shape=shapeOf(b,ground)
    const profile=b.profile
    if (!district) {
      const blockKey=Math.floor(x/side)+32*Math.floor(z/side)
      if (!standIns.has(blockKey)) standIns.set(blockKey,[])
      standIns.get(blockKey)!.push([b.ring,b.h,tones(b) ?? {wall:new THREE.Color(profile?.wall??b.wall??'#eadfc7'),roof:new THREE.Color(profile?.cover??b.cover??(shape.kind==='flat'?'#aaa49b':'#927c6a'))}])
    }
    // The old town too goes through the generator of the façades, except the walls of the shops that have their own models.
    const generic=profile && !b.ring.some(p=>shopEdges?.has(p))
    if (district || generic) {
      apartmentBlock(sector,b,looks.get(houseKey(b))!,shape,mobile,ground,district,fronts?.[b.id])
      continue
    }
    const {bottom,eave,kind,planes,faces:parts}=shape, holes=b.holes??[]
    const detailed=z0<-495?Math.abs(x0-(-240+.35*(z0+450)))<(mobile?60:210):Math.abs(x0)<(mobile?195:378) && z0<495
    const choose=(list:THREE.Color[])=>list[Math.floor(tint()*list.length)].clone()
    const wall=new THREE.Color(profile?.wall??b.wall??'#eadfc7')
    const cover=new THREE.Color(profile?.cover??b.cover??(kind==='flat'?'#aaa49b':'#927c6a'))
    const tiled=tileTint(cover)
    const rough=wall.clone().lerp(raw,.72)
    const edge=choose(gutter), frame=choose(shutters)
    const parapet=kind==='flat'?.8:0
    const storey=profile?THREE.MathUtils.clamp((eave-buildingBase(b,ground))/profile.floors,2.85,3.8):3.15+tint()*.35
    const row=Math.floor(rand()*8)

    const sheet=profile?.sheet??b.sheet
    const ridge=cover.clone().lerp(clay,sheet?0:.15)
    const deck=kind==='flat' || sheet?cover:null
    for (const {plane,triangle} of parts) {
      const points=triangle.map((p):Vec=>[p[0],eave+planeHeight(plane,p),p[1]])
      if (deck && mobile) tri(walls,points,deck,up,[blank,blank,blank])
      else if (deck) tri(terraces,points,deck,up)
      else tri(roofs,points,tiled,up,triangle.map(p=>tileUV(p,plane)))
      ridges(fixtures,triangle,plane,planes,eave,ridge)
    }
    const accents=seeded(b.id+':fixtures')
    if (kind!=='flat' && detailed && accents()<.37) {
      for (const {plane,triangle:[a,c,d]} of parts) {
        const ac=dist(a,c), cd=dist(c,d), da=dist(d,a), perimeter=ac+cd+da
        const radius=Math.abs((c[0]-a[0])*(d[1]-a[1])-(c[1]-a[1])*(d[0]-a[0]))/perimeter
        if (!(radius>.89)) continue
        const centre=(i:number)=>(a[i]*cd+c[i]*da+d[i]*ac)/perimeter
        const x=centre(0), z=centre(1), angle=Math.atan2(plane[1],plane[0])
        const u=Math.cos(angle), v=Math.sin(angle)
        const pane=(w:number,h:number,rise:number,color:THREE.Color)=>{
          const at=(s:number,t:number):Vec=>{
            const p:Point=[x+u*t-v*s,z+v*t+u*s]
            return [p[0],eave+planeHeight(plane,p)+rise,p[1]]
          }
          quad(fixtures,at(-w,-h),at(w,-h),at(w,h),at(-w,h),color,up)
        }
        pane(.51,.66,.055,iron)
        pane(.44,.59,.085,glass)
        pane(.026,.59,.106,iron)
        break
      }
    }

    for (const [ring,hole] of [[b.ring,false],...holes.map(h=>[h,true])] as [Point[],boolean][]) {
      const sides=outline(ring,hole,b.party??[])
      sides.forEach(({a,b:c,normal,shared},i)=>{
        const length=Math.hypot(c[0]-a[0],c[1]-a[1])
        const joined=shared && b.flat && b.y!==undefined // parts of one large roof
        if (length<.02 || joined) return
        const facing:Vec=[normal[0],0,normal[1]]
        const spot=(t:number):Point=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t]
        const point=(t:number,y:number,out=0):Vec=>{
          const [x,z]=spot(t)
          return [x+normal[0]*out,y,z+normal[1]*out]
        }
        const cuts=roofBreaks(a,c,planes), tops=cuts.map(t=>eave+lift(planes,spot(t))+parapet)
        const low=Math.min(...tops), next=shared && !hole?b.over?.[b.party!.indexOf(i)]:undefined
        const hidden=next==null?bottom:Math.max(bottom,Math.min(low,next-.4))
        // A wall that rises a storey or more above the neighbours has windows of its own.
        const upper=shared && next!=null && length>4 && low-hidden>4.2
        const plain=shared && !upper || length<2
        const model=hole?undefined:fronts?.[b.id]?.[i]
        if (!model) for (let k=1;k<cuts.length;k++) {
          if (Math.max(tops[k-1],tops[k])<low+.02) continue
          quad(details,point(cuts[k-1],low),point(cuts[k],low),point(cuts[k],tops[k]),point(cuts[k-1],tops[k-1]),shared?rough:wall,facing)
        }
        if (model) (sector.fronts??=[]).push(model(sides[i],hidden,cuts,tops))
        else if (plain) {
          if (low>hidden+.02) quad(details,point(0,hidden),point(1,hidden),point(1,low),point(0,low),shared?rough:wall,facing)
        }
        else {
          const bays=Math.max(1,Math.round(length/(b.modern?3.9:3.3))), column=Math.floor(rand()*8)
          const middle=ground(...spot(.5))
          const street=Math.min(ground(...a),ground(...c),middle)-1.2
          const shop=shopEdges?.has(a)
          let base=upper?hidden:street
          if (shop) {
            const floors=Math.max(0,Math.floor((low-parapet-middle-2.95)/storey))
            base=low-parapet-floors*storey
            quad(details,point(0,street),point(1,street),point(1,base),point(0,base),wall,facing)
          }
          const top=low-parapet
          const grade=(from:number,to:number,out=0):[number,number]=>{
            let min=Infinity, max=-Infinity
            const samples=Math.max(2,Math.ceil((to-from)*length/.65))
            for (let j=0;j<=samples;j++) {
              const [x,,z]=point(from+(to-from)*j/samples,0,out), y=ground(x,z)
              min=Math.min(min,y)
              max=Math.max(max,y)
            }
            return [min,max]
          }
          const furnished=detailed && !hole && !upper
          const preferred=furnished?Math.floor(rand()*bays):0
          const doorColor=furnished && rand()<.5?wood:frame
          const wide=Math.min(.75,length/bays*.3)/length, narrow=.46/length, step=.24
          function doorway(bay:number,half:number) {
            const center=(bay+.5)/bays, casing=half+.14/length, left=center-casing, right=center+casing
            const [min,front]=grade(left,right,step)
            const foot=Math.max(front,grade(left,right,.04)[1],grade(left,right,.08)[1])+.025
            const head=Math.min(foot+2.91,top-.08)
            const [x,,z]=point(center,0,step)
            if (head-foot<2.15 || foot-ground(x,z)>.39 || foot-min>.82) return
            return {bay,center,half,left,right,foot,head}
          }
          const atBay=(bay:number)=>doorway(bay,wide)??doorway(bay,narrow)
          let entrance=furnished && !shop?atBay(preferred):undefined
          if (furnished && !shop) for (let offset=1;!entrance && offset<bays;offset++) {
            if (preferred-offset>=0) entrance=atBay(preferred-offset)
            if (!entrance && preferred+offset<bays) entrance=atBay(preferred+offset)
          }
          const limits=upper?null:Array.from({length:bays},(_,bay)=>{
            const [,groundAtWindow]=grade((bay+.16)/bays,(bay+.84)/bays)
            const clearance=entrance?.bay===bay?Math.max(groundAtWindow,entrance.head):groundAtWindow
            const height=Math.max(0,(top-clearance-.11)/storey), floors=Math.floor(height)
            return row+floors+(height>=floors+plasterSill((column+bay)%8,(row+floors)%8)?1:0)
          })
          if (parapet) quad(details,point(0,top),point(1,top),point(1,low),point(0,low),wall,facing)
          for (let from=0;from<bays;) {
            const limit=limits?.[from], columnStart=(column+from)%8
            let to=from+1
            while (to<bays && to-from<plasterSpan && limits?.[to]===limit) to++
            const u=(n:number)=>limit===undefined?n/8:plasterU(n,limit)
            const left=from/bays, right=to/bays, u0=u(columnStart), u1=u(columnStart+to-from)
            const v0=1-(row+(top-base)/storey)/8, v1=1-row/8
            const leftLow=point(left,base), rightLow=point(right,base), leftHigh=point(left,top), rightHigh=point(right,top)
            for (const [points,uv] of [
              [[leftLow,rightLow,rightHigh],[[u0,v0],[u1,v0],[u1,v1]]],
              [[leftLow,rightHigh,leftHigh],[[u0,v0],[u1,v1],[u0,v1]]]
            ] as [Vec[],Point[]][]) {
              const before=walls.colors.length
              tri(walls,points,wall,facing,uv)
              if (walls.colors.length===before) continue
              // Damp and dirt towards the street.
              for (let k=1;k<=3;k++) if (walls.positions.at(-3*k+1)!<top-.01) for (let j=1;j<=3;j++) walls.colors[walls.colors.length-3*k+3-j]*=.88
            }
            from=to
          }
          if (furnished) {
            if (entrance) {
              const {center,half,left,right,foot,head}=entrance
              quad(fixtures,point(left,foot,.04),point(right,foot,.04),point(right,head,.04),point(left,head,.04),slabColor,facing)
              quad(fixtures,point(center-half,foot,.08),point(center+half,foot,.08),point(center+half,head-.16,.08),point(center-half,head-.16,.08),doorColor,facing)
              const atGround=(t:number,out:number)=>{
                const p=point(t,0,out)
                p[1]=ground(p[0],p[2])-.06
                return p
              }
              quad(fixtures,point(left,foot),point(right,foot),point(right,foot,step),point(left,foot,step),slabColor,up)
              quad(fixtures,atGround(left,step),atGround(right,step),point(right,foot,step),point(left,foot,step),slabColor,facing)
              const along:Vec=[(c[0]-a[0])/length,0,(c[1]-a[1])/length]
              for (const [t,normal] of [[left,[-along[0],0,-along[2]]],[right,along]] as [number,Vec][])
                quad(fixtures,atGround(t,0),atGround(t,step),point(t,foot,step),point(t,foot),slabColor,normal)
            }
            const floorLimit=shop?base:ground(...spot((preferred+.5)/bays))+2.6
            if (length>2.6) for (let f=0;f<9;f++) {
              const floor=low-parapet-(f+1)*storey+storey*.1
              if (floor<floorLimit) break
              for (let bay=0;bay<bays;bay++) {
                if (!frenchWindow((column+bay)%8,(row+f)%8) || rand()<.22) continue
                const center=(bay+.5)/bays, half=Math.min(.59,length/bays*.22)/length
                const sill=floor+.14, head=floor+storey*.67
                const width=Math.min(.95,length/bays*.42)
                const left=center-width/length, right=center+width/length
                const clear=row+f<limits![bay] && [0,.39,.78].every(out=>floor-.13>grade(left,right,out)[1]+.06)
                if (rand()<.72) {
                  const frameColor=trim[Math.floor(tint()*trim.length)].clone().multiplyScalar(.92+tint()*.12)
                  if (clear) {
                    quad(fixtures,point(center-half-.035/length,head,.06),point(center+half+.035/length,head,.06),point(center+half+.035/length,head+.075,.06),point(center-half-.035/length,head+.075,.06),frameColor,facing)
                    quad(fixtures,point(center-half-.05/length,sill-.035,.13),point(center+half+.05/length,sill-.035,.13),point(center+half+.05/length,sill+.04,.13),point(center-half-.05/length,sill+.04,.13),frameColor,facing)
                  }
                }
                if (clear) balcony(sector,point,length,center,floor,width,facing)
                if (accents()<.13) {
                  const tint=canvas[Math.floor(accents()*canvas.length)]
                  if (!clear) continue
                  const l=center-half*1.48, r=center+half*1.48
                  const a=point(l,head-.33,.96), p=point(r,head-.33,.96)
                  quad(fixtures,point(l,head+.21),point(r,head+.21),p,a,tint,up)
                  quad(fixtures,a,p,point(r,head-.48,.96),point(l,head-.48,.96),tint,facing)
                }
              }
            }
            if (rand()<.35) {
              const left=.12/length, right=.24/length, foot=Math.max(base,grade(left,right,.1)[1])
              if (foot<low) quad(fixtures,point(left,foot,.1),point(right,foot,.1),point(right,low,.1),point(left,low,.1),edge,facing)
            }
          }
        }
        const exposed=!shared || next!=null && low>next+.6
        if (model?.parapet || !exposed || kind==='flat') return
        overhang(sides,i,cuts,planes,eave,hole,(corners,drop,plane)=>{
          const [p,q,r,t]=corners.map(([x,z],j):Vec=>[x,eave+planeHeight(plane,[x,z])+.03-drop[j],z])
          if (deck) quad(fixtures,p,q,r,t,deck,up)
          else {
            tri(eaves,[p,q,r],tiled,up,[corners[0],corners[1],corners[2]].map(v=>tileUV(v,plane)))
            tri(eaves,[p,r,t],tiled,up,[corners[0],corners[2],corners[3]].map(v=>tileUV(v,plane)))
          }
        },(a,b,c,d,soffit)=>quad(fixtures,a,b,c,d,edge,soffit?down:facing))
      })
    }

    if (deck && b.modern && Math.abs(signedArea(b.ring))>170 && (!b.flat || rand()<.2)) {
      const {triangle}=parts.reduce((best,part)=>Math.abs(signedArea(part.triangle))>Math.abs(signedArea(best.triangle))?part:best)
      const [x,z]=[0,1].map(i=>triangle.reduce((sum,p)=>sum+p[i],0)/3), [a,c]=b.ring
      const angle=Math.atan2(c[1]-a[1],c[0]-a[0])
      box(details,[x,eave,z],[4,2.6,3.1],angle,wall)
      box(details,[x,eave+2.6,z],[4.5,.16,3.6],angle,deck)
    }
    if (kind!=='flat' && Math.abs(signedArea(b.ring))>55 && rand()<.5) {
      const face=parts.find(({triangle:t})=>Math.abs(signedArea(t))>6)
      if (!face) continue
      const x=face.triangle.reduce((s,p)=>s+p[0],0)/3, z=face.triangle.reduce((s,p)=>s+p[1],0)/3
      const height=lift(planes,[x,z])
      if (height>.5) {
        const angle=Math.atan2(planes[0][1],planes[0][0])
        box(fixtures,[x,eave+height-.3,z],[.55,1.05,.42],angle,wall)
        box(fixtures,[x,eave+height+.75,z],[.7,.12,.56],angle,cover)
      }
    }
  }

  const material=(map:THREE.Texture|null,kind:'tiles'|'plaster'|'render'|'remote')=>
    weather(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,map}),kind)
  const facade=cellAtlas(material(surface('palazzi'),'render'),!district), front=prospetti(mobile), perforated=prospetti(mobile,true)
  let measured:THREE.Material|undefined, measuredRelief:THREE.Material|undefined
  const wallsMaterial=(geo:THREE.BufferGeometry)=>{
    if (!geo.hasAttribute('opening')) return front
    if (!measured) {
      measured=prospetti(mobile,false,true)
      measured.shadowSide=front.shadowSide
    }
    return measured
  }
  const reliefMaterial=(geo:THREE.BufferGeometry)=>
    geo.hasAttribute('opening')?measuredRelief??=prospetti(mobile,true,true):perforated
  surface('insegne')
  const roof=material(surface('roof'),'tiles'), plain=material(null,district?'render':'plaster')
  const concrete=weather(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,shadowSide:THREE.BackSide}),'render')
  // Where flat roofs share a draw call with walls, cast only back faces to avoid self-shadowing.
  if (district || mobile) facade.shadowSide=front.shadowSide=THREE.BackSide
  // The roofs and plain walls of a 1 km block give way to simple buildings at `afar`. Bays have a closer switch of their own.
  const blocks=new Map<number,Sector[]>()
  for (const sector of zones.values()) {
    settlePanels(sector)
    const key=Math.floor(sector.x/side)+32*Math.floor(sector.z/side)
    if (!blocks.has(key)) blocks.set(key,[])
    blocks.get(key)!.push(sector)
  }
  const add=(name:string,geo:THREE.BufferGeometry,look:THREE.Material,data:object={},castShadow=true,parent=scene)=>{
    const mesh=new THREE.Mesh(geo,look)
    mesh.name=name
    Object.assign(mesh.userData,data)
    mesh.castShadow=castShadow
    mesh.receiveShadow=true
    parent.add(mesh)
  }
  // The relief of `fixtures` shows only within `close`, the plain boxes within `tall`, the eaves within `reach`.
  const reach=mobile?220:700, close=mobile?district?300:180:680, tall=mobile?420:680, afar=mobile?1200:2600
  const cells=[500,250,250/3]
  const near=distanzaRilievi(mobile), sectorsAt=near+(mobile?12:15)
  const bare=600, remote=distantWindows(material(null,'remote'))
  remote.shadowSide=THREE.BackSide
  const reliefReach=mobile?{ask:50,drop:80}:{ask:100,drop:230}
  /**
   * Phones: the relief costs a hundred times the flat bays, so it comes in cells of 83 m. The walls around stay flat, in the largest squares
   * that hold no cell with relief, each with a threshold of its own. The squares of 500 m pick their bays from the vertices of the
   * whole block, the cells from those of their square of 250 m, and are stored with them.
   */
  function split(raw:Bays[],flat:Bays[],whole:THREE.BufferGeometry,name:string,parent:THREE.Object3D) {
    const walls=join(flat,raw), {positions:p,origini}=walls, full=origini?join(raw):walls
    const divide=(bays:number[],size:number)=>{
      const squares=new Map<string,number[]>()
      for (const v of bays) {
        const source=origini?.[v/6]??v, positions=full.positions
        const where=Math.floor(positions[3*source]/size)+' '+Math.floor(positions[3*source+2]/size)
        if (!squares.has(where)) squares.set(where,[])
        squares.get(where)!.push(v)
      }
      return squares
    }
    const cut=({positions,colors,uv,bay,aperture,misure}:Bays,bays:number[]):Bays=>{
      const take=(from:number[],n:number)=>bays.flatMap(v=>from.slice(n*v,n*v+6*n))
      const result:Bays={...makeBatch(),positions:take(positions,3),colors:take(colors,3),uv:take(uv,2),bay:take(bay,4)}
      if (aperture || misure) bays.forEach((v,i)=>{
        const a=aperture?.get(v), m=misure?.get(v)
        if (a) (result.aperture??=new Map()).set(6*i,a)
        if (m) (result.misure??=new Map()).set(6*i,m)
      })
      return result
    }
    // The six vertices of each bay, among those of `geo`.
    const pick=(geo:THREE.BufferGeometry,starts:number[])=>{
      const part=new THREE.BufferGeometry()
      for (const [key,attribute] of Object.entries(geo.attributes)) part.setAttribute(key,attribute)
      part.setIndex(starts.flatMap(v=>[v,v+1,v+2,v+3,v+4,v+5]))
      const position=geo.getAttribute('position'), box=new THREE.Box3(), at=new THREE.Vector3()
      for (const i of part.index!.array) box.expandByPoint(at.fromBufferAttribute(position,i))
      part.boundingBox=box
      part.boundingSphere=box.getBoundingSphere(new THREE.Sphere())
      return part
    }
    const nest=(zone:THREE.Box3,at:number,parent:THREE.Object3D)=>{
      const group=new THREE.Group()
      group.userData={zone,range:at}
      parent.add(group)
      return group
    }
    const all=Array.from({length:p.length/18},(_,i)=>6*i), [large,middle,small]=cells
    for (const [,bays] of divide(all,large)) {
      const zone=boundsOf(cut(walls,bays))
      add('Prospetti di settore',pick(whole,bays),wallsMaterial(whole),{block:name,zone,beyond:near+8},false,parent)
      const quarter=nest(zone,near+8,parent)
      for (const [where,list] of divide(bays,middle)) {
        const square=cut(walls,list), zone=boundsOf(square), geo=geometry([square]), block=name+' · '+where
        add('Prospetti di settore',geo,wallsMaterial(geo),{block,reach:reliefReach,zone,beyond:near+4},false,quarter)
        const inner=nest(zone,near+4,quarter), number=new Map(list.map((v,i)=>[v,6*i]))
        for (const [,own] of divide(list,small)) {
          const cell=cut(full,origini?[...new Set(own.map(v=>origini[v/6]))]:own), zone=boundsOf(cell), detail=rilievi(cell)
          add('Prospetti di settore',pick(geo,own.map(v=>number.get(v)!)),wallsMaterial(geo),{block,reach:reliefReach,...detail?{zone,beyond:near}:{}},false,inner)
          if (!detail) continue
          const visible={zone,range:near,reach:reliefReach,square:125}
          add('Prospetti forati',detail[0],reliefMaterial(detail[0]),visible,false,inner)
          add('Rilievi delle aperture',detail[1],plain,visible,false,inner)
        }
      }
    }
  }
  for (const [key,sectors] of blocks) {
    const zone=new THREE.Box3()
    for (const {walls,roofs,terraces,prospetti} of sectors) for (const batch of [walls,roofs,terraces,prospetti]) zone.union(boundsOf(batch))
    for (const {eaves,details,fixtures,rails,parapets,fronts,reliefs} of sectors) {
      // The coping of a flat roof.
      if (reliefs.positions.length && !mobile) add('Rilievi',geometry([reliefs]),plain,{zone:boundsOf(reliefs),range:70})
      if (fronts) for (const front of fronts) {
        if (!district) Object.assign(front.userData,{zone,range:afar})
        scene.add(front)
      }
      if (eaves.positions.length) add('Gronde',geometry([eaves]),roof,{zone:boundsOf(eaves),range:reach},false)
      const plainCount=details.positions.length/3
      if (!plainCount && !fixtures.positions.length) continue
      const whole=geometry([details,fixtures])
      // The distance is measured to the box, not to the sphere around a sector, which reaches 180 m further.
      const own=whole.boundingBox ?? (whole.computeBoundingBox(), whole.boundingBox!)
      if (parapets.positions.length) add('Parapetti',geometry([parapets]),parapet,{zone:own,range:close})
      if (rails.positions.length) add('Ringhiere',geometry([rails]),railing,{zone:own,range:close})
      if (!fixtures.positions.length) add('Dettagli',whole,plain,{zone:own,range:tall,solid:true})
      else {
        add('Dettagli',whole,plain,{zone:own,range:close})
        if (plainCount && close<tall) add('Dettagli',share(whole,0,plainCount),plain,{zone:own,beyond:close,range:tall},false)
      }
    }
    for (const [name,layer,look] of [['Facciate','walls',facade],['Tetti','roofs',roof],['Terrazze','terraces',concrete]] as const) {
      const batches=sectors.map(s=>s[layer]).filter(b=>b.positions.length)
      if (batches.length) add(name,geometry(batches),look,district?{}:{zone,range:afar})
    }
    const raw=sectors.map(s=>s.prospetti).filter(b=>b.positions.length)
    const bays=raw.map(dividiProspetti)
    if (bays.length) {
      const versions=bays.map((flat,i)=>({flat,detail:rilievi(raw[i])})), detailed=versions.some(v=>v.detail)
      const gate=district?{}:{zone,range:afar}
      // One draw for the whole block from afar, and the same walls for the shadow map at every distance.
      const whole=geometry(bays), name=`prospetti ${area.x} ${key}`
      if (mobile) {
        // On phones the bare walls take the wide shadow map at every distance, and the view from `bare` metres on.
        add('Muri',geometry([bareWalls(raw)]),remote,{...gate,zone,beyond:bare,shadow:'wide'})
        add('Prospetti',whole,wallsMaterial(whole),{zone,range:bare,shadow:'sharp',...detailed?{beyond:sectorsAt,block:name}:{}})
      }
      else add('Prospetti',whole,wallsMaterial(whole),{...gate,...detailed?{zone,beyond:sectorsAt}:{}})
      if (detailed) {
        const group=new THREE.Group()
        group.userData={zone,range:sectorsAt}
        if (district) scene.add(group)
        else {
          const block=new THREE.Group()
          block.userData=gate
          scene.add(block)
          block.add(group)
        }
        if (mobile) split(raw,bays,whole,name,group)
        else for (const {flat,detail} of versions) {
          const cell=boundsOf(flat)
          const geo=geometry([flat])
          add('Prospetti di settore',geo,wallsMaterial(geo),{reach:reliefReach,...detail?{zone:cell,beyond:near}:{}},false,group)
          if (detail) {
            const visible={zone:cell,range:near,reach:reliefReach}
            add('Prospetti forati',detail[0],reliefMaterial(detail[0]),visible,false,group)
            add('Rilievi delle aperture',detail[1],plain,visible,false,group)
          }
        }
      }
    }
    if (!district && !zone.isEmpty()) addContext(scene,standIns.get(key)!,ground,area,{zone,beyond:afar},mobile,true)
  }
  facadeDetails(scene,notes,mobile,ground)
}

const pane=new THREE.Color(.1,.1,.105)
/** Phones: the walls of the bays from where a window is under a pixel, one quad for each straight stretch, with the mean of wall and openings. */
export function bareWalls(flat:Sector['prospetti'][]) {
  const out=makeBatch()
  type Stretch={from:number[], to:number[], low:number, high:number, color:THREE.Color, length:number, flip:boolean}
  let open:Stretch|undefined
  const near=(p:number[],q:number[])=>Math.hypot(p[0]-q[0],p[1]-q[1])<.02
  const close=()=>{
    if (!open) return
    const {from:[ax,az],to:[bx,bz],low,high,color,length,flip}=open, c=color.multiplyScalar(1/length), side=flip?1:-1
    quad(out,[ax,low,az],[bx,low,bz],[bx,high,bz],[ax,high,az],c,[side*(bz-az),0,side*(ax-bx)])
    open=undefined
  }
  for (const {positions:p,uv,colors,bay,misure} of flat) for (let v=0;v<p.length/3;v+=6) {
    const foot=uv[2*v+3]===uv[2*v+1]?v+1:v+2, code=unpack(bay.slice(4*v,4*v+4)), {width,storey,floors,column,top,ground,groundHeight}=code
    const from=[p[3*v],p[3*v+2]], to=[p[3*foot],p[3*foot+2]], ys=[0,1,2,3,4,5].map(k=>p[3*(v+k)+1]), low=Math.min(...ys), high=Math.max(...ys)
    let dark='SAGHFX'.includes(ground)?.6*width*Math.min(2.6,groundHeight):ground==='.'?0:2.6
    const reading=misure?.get(v)
    if (reading) for (const m of reading.aperture.values()) dark+=(m.right-m.left)*(m.head-m.bottom)
    for (let j=0;j<floors;j++) {
      if (reading && reading.skip&(1<<(floors-1-j))) continue
      const a=apertura(letteraAl(column,top,code.exceptions,j),width,storey,j===0)
      if (a) dark+=a.width*(a.high-a.low)
    }
    const length=Math.hypot(to[0]-from[0],to[1]-from[1]), color=new THREE.Color(colors[3*v],colors[3*v+1],colors[3*v+2]).lerp(pane,Math.min(.6,dark/Math.max(1,length*(high-low)))).multiplyScalar(length)
    if (open) {
      const {from:a,to:b}=open, l=Math.hypot(b[0]-a[0],b[1]-a[1]), straight=Math.abs((b[0]-a[0])*(to[1]-from[1])-(b[1]-a[1])*(to[0]-from[0]))<.03*l*length
      if (straight && open.flip===code.flip && Math.abs(open.high-high)<.3 && (near(b,from) || near(a,to))) {
        if (near(b,from)) open.to=to
        else open.from=from
        open.low=Math.min(open.low,low)
        open.color.add(color)
        open.length+=length
        continue
      }
      close()
    }
    open={from,to,low,high,color,length,flip:code.flip}
  }
  close()
  return out
}

type Bays=Sector['prospetti']&{origini?:number[]} // Original bay of each flat quad, for the near cells on phones.

function dividiProspetti(batch:Sector['prospetti']):Bays {
  const {positions:p,uv,colors,bay,misure}=batch
  if (!misure?.size) return batch
  const origini:number[]=[], aperture=new Map<number,AperturaShader>()
  const out:Bays={...makeBatch(),bay:[],origini,aperture}
  for (let v=0;v<p.length/3;v+=6) {
    const m=misure.get(v)
    if (!m) {
      origini.push(v)
      out.positions.push(...p.slice(3*v,3*v+18))
      out.colors.push(...colors.slice(3*v,3*v+18))
      out.bay.push(...bay.slice(4*v,4*v+24))
      out.uv.push(...uv.slice(2*v,2*v+12))
      continue
    }
    const code=bay.slice(4*v,4*v+4), bottom=uv[2*v+1], atFoot=uv[2*v+3]===bottom, foot=atFoot?v+1:v+2, head=atFoot?v+2:v+1
    const width=uv[2*foot], top=uv[2*head+1], x=p[3*v], z=p[3*v+2]
    const dx=p[3*foot]-x, dz=p[3*foot+2]-z, floor=p[3*v+1]-bottom
    const rect=(left:number,right:number,low:number,high:number,a:AperturaShader)=>{
      origini.push(v)
      aperture.set(out.positions.length/3,a)
      for (let i=v;i<v+6;i++) {
        const s=uv[2*i]===0?left:right, h=uv[2*i+1]===bottom?low:high
        out.positions.push(x+dx*s/width,floor+h,z+dz*s/width)
        out.colors.push(colors[3*i],colors[3*i+1],colors[3*i+2])
        out.uv.push(s,h)
        out.bay.push(...code)
      }
    }
    const wall={skip:m.skip}
    const contorni=Array.from(m.aperture.values(),a=>a.contorno)
    pareteForata(width,bottom,top,contorni,(l,r,low,high)=>rect(l,r,low,high,wall))
    for (const [piano,misura] of m.aperture) {
      const {left,right,bottom,head}=misura.contorno
      rect(left,right,bottom,head,{skip:m.skip,piano,misura})
    }
  }
  return out
}

const join=(list:Bays[],raw=list):Bays=>{
  const result:Bays={positions:list.flatMap(b=>b.positions),colors:list.flatMap(b=>b.colors),uv:list.flatMap(b=>b.uv),bay:list.flatMap(b=>b.bay)}
  const expanded=list.some(b=>b.origini)
  let offset=0, source=0
  for (const [i,batch] of list.entries()) {
    batch.aperture?.forEach((a,v)=>(result.aperture??=new Map()).set(offset+v,a))
    batch.misure?.forEach((a,v)=>(result.misure??=new Map()).set(offset+v,a))
    if (expanded) {
      const origins=result.origini??=[]
      for (let v=0;v<batch.positions.length/18;v++) origins.push(source+(batch.origini?.[v]??6*v))
    }
    offset+=batch.positions.length/3
    source+=raw[i].positions.length/3
  }
  return result
}
function boundsOf({positions}:Pick<Batch,'positions'>) {
  const box=new THREE.Box3(), p=new THREE.Vector3()
  for (let i=0;i<positions.length;i+=3) box.expandByPoint(p.fromArray(positions,i))
  return box
}

/** The vertices of `whole` in the given [from,to) ranges, drawn through an index over the same buffers. */
function share(whole:THREE.BufferGeometry,...ranges:number[]) {
  const geo=new THREE.BufferGeometry(), count=whole.getAttribute('position').count
  for (const [key,attribute] of Object.entries(whole.attributes)) geo.setAttribute(key,attribute)
  whole.computeBoundingBox()
  whole.computeBoundingSphere()
  geo.boundingBox=whole.boundingBox
  geo.boundingSphere=whole.boundingSphere
  if (ranges.length===2 && ranges[0]===0) {
    geo.setDrawRange(0,ranges[1])
    return geo
  }
  const index=new (count>65535?Uint32Array:Uint16Array)(ranges.reduce((n,v,i)=>n+(i%2?v:-v),0))
  let n=0
  for (let r=0;r<ranges.length;r+=2) for (let v=ranges[r];v<ranges[r+1];v++) index[n++]=v
  return geo.setIndex(new THREE.BufferAttribute(index,1))
}

export function geometry(batches:Batch[]) {
  const geo=new THREE.BufferGeometry()
  for (const [name,key,size] of [['position','positions',3],['color','colors',3],['uv','uv',2],['bay','bay',4]] as const) {
    const array=new Float32Array(batches.reduce((sum,b)=>sum+(b[key]?.length??0),0))
    if (!array.length) continue
    batches.reduce((offset,b)=>{ array.set(b[key]??[],offset); return offset+(b[key]?.length??0) },0)
    geo.setAttribute(name,new THREE.BufferAttribute(array,size))
  }
  if (batches.some(b=>b.aperture?.size)) {
    const faces:[number,number,AperturaShader][]=[]
    let offset=0
    for (const batch of batches) {
      batch.aperture?.forEach((a,v)=>faces.push([offset+v,6,a]))
      offset+=batch.positions.length/3
    }
    attributiAperture(geo,faces)
  }
  geo.computeVertexNormals()
  return geo
}
