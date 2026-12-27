import * as THREE from 'three'
import { cellAtlas, frenchWindow, surface, weather } from './materials.ts'
import { dist, random, type Ground, type Point } from './geo.ts'
import { lift, planeAt, planeHeight, roofBreaks, roofPlanes, roofTriangles, type Plane, type RoofKind } from './roofs.ts'
import { center, east, north, west } from './areas.ts'
import { eastern, houseKey, westBuilding, westLooks } from './palazzi.ts'

export type Building = {
  id: string
  ring: Point[]
  holes?: Point[][]
  h: number
  source: string
  party?: number[]
  // For each party side, the lowest roof of the neighbours along it. Null if unknown.
  over?: (number|null)[]
  // Measured planes, relative to the first corner, with absolute heights.
  roof?: Plane[]
  // Parts with the same number belong to one house.
  look?: number
  y?: number
  modern?: true
  flat?: true
}

export type Vec=[number,number,number]
export type Batch={ positions:number[],colors:number[],uv:number[] }
// `details` hold plain walls and boxes that stay visible from afar, `fixtures` the small relief that only shows up close.
export type Sector=Record<'walls'|'roofs'|'eaves'|'details'|'fixtures'|'terraces',Batch>&{ x:number, z:number }
export type Shape={ bottom:number, eave:number, top:number, kind:RoofKind, planes:Plane[], faces:ReturnType<typeof roofTriangles> }

const palette=(...hex:string[])=>hex.map(c=>new THREE.Color(c))
const plaster=palette('#d9ccb3','#cfc0a4','#e4dac6','#c4b8a3','#bcb3a4','#d8c598','#e6dab4','#d3b27c','#dcc3a6','#d7ab8e','#c9b79c','#e9e3d6','#b5a78f','#dfcfb4','#ad9f89','#cda78a')
const freshPlaster=palette('#ead9b0','#e5c98f','#e9e4da','#dcb79a','#d9d3c8','#e3c7a8','#cf9f86','#efe3c4')
const tiles=palette('#cbb7a3','#bfa995','#d3c3b0','#c0a08a','#b7a596','#c9b09b','#d1baa5','#b29f8f','#c4a591','#cab4a0')
const newTiles=palette('#cf9076','#c5836a','#d29c80')
const roofSamples:Record<string,string>={
  '37ab3237bb5d477b-0:1':'#c09275','37ab3237bb5d477b-0:2':'#b09d86','37ab3237bb5d477b-0:3':'#a99983',
  '37ab3237bb5d477b-0:4':'#b5a28a','37ab3237bb5d477b-0:5':'#a5957f','37ab3237bb5d477b-0:6':'#c49a7b',
  '37ab3237bb5d477b-0:7':'#aa9881','37ab3237bb5d477b-0:8':'#b5a087','37ab3237bb5d477b-0:9':'#b39c82',
  '37ab3237bb5d477b-0:10':'#b79f83','37ab3237bb5d477b-0:11':'#ab977f','37ab3237bb5d477b-0:13':'#d4ae92',
  '37ab3237bb5d477b-0:16':'#a08a75','37ab3237bb5d477b-0:20':'#cda689','37ab3237bb5d477b-0:21':'#c59e83',
  '37ab3237bb5d477b-0:23':'#a2947e','37ab3237bb5d477b-0:26':'#b29d84','37ab3237bb5d477b-0:29':'#c0aa8f',
}
const terraceSamples=new Map([['37ab3237bb5d477b-0:24',new THREE.Color('#d6bea0')]])
const membrane=palette('#b9b1a4','#a8a49b','#c6bfb2','#b5a08d'), terrace=palette('#bfbbb2','#a5a29b','#b3afa7','#93918c','#ae998a','#ccc8c0','#a89d90')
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

export function buildingBase(b:Building,ground:Ground) {
  return b.y ?? b.ring.reduce((sum,[x,z])=>sum+ground(x,z),0)/b.ring.length
}

const shapes=new WeakMap<Building,Shape>()
function shapeOf(b:Building,ground:Ground):Shape {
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
  const kind:RoofKind=b.flat?'flat':b.modern && pick<.47?'flat':area<62 || pick>.84?'mono':(attached?pick<.3:pick<.62)?'hip':'gable'
  const {planes,rise}=roofPlanes(b.ring,kind,b.y===undefined?.27+rand()*.11:.31,rand)
  const levels=b.ring.map(([x,z])=>ground(x,z))
  // On a slope the uphill side must still show a wall.
  const eave=Math.max(buildingBase(b,ground)+h-rise,Math.max(...levels)+2.3)
  const shape={bottom:Math.min(...levels)-1.2,eave,top:eave+rise,kind,planes,faces:roofTriangles(b.ring,b.holes??[],planes)}
  shapes.set(b,shape)
  return shape
}

