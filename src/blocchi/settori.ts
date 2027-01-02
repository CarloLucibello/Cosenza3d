import { corner, square, type Region } from './settore.ts'

type Sector={key:string,file:string,x:number,z:number,distance:number}

export function nearby(region:Region,x:number,z:number,radius:number) {
  const [left,top]=square(region,x-radius,z-radius), [right,bottom]=square(region,x+radius,z+radius)
  const files:Sector[]=[]
  for (let row=top;row<=bottom;row++) for (let column=left;column<=right;column++) {
    const key=[column,row].join(), file=region.files[key]
    if (!file) continue
    const [east,south]=corner(region,[column,row]), side=region.side
    const distance=Math.hypot(Math.max(east-x,x-east-side,0),Math.max(south-z,z-south-side,0))
    if (distance<=radius) files.push({file,key,x:east,z:south,distance})
  }
  return files.sort((a,b)=>a.distance-b.distance)
}

export class Sectors<T> {
  private readonly loaded=new Map<string,T>()
  private readonly loading=new Map<string,Promise<T>>()
  private readonly retry=new Map<string,number>()
  changed=false

  private readonly region:Region
  private readonly read:(file:string,x:number,z:number)=>Promise<T>

  constructor(region:Region,read:(file:string,x:number,z:number)=>Promise<T>) {
    this.region=region
    this.read=read
  }

  at(x:number,z:number) { return this.loaded.get(square(this.region,x,z).join()) }
  has(x:number,z:number) {
    const key=square(this.region,x,z).join()
    return !this.region.files[key] || this.loaded.has(key)
  }
  ready(x:number,z:number,radius:number) {
    return nearby(this.region,x,z,radius).every(({key})=>this.loaded.has(key))
  }
  values() { return this.loaded.values() }

  async require(x:number,z:number,radius:number) {
    await Promise.all(nearby(this.region,x,z,radius).map(entry=>this.request(entry)))
  }

  update(x:number,z:number,approach:number,departure?:number,concurrent=2) {
    const around=nearby(this.region,x,z,departure??approach)
    if (departure!==undefined) {
      const wanted=new Set(around.map(entry=>entry.key))
      for (const key of this.loaded.keys()) {
        if (!wanted.has(key)) { this.loaded.delete(key); this.changed=true }
      }
    }
    const now=performance.now()
    for (const entry of around) {
      if (this.loading.size>=concurrent || entry.distance>approach) break
      const {key}=entry
      if (!this.loaded.has(key) && !this.loading.has(key) && now>=(this.retry.get(key)??0)) {
        void this.request(entry).catch(error=>console.warn('Settore non disponibile · '+error.message))
      }
    }
  }

  private request({key,file,x,z}:Sector) {
    if (this.loaded.has(key)) return Promise.resolve(this.loaded.get(key)!)
    const pending=this.loading.get(key)
    if (pending) return pending
    const result=this.read(file,x,z).then(value=>{
      this.loaded.set(key,value)
      this.retry.delete(key)
      this.changed=true
      return value
    },error=>{
      this.retry.set(key,performance.now()+8000)
      throw error
    }).finally(()=>this.loading.delete(key))
    this.loading.set(key,result)
    return result
  }
}
