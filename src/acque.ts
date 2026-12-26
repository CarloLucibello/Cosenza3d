import { centerTile, cityTile, contains, inset } from './areas.ts'
import { channels, clamp, dist, lattice, mix, sampleGrid, smooth, type Ground, type River, type WaterPoint } from './geo.ts'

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

export function connectedWater(rivers:River[], base:Ground) {
  const water=joinRivers(rivers.filter(r=>r.w>=5)).map(river=>{
    const [historic]=channels([river],null)
    if (!historic) return stream(river,base)
    return historic.map(p=>{
      const fade=smooth((-inset(centerTile,p.x,p.z)-30)/160)
      return fade?{...p,y:mix(p.y,Math.min(p.y,base(p.x,p.z)-.45),fade)}:p
    })
  }).filter(path=>path.length>=2)
  const grid=lattice(cityTile,5), {x:left,z:north,cols,rows,step}=grid
  const count=cols*rows, distances=new Float32Array(count).fill(Infinity), level=new Float32Array(count)
  for (const path of water) for (const {x,z,half,y} of path) {
    const reach=half+16, x0=Math.max(0,Math.ceil((x-left-reach)/step)), x1=Math.min(cols-1,Math.floor((x-left+reach)/step))
    const z0=Math.max(0,Math.ceil((z-north-reach)/step)), z1=Math.min(rows-1,Math.floor((z-north+reach)/step))
    for (let row=z0;row<=z1;row++) for (let col=x0;col<=x1;col++) {
      const i=row*cols+col, d=Math.hypot(left+col*step-x,north+row*step-z)-half
      if (d>=distances[i]) continue
      distances[i]=d
      level[i]=y
    }
  }
  const heights=new Float32Array(count), waterAbove=new Float32Array(count)
  for (let i=0;i<count;i++) {
    const x=left+(i%cols)*step, z=north+Math.floor(i/cols)*step
    const y=base(x,z), d=distances[i]
    const fade=smooth((130-inset(centerTile,x,z))/145)*smooth(inset(cityTile,x,z)/30)
    const bed=level[i]+clamp(d*.52-.52,-2.4,4.2)
    heights[i]=d<16?mix(y,bed,fade*(1-smooth((d-2)/14))):y
    if (d<2.5) waterAbove[i]=Math.max(0,level[i]+.07-heights[i])
  }
  const relief=sampleGrid(heights,grid), surface=sampleGrid(waterAbove,grid)
  const ground:Ground=(x,z)=>contains(cityTile,x,z)?relief(x,z):base(x,z)
  const floor:Ground=(x,z)=>{
    if (!contains(cityTile,x,z)) return -Infinity
    const above=surface(x,z)
    return above>0?relief(x,z)+above:-Infinity
  }
  return {water,ground,floor}
}