export function buildingTop(b:Building,ground:Ground) {
  const {top,kind}=shapeOf(b,ground)
  return top+(b.modern && kind==='flat'?2.85:.95)
}

export const makeBatch=():Batch=>({positions:[],colors:[],uv:[]})
// Faces are wound towards `facing`: the shadow bias follows the normals.
export function tri(batch:Batch,[a,b,c]:Vec[],color:THREE.Color,facing:Vec,uv?:Point[]) {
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
export function outline(ring:Point[],hole:boolean,party:number[]) {
  const turn=(Math.sign(signedArea(ring)) || 1)*(hole?-1:1)
  return ring.map((a,i):Wall=>{
    const b=ring[(i+1)%ring.length], length=Math.hypot(b[0]-a[0],b[1]-a[1]) || 1
    return {a,b,normal:[(b[1]-a[1])/length*turn,-(b[0]-a[0])/length*turn],shared:!hole && party.includes(i)}
  })
}

function balcony(out:Batch,point:(t:number,y:number,d?:number)=>Vec,length:number,t:number,y:number,half:number,facing:Vec) {
  const l=t-half/length, r=t+half/length, depth=.78
  const strip=(from:number,to:number,low:number,high:number,color:THREE.Color)=>
    quad(out,point(from,low,depth),point(to,low,depth),point(to,high,depth),point(from,high,depth),color,facing)
  quad(out,point(l,y,.02),point(r,y,.02),point(r,y,depth),point(l,y,depth),slabColor,up)
  strip(l,r,y-.13,y,slabColor)
  strip(l,r,y+.86,y+.93,iron)
  for (const s of [l,r]) quad(out,point(s,y+.86,0),point(s,y+.86,depth),point(s,y+.93,depth),point(s,y+.93,0),iron,[(s===r?1:-1)*-facing[2],0,(s===r?1:-1)*facing[0]])
  const posts=Math.max(3,Math.round(half*2/.42))
  for (let k=0;k<=posts;k++) {
    const pos=l+(r-l)*k/posts
    strip(pos-.018/length,pos+.018/length,y,y+.88,iron)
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

export function addBuildings(scene:THREE.Object3D,data:Building[],ground:Ground,mobile=false,area=center,shopEdges?:Set<Point>) {
  const zones=new Map<number,Sector>(), looks=[west,north,east].includes(area)?westLooks(data,area===east?eastern:undefined):null
  for (const b of data) {
    if (b.ring.length<3 || Math.abs(signedArea(b.ring))<3 || !b.roof && b.h<2) continue
    const rand=seeded(b.id), tint=b.look!==undefined?seeded(b.id.split(':')[0]+':'+b.look):b.y===undefined?rand:seeded(b.id.split(':')[0]), [x0,z0]=b.ring[0]
    const x=Math.floor(x0/250), z=Math.floor(z0/250), key=x+32*z
    if (!zones.has(key)) zones.set(key,{x,z,walls:makeBatch(),roofs:makeBatch(),eaves:makeBatch(),details:makeBatch(),fixtures:makeBatch(),terraces:makeBatch()})
    const sector=zones.get(key)!, {walls,roofs,eaves,details,fixtures,terraces}=sector
    const shape=shapeOf(b,ground)
    if (looks) {
      westBuilding(sector,b,looks.get(houseKey(b))!,shape,mobile,ground)
      continue
    }
    const {bottom,eave,kind,planes,faces:parts}=shape, holes=b.holes??[]
    const detailed=z0<-495?Math.abs(x0-(-240+.35*(z0+450)))<(mobile?60:210):Math.abs(x0)<(mobile?195:378) && z0<495
    const choose=(list:THREE.Color[])=>list[Math.floor(tint()*list.length)].clone()
    const wall=choose(b.modern || tint()<.13?freshPlaster:plaster).multiplyScalar(.93+tint()*.12)
    const cover=choose(kind==='flat'?membrane:tint()<(b.modern?.4:.1)?newTiles:tiles)
    const sample=roofSamples[b.id]
    if (sample) cover.set(sample)
    cover.multiplyScalar(.93+tint()*.12)
    const rough=wall.clone().lerp(raw,.72)
    const edge=choose(gutter), frame=choose(shutters)
    const storey=3.15+tint()*.35, parapet=kind==='flat'?.8:0
    const row=Math.floor(rand()*8)

    const ridge=cover.clone().lerp(clay,.62)
    const deck=kind==='flat'?(terraceSamples.get(b.id)??(b.modern?choose(terrace):null)):null
    for (const {plane,triangle} of parts) {
      const points=triangle.map((p):Vec=>[p[0],eave+planeHeight(plane,p),p[1]])
      if (deck) tri(terraces,points,deck,up)
      else tri(roofs,points,cover,up,triangle.map(p=>tileUV(p,plane)))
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
        for (let k=1;k<cuts.length;k++) {
          if (Math.max(tops[k-1],tops[k])<low+.02) continue
          quad(details,point(cuts[k-1],low),point(cuts[k],low),point(cuts[k],tops[k]),point(cuts[k-1],tops[k-1]),shared?rough:wall,facing)
        }
        if (plain) {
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
          const uv=(t:number,y:number):Point=>[(column+t*bays)/8,1-(row+(low-parapet-y)/storey)/8]
          const top=low-parapet, corners:[number,number][]=[[0,base],[1,base],[1,top],[0,top]]
          if (parapet) quad(details,point(0,top),point(1,top),point(1,low),point(0,low),wall,facing)
          for (const loop of [[0,1,2],[0,2,3]]) {
            const before=walls.colors.length
            tri(walls,loop.map(j=>point(...corners[j])),wall,facing,loop.map(j=>uv(...corners[j])))
            if (walls.colors.length===before) continue
            // Damp and dirt towards the street.
            for (let k=1;k<=3;k++) if (walls.positions.at(-3*k+1)!<top-.01) for (let j=1;j<=3;j++) walls.colors[walls.colors.length-3*k+3-j]*=.76
          }
          if (detailed && !hole && !upper) {
            const d=(Math.floor(rand()*bays)+.5)/bays, half=Math.min(.75,length/bays*.3)/length, foot=ground(...spot(d))-.3
            const casing=half+.14/length
            const door=rand()<.5?wood:frame
            if(!shop) {
              quad(fixtures,point(d-casing,foot,.04),point(d+casing,foot,.04),point(d+casing,foot+2.91,.04),point(d-casing,foot+2.91,.04),slabColor,facing)
              quad(fixtures,point(d-half,foot,.08),point(d+half,foot,.08),point(d+half,foot+2.75,.08),point(d-half,foot+2.75,.08),door,facing)
            }
            if (length>2.6) for (let f=0;f<9;f++) {
              const floor=low-parapet-(f+1)*storey+storey*.1
              if (floor<(shop?base:foot+2.9)) break
              for (let bay=0;bay<bays;bay++) {
                if (!frenchWindow((column+bay)%8,(row+f)%8) || rand()<.22) continue
                const center=(bay+.5)/bays, half=Math.min(.59,length/bays*.22)/length
                const sill=floor+.14, head=floor+storey*.67
                if (rand()<.72) {
                  const frameColor=trim[Math.floor(tint()*trim.length)].clone().multiplyScalar(.92+tint()*.12)
                  quad(fixtures,point(center-half-.035/length,head,.06),point(center+half+.035/length,head,.06),point(center+half+.035/length,head+.075,.06),point(center-half-.035/length,head+.075,.06),frameColor,facing)
                  quad(fixtures,point(center-half-.05/length,sill-.035,.13),point(center+half+.05/length,sill-.035,.13),point(center+half+.05/length,sill+.04,.13),point(center-half-.05/length,sill+.04,.13),frameColor,facing)
                }
                balcony(fixtures,point,length,(bay+.5)/bays,floor,Math.min(.95,length/bays*.42),facing)
                if (accents()<.13) {
                  const tint=canvas[Math.floor(accents()*canvas.length)]
                  const l=center-half*1.48, r=center+half*1.48
                  const a=point(l,head-.33,.96), p=point(r,head-.33,.96)
                  quad(fixtures,point(l,head+.21),point(r,head+.21),p,a,tint,up)
                  quad(fixtures,a,p,point(r,head-.48,.96),point(l,head-.48,.96),tint,facing)
                }
              }
            }
            if (rand()<.35) quad(fixtures,point(.12/length,base,.1),point(.24/length,base,.1),point(.24/length,low,.1),point(.12/length,low,.1),edge,facing)
          }
        }
        const exposed=!shared || next!=null && low>next+.6
        if (!exposed || kind==='flat') return
        overhang(sides,i,cuts,planes,eave,hole,(corners,drop,plane)=>{
          const [p,q,r,t]=corners.map(([x,z],j):Vec=>[x,eave+planeHeight(plane,[x,z])+.03-drop[j],z])
          tri(eaves,[p,q,r],cover,up,[corners[0],corners[1],corners[2]].map(v=>tileUV(v,plane)))
          tri(eaves,[p,r,t],cover,up,[corners[0],corners[2],corners[3]].map(v=>tileUV(v,plane)))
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

  const material=(map:THREE.Texture|null,kind:'tiles'|'plaster'|'render')=>
    weather(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,map}),kind)
  const facade=looks?cellAtlas(material(surface('palazzi'),'render')):material(surface('plaster'),'plaster'), roof=material(surface('roof'),'tiles'), plain=material(null,looks?'render':'plaster')
  const concrete=weather(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,shadowSide:THREE.BackSide}),'render')
  // The west keeps its grey and flat roofs among the walls: without this they shade themselves in stripes.
  if (looks) facade.shadowSide=THREE.BackSide
  // Neighbouring sectors share their buffers: from afar one call draws the whole block.
  const blocks=new Map<number,Sector[]>(), side=4
  for (const sector of zones.values()) {
    const key=Math.floor(sector.x/side)+32*Math.floor(sector.z/side)
    if (!blocks.has(key)) blocks.set(key,[])
    blocks.get(key)!.push(sector)
  }
  const add=(name:string,geo:THREE.BufferGeometry,look:THREE.Material,data:object={},castShadow=true)=>{
    const mesh=new THREE.Mesh(geo,look)
    mesh.name=name
    Object.assign(mesh.userData,data)
    mesh.castShadow=castShadow
    mesh.receiveShadow=true
    scene.add(mesh)
  }
  // Beyond `reach` a block of sectors is one call; the relief of `fixtures` shows only within `close`, the plain boxes within `tall`.
  // The balconies of the painted blocks are solid parapets a storey tall: they count for more than the railings of the old town.
  const reach=mobile?300:700, close=mobile?looks?300:180:680, tall=mobile?420:680, covered=new Map<Batch,number>()
  for (const sectors of blocks.values()) {
    const zone=new THREE.Box3()
    for (const {roofs,eaves,details,fixtures} of sectors) {
      covered.set(roofs,roofs.positions.length/3)
      for (const key of ['positions','colors','uv'] as const) for (const v of eaves[key]) roofs[key].push(v)
      const plainCount=details.positions.length/3
      if (!plainCount && !fixtures.positions.length) continue
      const whole=geometry([details,fixtures])
      // The distance is measured to the box, not to the sphere around a sector, which reaches 180 m further.
      const zone=whole.boundingBox ?? (whole.computeBoundingBox(), whole.boundingBox!)
      if (!fixtures.positions.length) add('Dettagli',whole,plain,{zone,range:tall})
      else {
        add('Dettagli',whole,plain,{zone,range:close})
        if (plainCount && close<tall) add('Dettagli',share(whole,0,plainCount),plain,{zone,beyond:close,range:tall},false)
      }
    }
    for (const [name,layer,look] of [['Facciate','walls',facade],['Tetti','roofs',roof],['Terrazze','terraces',concrete]] as const) {
      const batches=sectors.map(s=>s[layer]).filter(b=>b.positions.length)
      if (!batches.length) continue
      const whole=geometry(batches)
      if (batches.length===1) {
        if (name==='Tetti') whole.userData.covered=covered.get(batches[0])
        add(name,whole,look)
        continue
      }
      let start=0
      // What the block draws from afar: the roofs without their eaves.
      const far:number[]=[]
      for (const batch of batches) {
        const count=batch.positions.length/3, geo=new THREE.BufferGeometry()
        for (const [key,attribute] of Object.entries(whole.attributes)) geo.setAttribute(key,attribute)
        geo.setDrawRange(start,count)
        // Three would bound the whole shared buffer.
        const own=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute((whole.getAttribute('position').array as Float32Array).subarray(start*3,(start+count)*3),3))
        own.computeBoundingBox()
        own.computeBoundingSphere()
        geo.boundingBox=own.boundingBox
        geo.boundingSphere=own.boundingSphere
        zone.union(own.boundingBox!)
        if (name==='Tetti') geo.userData.covered=covered.get(batch)
        add(name,geo,look,{zone,range:reach},false)
        far.push(start,start+(name==='Tetti'?covered.get(batch)!:count))
        start+=count
      }
      if (far.reduce((n,v,i)=>n+(i%2?v:-v),0)===start) {
        // Casting from the block takes fewer calls when the shadow map is redrawn.
        add(name,whole,look,{zone,beyond:reach})
      } else {
        add(name,share(whole,...far),look,{zone,beyond:reach},false)
        // The shadow map keeps the whole block, which the camera never sees.
        add(name,whole,look,{zone,beyond:Infinity})
      }
    }
  }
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

function geometry(batches:Batch[]) {
  const geo=new THREE.BufferGeometry()
  for (const [name,key,size] of [['position','positions',3],['color','colors',3],['uv','uv',2]] as const) {
    const array=new Float32Array(batches.reduce((sum,b)=>sum+b[key].length,0))
    if (!array.length) continue
    batches.reduce((offset,b)=>{ array.set(b[key],offset); return offset+b[key].length },0)
    geo.setAttribute(name,new THREE.BufferAttribute(array,size))
  }
  geo.computeVertexNormals()
  return geo
}
