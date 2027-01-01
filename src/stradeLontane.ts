import * as THREE from 'three'
import { cityTile, inset, valleyTile } from './areas.ts'
import { lattice, type Point } from './geo.ts'
import { sampleGrid, smooth } from './numeri.ts'
import { uniform } from './ricette.ts'

/** What the far roads are, in the order written by scripts/dintorni.py: with a centre line, one way, plain… */
export const laneKinds=['plain','lined','single','motorway','rail'] as const
export type Lane={ kind:number, width:number, path:Point[] }

/** Added to the kind of a stretch with lamps along it: too little to change how it is drawn. */
export const lamplit=.25
/** Added to the kind of a track that a model draws: it shows only from beyond the ballast of the model. */
export const modelled=.5
/** Metres within which a model draws its ballast, on a computer and on a phone. */
export const ballastRange=[420,120] as const
/** Metres from one of those lamps to the next. */
export const lampGap=34

/** Cuts the roads where houses begin and end: beside those stand the lamps. `houses` are x and z. */
export function lightLanes(lanes:Lane[],houses:Point[]):Lane[] {
  const side=45, count=new Map<number,number>(), key=(x:number,z:number)=>Math.floor(x/side)+8192*Math.floor(z/side)
  for (const [x,z] of houses) for (const i of [-1,0,1]) for (const j of [-1,0,1]) count.set(key(x+i*side,z+j*side),(count.get(key(x+i*side,z+j*side))??0)+1)
  const lived=([x,z]:Point)=>(count.get(key(x,z))??0)>1
  return lanes.flatMap(lane=>{
    if (['motorway','rail'].includes(laneKinds[Math.floor(lane.kind)])) return [lane]
    const found:Lane[]=[]
    let last:boolean|undefined
    lane.path.slice(1).forEach((b,i)=>{
      const a=lane.path[i], n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/(2*side))), at=(t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
      for (let k=0;k<n;k++) {
        const lit=lived(at((k+.5)/n))
        if (lit!==last) found.push({...lane,kind:lane.kind+(lit?lamplit:0),path:[at(k/n)]})
        last=lit
        if (k<n-1 && lived(at((k+1.5)/n))!==lit) found.at(-1)!.path.push(at((k+1)/n))
      }
      found.at(-1)!.path.push(b)
    })
    return found
  })
}

/** Farther than any shift of a modelled track from OpenStreetMap: 5.5 m at the loading dock of Casali. */
const beside=6.5

/** Where a model draws its own tracks, those take the place of the rails of OpenStreetMap. The rails go on past the ends of the tracks. */
export function relayTracks(lanes:Lane[],tracks:Point[][]):Lane[] {
  if (!tracks.length) return lanes
  const rail=laneKinds.indexOf('rail')
  const covered=([x,z]:Point)=>tracks.some(track=>track.slice(1).some(([bx,bz],i)=>{
    const [ax,az]=track[i], dx=bx-ax, dz=bz-az, t=((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1)
    if (i===0 && t<0 || i===track.length-2 && t>1) return false
    const u=Math.max(0,Math.min(1,t))
    return Math.hypot(x-ax-u*dx,z-az-u*dz)<beside
  }))
  const kept=lanes.flatMap(lane=>{
    if (lane.kind!==rail) return [lane]
    const pieces:Lane[]=[]
    let path:Point[]=[]
    const close=()=>{ if (path.length>1) pieces.push({...lane,path}); path=[] }
    lane.path.slice(1).forEach(([bx,bz],i)=>{
      // Tried every metre; only the vertices and the ends of a piece are kept.
      const [ax,az]=lane.path[i], n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)))
      let last:Point|undefined
      for (let k=0;k<=n;k++) {
        const p:Point=[ax+(bx-ax)*k/n,az+(bz-az)*k/n]
        if (covered(p)) {
          if (last) path.push(last)
          last=undefined
          close()
        } else if (path.length) last=p
        else path.push(p)
      }
      if (last) path.push(last)
    })
    close()
    return pieces
  })
  return [...kept,...tracks.map(path=>({kind:rail+modelled,width:3.1,path}))]
}

