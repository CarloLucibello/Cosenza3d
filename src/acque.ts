import { center, cityTile, contains, eastTile, inset } from './areas.ts'
import { bedAt, channels, clamp, dist, lattice, mix, sampleGrid, smooth, type Channel, type Ground, type River, type Wall, type WaterPoint } from './geo.ts'

function joinRivers(rivers:River[]) {
  const pending=rivers.filter(r=>r.p.length>=2)
  const joined:River[]=[]
  while (pending.length) {
    const river=pending.shift()!
    let path=river.p
    for (let i=0;i<pending.length;i++) {
      const next=pending[i]
      if (next.name!==river.name) continue
      const head=path[0], tail=path.at(-1)!, first=next.p[0], last=next.p.at(-1)!
      if (dist(tail,first)<2.5) path=[...path,...next.p.slice(1)]
      else if (dist(tail,last)<2.5) path=[...path,...next.p.slice(0,-1).reverse()]
      else if (dist(head,last)<2.5) path=[...next.p.slice(0,-1),...path]
      else if (dist(head,first)<2.5) path=[...next.p.slice(1).reverse(),...path]
      else continue
      pending.splice(i,1)
      i=-1
    }
    joined.push({...river,p:path})
  }
  return joined
}

function stream({p,w}:River,ground:Ground) {
  const points:WaterPoint[]=[]
  let length=0
  for (let i=1;i<p.length;i++) {
    const [ax,az]=p[i-1], [bx,bz]=p[i]
    const span=dist(p[i-1],p[i]), steps=Math.ceil(span/3)
    for (let j=i===1?0:1;steps>0 && j<=steps;j++) {
      const t=j/steps, x=mix(ax,bx,t), z=mix(az,bz,t)
      const along=1000+length+span*t
      points.push({x,z,y:ground(x,z)-.45,half:w/2+Math.sin(along/21)*.25,along})
    }
    length+=span
  }
  return points.map((p,i)=>({...p,y:(points[Math.max(0,i-3)].y+2*p.y+points[Math.min(i+3,points.length-1)].y)/4}))
}

function runsAlong(river:River,other:River) {
  const [x,z]=river.p[river.p.length>>1]
  return other.p.some(([bx,bz],i)=>{
    if (!i) return false
    const [ax,az]=other.p[i-1], dx=bx-ax, dz=bz-az, t=clamp(((x-ax)*dx+(z-az)*dz)/Math.max(.001,dx*dx+dz*dz))
    return Math.hypot(x-ax-t*dx,z-az-t*dz)<20
  })
}

// Ends of a measured river that lie beyond the survey of its levels.
function unmeasured({name,p,w,y}:River):River[] {
  if (!y) return []
  const first=y.findIndex(v=>v!=null), last=y.length-1-[...y].reverse().findIndex(v=>v!=null)
  return [...first>0?[{name,p:p.slice(0,first+1),w}]:[],...last<p.length-1?[{name,p:p.slice(last),w}]:[]]
}

type Section = { from:number, side:0|1, y:number, half:number, wall?:Wall }

/** Cross-section of the river through a point close to its k-th point. */
function section(path:Channel, k:number, x:number, z:number):Section {
  let best=Infinity, found!:Section
  for (let j=Math.max(1,k-4);j<=Math.min(path.length-1,k+5);j++) {
    const a=path[j-1], b=path[j], tx=b.x-a.x, tz=b.z-a.z
    const t=clamp(((x-a.x)*tx+(z-a.z)*tz)/Math.max(.001,tx*tx+tz*tz)), dx=x-a.x-t*tx, dz=z-a.z-t*tz, from=Math.hypot(dx,dz)
    if (from>=best) continue
    best=from
    const side=dz*tx-dx*tz>0?1:0, inner=path.at(-1)!.along===0?1:0, along=mix(a.along,b.along,t)
    const fork=side===inner && along>-11 && along<40, u=a.walls?.[side], v=b.walls?.[side]
    found={from,side,y:mix(a.y,b.y,t),half:mix(a.half,b.half,t),wall:!fork && u && v?[mix(u[0],v[0],t),mix(u[1],v[1],t)]:undefined}
  }
  return found
}

