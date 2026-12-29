import { clamp, type Ground, type Obstacle, type Point } from './geo.ts'

function inside(x:number,z:number,ring:Point[],margin:number) {
  let hit=false
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [a,b]=ring[j], [c,d]=ring[i]
    if ((b>z)!==(d>z) && x < (c-a)*(z-b)/(d-b)+a) hit=!hit
    const u=c-a, v=d-b
    const t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v || 1))
    if ((x-a-t*u)**2+(z-b-t*v)**2<margin**2) return margin>0
  }
  return hit
}

type Volume=Omit<Obstacle,'top'> & {top:number|Ground}
export function spatialIndex(solids:Volume[],margin=1.3):Ground {
  const buckets=new Map<number,Volume[]>()
  const cell=(n:number)=>Math.floor(n/32)
  for(const item of solids) {
    const xs=item.ring.map(p=>p[0]), zs=item.ring.map(p=>p[1])
    for(let i=cell(Math.min(...xs)-margin);i<=cell(Math.max(...xs)+margin);i++)
      for(let j=cell(Math.min(...zs)-margin);j<=cell(Math.max(...zs)+margin);j++) {
        const key=i+4096*j
        if (!buckets.has(key)) buckets.set(key,[])
        buckets.get(key)!.push(item)
      }
  }
  return (x,z)=>{
    let top=-Infinity
    const list=buckets.get(cell(x)+4096*cell(z))
    if (list) for (const {ring,top:height,holes} of list) {
      const y=typeof height==='number'?height:height(x,z)
      if (y>top && inside(x,z,ring,margin) && !holes?.some(h=>inside(x,z,h,-margin))) top=y
    }
    return top
  }
}