/** Railways and roads wider than `wide` metres are drawn up to the edge of the valley, the others within so many metres of the sheets: beyond, they are painted in valley.webp. */
export const laneReach=1500, wide=6.5
/** Metres inside the edge of the sheets over which these roads take the place of the detailed ones, for whoever is far from both. */
const inner=[300,400]

const cell=40, rowSize=1024
const west=valleyTile.x-valleyTile.width/2, north=valleyTile.z-valleyTile.depth/2
const columns=Math.ceil(valleyTile.width/cell), rows=Math.ceil(valleyTile.depth/cell)
const verge=1.2

/**
 * One table for the shader, in texels of four numbers: where the list of each cell of 40 m begins, the lists, then the segments, two texels each:
 * start and direction, length, half width, kind and metres from the start of the road.
 */
export function laneTable(lanes:Lane[]) {
  const cells:number[][]=new Array(columns*rows), segments:number[]=[]
  for (const {kind,width,path} of lanes) {
    let along=0
    for (let i=1;i<path.length;i++) {
      const [x,z]=path[i-1], length=Math.hypot(path[i][0]-x,path[i][1]-z)
      if (length<.05) continue
      const dx=(path[i][0]-x)/length, dz=(path[i][1]-z)/length, index=segments.length/8, reach=width/2+verge+2+cell*Math.SQRT1_2
      segments.push(x,z,dx,dz,length,width/2,kind,along)
      along+=length
      const [ex,ez]=path[i], at=(v:number,from:number,count:number)=>Math.max(0,Math.min(count-1,Math.floor((v-from)/cell)))
      for (let row=at(Math.min(z,ez)-reach,north,rows);row<=at(Math.max(z,ez)+reach,north,rows);row++)
        for (let column=at(Math.min(x,ex)-reach,west,columns);column<=at(Math.max(x,ex)+reach,west,columns);column++) {
          const u=west+(column+.5)*cell-x, v=north+(row+.5)*cell-z, t=Math.max(0,Math.min(length,u*dx+v*dz))
          if (Math.hypot(u-dx*t,v-dz*t)<reach) (cells[row*columns+column]??=[]).push(index)
        }
    }
  }
  const listed=cells.reduce((n,c)=>n+c.length,0), first=Math.ceil((columns*rows+1+listed)/4)
  const table=new Float32Array(4*rowSize*Math.ceil((first+segments.length/4)/rowSize))
  let cursor=columns*rows+1
  for (let i=0;i<columns*rows;i++) {
    table[i]=cursor
    for (const index of cells[i]??[]) table[cursor++]=first+2*index
  }
  table[columns*rows]=cursor
  table.set(segments,4*first)
  return table
}

/**
 * The far ground has a height every 30 m, and a large road painted on it would sway with every fold of the hills. The nodes along its axis take
 * its smoothed profile, as cuttings and embankments do. The ground of the sheets has its own survey and does not change.
 */
export function levelLanes(valley:Int16Array,lanes:Lane[]) {
  const {x,z,cols,rows,step}=lattice(valleyTile,30), heights=Float32Array.from(valley,h=>h/10), sample=sampleGrid(heights,{x,z,cols,rows,step})
  const nearest=new Float32Array(heights.length).fill(Infinity), level=new Float32Array(heights.length), share=new Float32Array(heights.length), far=85
  for (const {kind,width,path} of lanes) {
    if (width<9 || laneKinds[kind]==='rail') continue
    const points:Point[]=[]
    for (let i=1;i<path.length;i++) {
      const [ax,az]=path[i-1], [bx,bz]=path[i], n=Math.max(1,Math.round(Math.hypot(bx-ax,bz-az)/10))
      for (let k=i>1?1:0;k<=n;k++) points.push([ax+(bx-ax)*k/n,az+(bz-az)*k/n])
    }
    const ground=points.map(p=>sample(...p))
    points.forEach(([px,pz],i)=>{
      let sum=0, total=0
      for (let k=-30;k<=30;k++) if (ground[i+k]!==undefined) { const w=Math.exp(-((k/11)**2)/2); sum+=w*ground[i+k]; total+=w }
      for (let row=Math.ceil((pz-far-z)/step);row<=(pz+far-z)/step;row++) for (let col=Math.ceil((px-far-x)/step);col<=(px+far-x)/step;col++) {
        // Every corner of the cells it crosses must be level. A motorway has two carriageways to carry.
        const d=Math.hypot(col*step+x-px,row*step+z-pz)+(width>10?0:14), node=row*cols+col
        if (col<0 || row<0 || col>=cols || row>=rows || d>=far) continue
        // Two carriageways side by side share one bed.
        const w=Math.exp(-((d/24)**2))
        nearest[node]=Math.min(nearest[node],d)
        level[node]+=w*sum/total
        share[node]+=w
      }
    })
  }
  return Int16Array.from(valley,(h,i)=>{
    if (nearest[i]>=far) return h
    const edge=-inset(cityTile,i%cols*step+x,Math.floor(i/cols)*step+z), part=smooth((far-nearest[i])/47)*smooth(edge/120)
    return Math.round(h+10*part*Math.max(-25,Math.min(25,level[i]/share[i]-h/10)))
  })
}