export function connectedWater(rivers:River[], base:Ground) {
  // A measured river replaces its own copies in the other districts. The pieces beyond its ends continue it.
  const measured=rivers.filter(r=>r.y)
  const others=rivers.filter(r=>r.w>=5 && !r.y && !measured.some(m=>m.name===r.name && runsAlong(r,m)))
  const water:Channel[]=[...channels(measured,null),
    ...joinRivers([...measured.flatMap(unmeasured),...others]).map(river=>Object.assign(stream(river,base),{weirs:[]}))]
    .filter(path=>path.length>=2)
  const grid=lattice(cityTile,5), {x:left,z:north,cols,rows,step}=grid
  const count=cols*rows, distances=new Float32Array(count).fill(Infinity), level=new Float32Array(count)
  const closest:([Channel,number]|undefined)[]=new Array(count)
  for (const path of water) for (const [k,{x,z,half,y}] of path.entries()) {
    const reach=half+16, x0=Math.max(0,Math.ceil((x-left-reach)/step)), x1=Math.min(cols-1,Math.floor((x-left+reach)/step))
    const z0=Math.max(0,Math.ceil((z-north-reach)/step)), z1=Math.min(rows-1,Math.floor((z-north+reach)/step))
    for (let row=z0;row<=z1;row++) for (let col=x0;col<=x1;col++) {
      const i=row*cols+col, d=Math.hypot(left+col*step-x,north+row*step-z)-half
      if (d>=distances[i]) continue
      distances[i]=d
      level[i]=y
      closest[i]=[path,k]
    }
  }
  const heights=new Float32Array(count), waterAbove=new Float32Array(count)
  for (let i=0;i<count;i++) {
    const x=left+(i%cols)*step, z=north+Math.floor(i/cols)*step
    const y=base(x,z), d=distances[i]
    // Only the bed under the water is dug: the banks are those of the survey.
    heights[i]=d<0?mix(y,Math.min(y,level[i]+bedAt(d)),smooth(inset(cityTile,x,z)/30)):y
    if (d<2.5) waterAbove[i]=Math.max(0,level[i]+.07-heights[i])
  }
  const relief=sampleGrid(heights,grid), surface=sampleGrid(waterAbove,grid)
  const cell=(x:number,z:number)=>
    Math.min(rows-2,Math.floor((z-north)/step))*cols+Math.min(cols-2,Math.floor((x-left)/step))
  // Cells along the banks of the centre and of the east, where a 5 m grid is too coarse for the edge of the water and the walls.
  const banks=new Uint8Array(count)
  for (let i=0;i<count-cols-1;i++) {
    const d=[distances[i],distances[i+1],distances[i+cols],distances[i+cols+1]]
    if (Math.min(...d)>=9 || Math.max(...d)<=-5) continue
    const x=left+(i%cols+.5)*step, z=north+(Math.floor(i/cols)+.5)*step
    banks[i]=Number(contains(center,x,z,70) || contains(eastTile,x,z) && z>-600)
  }
  const bank=(x:number,z:number)=>banks[cell(x,z)]===1
  const wet=(x:number,z:number)=>contains(cityTile,x,z) && distances[cell(x,z)]<6
  const ground:Ground=(x,z)=>{
    if (!contains(cityTile,x,z)) return base(x,z)
    let h=relief(x,z)
    if (!bank(x,z)) return h
    const paths=new Map<Channel,number>()
    const first=cell(x,z)
    for (const i of [first,first+1,first+cols,first+cols+1]) if (closest[i]) paths.set(...closest[i])
    const beds:number[]=[]
    for (const [path,k] of paths) {
      const {from,y,half,wall}=section(path,k,x,z), beyond=from-half
      // The terrain passes from the bed to the street under the body of the wall.
      const behind=wall?from-wall[0]-1.5:-1
      if (wall && behind>=0) h=Math.max(h,mix(wall[1]-.27,h,smooth((behind-1)/3)))
      else beds.push(wall?Math.min(h,y+bedAt(beyond)):mix(Math.min(h,y+bedAt(beyond)),h,smooth((beyond-3)/4)))
    }
    return Math.min(h,...beds)
  }
  const floor:Ground=(x,z)=>{
    if (!contains(cityTile,x,z)) return -Infinity
    const above=surface(x,z)
    return above>0?relief(x,z)+above:-Infinity
  }
  return {water,ground,floor,bank,wet}
}
