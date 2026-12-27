import { centerTile, city, contains, eastTile, inset, linkTile, northTile, westTile, type Area } from './areas.ts'
import { squareGround } from './duomo/piazza.ts'

export type Point = [number, number]
export type Ground = (x: number, z: number) => number
export type Obstacle = { ring: Point[], top: number, holes?: Point[][], tread?: true | Ground, overhead?: boolean }
/** `y` is the deck height measured by the LiDAR, as [distance from the first vertex, height] pairs. */
export type Bridge = { p: Point[], w: number, kind: string, id: number, name: string, y?: Point[] }
/** Distance of the face of a bank wall from the axis, and height of its top. */
export type Wall = [number, number]
/**
 * Measured rivers have, for every vertex of `p`, the water level `y`, the widest half-width `h` the channel allows and the
 * walls `l` and `r` to the left and right of the flow in the x, z plane (null outside the measured stretch or where
 * there is no wall). `weirs` are [metres upstream of the confluence, drop].
 */
export type River = {
  name: string, p: Point[], w: number, y?: (number | null)[], h?: (number | null)[],
  l?: (Wall | null)[], r?: (Wall | null)[], weirs?: Point[]
}
export type Network = { roads: [Point[],number][], rivers: River[], bridges: Bridge[], trees: [number,number,number,number?][] }
export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const rad = Math.PI / 180
export const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** WGS 84 → UTM 33N (EPSG:32633, https://epsg.io/9807-method) → metres in the playable area. */
export function cityPosition(latitude:number,longitude:number) {
  if (!(latitude>=0 && latitude<=84 && longitude>=12 && longitude<=18)) return null
  const f=1/298.257223563, e=Math.sqrt(f*(2-f)), n=f/(2-f)
  const scale=.9996*6378137/(1+n)*(1+n**2/4+n**4/64)
  const h=[
    n/2-2*n**2/3+5*n**3/16+41*n**4/180,
    13*n**2/48-3*n**3/5+557*n**4/1440,
    61*n**3/240-103*n**4/140,
    49561*n**4/161280
  ]
  const phi=latitude*rad, lambda=(longitude-15)*rad
  const q=Math.asinh(Math.tan(phi))-e*Math.atanh(e*Math.sin(phi))
  const beta=Math.atan(Math.sinh(q))
  const eta=Math.atanh(Math.cos(beta)*Math.sin(lambda))
  const xi=Math.asin(Math.sin(beta)*Math.cosh(eta))
  let east=eta, north=xi
  for (let i=0;i<h.length;i++) {
    const k=2*(i+1)
    east+=h[i]*Math.cos(k*xi)*Math.sinh(k*eta)
    north+=h[i]*Math.sin(k*xi)*Math.cosh(k*eta)
  }
  const x=500000+scale*east-608550, z=4349660-scale*north
  return contains(city,x,z)?{x,z}:null
}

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

export type WaterPoint = { x:number, z:number, y:number, half:number, along:number, walls?:[Wall|undefined, Wall|undefined] }
/** Points of a river from upstream to downstream; `weirs` are the `along` of the crests of its weirs. */
export type Channel = WaterPoint[] & { weirs:number[] }
/** Height of the bed relative to the water at `d` metres beyond the edge of the channel (negative inside). */
export const bedAt = (d:number) => clamp(d*.52-.52,-1.2,4.2)

export function channels(rivers: River[], tile:Area|null=centerTile): Channel[] {
  return rivers.flatMap(({p, w, y, h, l, r, weirs=[]}) => {
    const confluence = p.findIndex(([x,z]) => Math.hypot(x-30.3,z+343.6) < 0.3)
    if (confluence === -1 || !y) return []
    const s = [0]
    for (let i=1;i<p.length;i++) s.push(s[i-1]+dist(p[i-1],p[i]))
    const wall = (list:(Wall|null)[]|undefined, i:number, t:number):Wall|undefined => {
      const a = list?.[i-1], b = list?.[i]
      return a && b ? [mix(a[0],b[0],t),mix(a[1],b[1],t)] : undefined
    }
    const result = [] as WaterPoint[] as Channel
    for (let i=1;i<p.length;i++) {
      const a = y[i-1], b = y[i]
      if (a == null || b == null) continue
      const length = s[i]-s[i-1]
      const n = Math.ceil(length/3)
      const samples = Array.from({length:n},(_,j)=>(j+1)/n)
      if (!result.length) samples.unshift(0)
      for (const t of samples) {
        const x = mix(p[i-1][0],p[i][0],t), z = mix(p[i-1][1],p[i][1],t)
        if (tile && inset(tile,x,z)<-30) continue
        const d = s[confluence]-mix(s[i-1],s[i],t)
        const cap = h?.[i-1] != null && h[i] != null ? mix(h[i-1]!,h[i]!,t) : Infinity
        const half = Math.min(cap, w/2 + Math.sin(d/25)*.46 + Math.sin(d/7)*.22 + (d<0 ? 2 : 0))
        result.push({ x,z,y:mix(a,b,t),half,along:d,walls:[wall(l,i,t),wall(r,i,t)] })
      }
    }
    result.weirs = weirs.map(([d]) => d)
    return [result]
  })
}

export function landscape(near: Int16Array, far: Int16Array, rivers: River[], link?:Int16Array, north?:Int16Array, east?:Int16Array) {
  const {cols,rows,step} = grid
  if (near.length !== cols*rows || far.length !== 401**2) throw new Error('Dati altimetrici incompleti')
  const heights = Float32Array.from(near, x => x/10)
  const distant = sampleGrid(Float32Array.from(far, x=>x/10),lattice({x:0,z:0,width:12000,depth:12000},30))
  const linked = link ? tileGround(link,linkTile,distant) : distant
  const upper = north ? tileGround(north,northTile,linked) : linked
  const valley = east ? tileGround(east,eastTile,upper) : upper
  const water = channels(rivers)
  if (water.length !== 2) throw new Error('Confluenza mancante')
  const distance = new Float32Array(heights.length).fill(Infinity)
  const level = new Float32Array(heights.length)
  for (const river of water) for (const {x,z,half,y} of river) {
    const row = Math.round((z-grid.z)/step), col = Math.round((x-grid.x)/step)
    for (let r=Math.max(0,row-4);r<=Math.min(rows-1,row+4);r++) {
      for (let c=Math.max(0,col-4);c<=Math.min(cols-1,col+4);c++) {
        const i = r*cols+c
        const d = Math.hypot(c*step+grid.x-x,r*step+grid.z-z)-half
        if (d>=distance[i]) continue
        distance[i] = d
        level[i] = d<3 ? y : 0
      }
    }
  }
  for (let i=0;i<heights.length;i++) {
    const x=(i%cols)*step+grid.x, z=Math.floor(i/cols)*step+grid.z
    // Only the bed under the water is dug: the banks are those of the survey.
    if (distance[i]<0) heights[i] = Math.min(heights[i],level[i]+bedAt(distance[i]))
    const edge = inset(centerTile,x,z)
    if (edge<65) heights[i] = mix(valley(x,z),heights[i],smooth(edge/65))
  }
  const sample = sampleGrid(heights,grid)
  const ground: Ground = (x,z) => squareGround(x,z,inset(centerTile,x,z)>=0 ? sample(x,z) : valley(x,z))
  const waterLevel = sampleGrid(level,grid)
  const floor: Ground = (x,z) => Math.max(ground(x,z),waterLevel(x,z))
  return { ground, valley, water, floor }
}
