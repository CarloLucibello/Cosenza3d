import { centerTile, cityTile, inset, westTile, type Area } from './areas.ts'

export type Point = [number, number]
export type Ground = (x: number, z: number) => number
export type Obstacle = { ring: Point[], top: number, holes?: Point[][], tread?: true | Ground, overhead?: boolean }
export type Bridge = { p: Point[], w: number, kind: string, id: number, name: string }
export type River = { name: string, p: Point[], w: number }
export type Network = { roads: [Point[],number][], rivers: River[], bridges: Bridge[], trees: [number,number,number][] }
export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const rad = Math.PI / 180
export const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

type Grid = { x: number, z: number, cols: number, rows: number, step: number }
export const lattice = ({x,z,width,depth}: Area, step: number): Grid =>
  ({ x: x-width/2, z: z-depth/2, cols: width/step+1, rows: depth/step+1, step })
export const grid = lattice(centerTile,5)

export function sampleGrid(data: Float32Array, {x: x0, z: z0, cols: size, rows, step}: Grid): Ground {
  return (x,z) => {
    const u = clamp((x-x0) / step, 0, size-1)
    const v = clamp((z-z0) / step, 0, rows-1)
    const column = Math.min(Math.floor(u),size-2), row = Math.min(Math.floor(v),rows-2)
    const i = row * size + column, tx = u-column, tz = v-row
    // Same diagonal as the triangles of the terrain.
    if (tx + tz <= 1) return data[i] * (1-tx-tz) + data[i+1]*tx + data[i+size]*tz
    return data[i+size+1]*(tx+tz-1) + data[i+1]*(1-tz) + data[i+size]*(1-tx)
  }
}

function tileGround(near:Int16Array, tile:Area, valley:Ground):Ground {
  const local=lattice(tile,5), {cols,rows,step}=local
  if (near.length!==cols*rows) throw new Error('Dati altimetrici incompleti')
  const heights=Float32Array.from(near,h=>h/10)
  for (let i=0;i<heights.length;i++) {
    const x=(i%cols)*step+local.x, z=Math.floor(i/cols)*step+local.z, margin=inset(tile,x,z)
    if (margin<60) heights[i]=mix(valley(x,z),heights[i],smooth(margin/60))
  }
  const sample=sampleGrid(heights,local)
  return (x,z)=>inset(tile,x,z)>=0 ? sample(x,z) : valley(x,z)
}

export const westGround=(near:Int16Array,valley:Ground)=>tileGround(near,westTile,valley)

export type WaterPoint = { x:number, z:number, y:number, half:number, along:number }
export const weir = -25

export function channels(rivers: River[], tile:Area|null=centerTile): WaterPoint[][] {
  return rivers.flatMap(({name, p, w}) => {
    const confluence = p.findIndex(([x,z]) => Math.hypot(x-30.3,z+343.6) < 0.3)
    if (confluence === -1) return []
    const busento = name === 'Busento'
    const s = [0]
    for (let i=1;i<p.length;i++) s.push(s[i-1]+dist(p[i-1],p[i]))
    const result: WaterPoint[] = []
    for (let i=1;i<p.length;i++) {
      const length = s[i]-s[i-1]
      const n = Math.ceil(length/3)
      const samples = Array.from({length:n},(_,j)=>(j+1)/n)
      if (i===1) samples.unshift(0)
      if (!busento && i===confluence+1) {
        for (const d of [weir+.55,weir,weir-.6,weir-1.6]) if (-d<length) samples.push(-d/length)
        samples.sort((a,b)=>a-b)
      }
      for (const t of samples) {
        const x = mix(p[i-1][0],p[i][0],t), z = mix(p[i-1][1],p[i][1],t)
        if (tile && inset(tile,x,z)<-30) continue
        const d = s[confluence]-mix(s[i-1],s[i],t)
        const y = 225.4 + (d<0 ? d*.006-.88*smooth((weir-d)/.6) : busento ?
          13.4*(1-Math.exp(-d/174)) + d*.004 : 9*(1-Math.exp(-d/239)) + d*.0115)
        const half = w/2 + Math.sin(d/25)*.46 + Math.sin(d/7)*.22 + (d<0 ? 2 : 0)
        result.push({ x,z,y,half,along:d })
      }
    }
    return [result]
  })
}

export function landscape(near: Int16Array, far: Int16Array, rivers: River[], city?:Int16Array) {
  const {cols,rows,step} = grid
  if (near.length !== cols*rows || far.length !== 401**2) throw new Error('Dati altimetrici incompleti')
  const heights = Float32Array.from(near, x => x/10)
  const distant = sampleGrid(Float32Array.from(far, x=>x/10),lattice({x:0,z:0,width:12000,depth:12000},30))
  const valley = city ? tileGround(city,cityTile,distant) : distant
  const water = channels(rivers)
  if (water.length !== 2) throw new Error('Confluenza mancante')
  const distance = new Float32Array(heights.length).fill(Infinity)
  const level = new Float32Array(heights.length)
  for (const river of water) for (const {x,z,y,half} of river) {
    const row = Math.round((z-grid.z)/step), col = Math.round((x-grid.x)/step)
    for (let r=Math.max(0,row-6);r<=Math.min(rows-1,row+6);r++) {
      for (let c=Math.max(0,col-6);c<=Math.min(cols-1,col+6);c++) {
        const i = r*cols+c
        const d = Math.hypot(c*step+grid.x-x,r*step+grid.z-z)-half
        if (d>=distance[i]) continue
        distance[i] = d
        level[i] = y
      }
    }
  }
  for (let i=0;i<heights.length;i++) {
    const x=(i%cols)*step+grid.x, z=Math.floor(i/cols)*step+grid.z
    const d = distance[i]
    if (d<16) {
      const bed = level[i]+clamp(d*.52-.52,-2.4,4.2)
      heights[i] = mix(bed,heights[i],smooth((d-2)/14))
    }
    const edge = inset(centerTile,x,z)
    if (edge<65) heights[i] = mix(valley(x,z),heights[i],smooth(edge/65))
  }
  const sample = sampleGrid(heights,grid)
  const ground: Ground = (x,z) => inset(centerTile,x,z)>=0 ? sample(x,z) : valley(x,z)
  const waterLevel = sampleGrid(level,grid)
  const floor: Ground = (x,z) => Math.max(ground(x,z),waterLevel(x,z))
  return { ground, valley, water, floor }
}