/** Kind, width and number of points of each road, whose places follow one after the other in quarters of a metre. */
export type LaneHeader={ lanes:[kind:number,width:number,points:number][] }

/** Gives the far roads to the shader of the ground. */
export function layLanes(list:LaneHeader['lanes'],places:ArrayLike<number>) {
  let next=0
  const table=laneTable(list.map(([kind,width,points])=>({kind,width,path:Array.from({length:points},():Point=>[places[2*next]/4,places[2*next++ +1]/4])})))
  const map=new THREE.DataTexture(table,rowSize,table.length/(4*rowSize),THREE.RGBAFormat,THREE.FloatType)
  map.needsUpdate=true
  uniform('strade-lontane').value=map
}

/** Tells whether a crown of the given radius reaches over a road, or over the two metres beside it. */
export function overLanes(lanes:Lane[]) {
  const side=50, squares=new Map<number,[number,number,number,number,number][]>(), key=(i:number,j:number)=>i*4096+j
  for (const {width,path} of lanes) for (let i=1;i<path.length;i++) {
    const [ax,az]=path[i-1], [bx,bz]=path[i], reach=width/2+16
    for (let u=Math.floor((Math.min(ax,bx)-reach)/side);u<=(Math.max(ax,bx)+reach)/side;u++)
      for (let v=Math.floor((Math.min(az,bz)-reach)/side);v<=(Math.max(az,bz)+reach)/side;v++) {
        if (!squares.has(key(u,v))) squares.set(key(u,v),[])
        squares.get(key(u,v))!.push([ax,az,bx,bz,width/2+2])
      }
  }
  return (x:number,z:number,radius:number)=>(squares.get(key(Math.floor(x/side),Math.floor(z/side)))??[]).some(([ax,az,bx,bz,half])=>{
    const dx=bx-ax, dz=bz-az, t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1)))
    return Math.hypot(x-ax-t*dx,z-az-t*dz)<half+radius
  })
}

/**
 * `distantLanes` draws roads and railways with edges as sharp as the screen allows, whatever the distance: a line thinner than a pixel
 * keeps its share of it. `sheet` is 0 beyond the sheets of the city and 1 on them, where up close the detailed roads are better.
 */
export const laneShader=/* glsl */`
uniform highp sampler2D laneTable;
uniform float laneNight;
/** What the lamps along the roads add at night, to be multiplied by the colour of the ground. */
vec3 laneGlow=vec3(0.);
vec4 laneTexel(int i) { return texelFetch(laneTable,ivec2(i%${rowSize},i/${rowSize}),0); }
int laneAt(int i) { return int(laneTexel(i/4)[i%4]); }
float laneStrip(float x, float halfWidth, float px) {
  return (1.-smoothstep(halfWidth-px,halfWidth+px,abs(x)))*min(1.,halfWidth/px);
}
vec3 distantLanes(vec3 ground, vec2 p, float range, float rim, float sheet) {
  vec2 gx=dFdx(p), gy=dFdy(p);
  ivec2 cell=ivec2(floor((p-vec2(${west}.,${north}.))/${cell}.));
  if (any(lessThan(cell,ivec2(0))) || any(greaterThanEqual(cell,ivec2(${columns},${rows})))) return ground;
  int i=cell.x+${columns}*cell.y, first=laneAt(i), last=laneAt(i+1);
  if (first==last) return ground;
  float around=1.-smoothstep(${laneReach-100}.,${laneReach}.,-rim);
  float roads=mix(1.,smoothstep(250.,350.,range),sheet)*(1.-smoothstep(${inner[0]}.,${inner[1]}.,rim));
  float asphalt=0., gravel=0., other=0., deepest=-1e3, paint=0., tone=.17, stones=0., track=0., bed=0., lamps=0.;
  for (int j=first;j<last;j++) {
    int at=laneAt(j);
    vec4 line=laneTexel(at), info=laneTexel(at+1);
    vec2 q=p-line.xy, n=vec2(-line.w,line.z);
    float s=dot(q,line.zw), u=clamp(s,0.,info.x), d=length(q-line.zw*u), side=dot(q,n);
    if (d>info.y+${verge+2}) continue;
    float px=max(.02,.6*length(vec2(dot(gx,n),dot(gy,n))));
    if (info.z>3.5) {
      // Rails 1.44 m apart, darker between them, on a bed of stones.
      #ifdef GROUND_PHONE
      float near=${ballastRange[1]}.;
      #else
      float near=${ballastRange[0]}.;
      #endif
      float here=fract(info.z)>.4?smoothstep(near,1.3*near,range):1.;
      stones=max(stones,here*laneStrip(d,2.5,px));
      if (s>=0. && s<=info.x) {
        track=max(track,here*max(laneStrip(side-.75,.1,px),laneStrip(side+.75,.1,px)));
        bed=max(bed,here*laneStrip(side,.6,px));
      }
      continue;
    }
    if (roads<=0.) continue;
    float here=info.y>${wide/2}?1.:around, cover=here*laneStrip(d,info.y,px), depth=info.y-d;
    gravel=max(gravel,here*laneStrip(d,info.y+${verge},px));
    if (laneNight>0. && fract(info.z)>.1) {
      // The same pools as the lamps of the roads in src/luci.ts, which gives way to these outside its map.
      float post=(fract((info.w+u)/${lampGap}.)-.5)*${lampGap}., r2=post*post+d*d, left=max(0.,1.-r2/529.);
      float pool=mix(left*left/(1.+r2/85.),.46,smoothstep(1.5,8.,length(gx)+length(gy)));
      lamps=max(lamps,here*pool*(1.-smoothstep(info.y-.5,info.y+3.,d)));
    }
    if (depth>deepest) {
      other=max(other,asphalt);
      deepest=depth;
      tone=info.z>2.5?.145:info.z>.5?.16:.172;
      paint=0.;
      if (info.z>.5 && s>=0. && s<=info.x) {
        float along=info.w+s;
        paint=laneStrip(depth-(info.z>2.5?1.5:.4),.09,px);
        if (info.z<1.5) paint=max(paint,laneStrip(side,.08,px)*step(.55,fract(along/7.5)));
        else if (info.z>2.5) paint=max(paint,laneStrip(side,.08,px)*step(.62,fract(along/12.)));
      }
    } else other=max(other,cover);
    asphalt=max(asphalt,cover);
  }
  if (max(stones,max(asphalt,gravel))<=0.) return ground;
  float grit=1.+.2*(n2(p*.13)-.5)+.14*(n2(p*.55)-.5);
  vec3 bedding=mix(vec3(.2,.19,.172)*grit,vec3(.13,.118,.105),bed*.6);
  ground=mix(ground,mix(bedding,vec3(.34,.33,.32),track*.8),stones*.95);
  laneGlow=1.1*lamps*roads*laneNight*vec3(1.,.74,.46);
  ground=mix(ground,vec3(.205,.182,.138)*grit,gravel*.5*roads);
  vec3 surface=mix(vec3(tone*1.01,tone,tone*.97)*grit,vec3(.72,.71,.67),paint*(1.-smoothstep(.1,.6,other)));
  return mix(ground,surface,asphalt*roads);
}
`
