import { Builder, Frame, type V3 } from './build.ts'
import type { G } from './church.ts'
import { front, lowerStairs, squareLocal, toWorld, upperStairs } from './plan.ts'
import { clamp, random, type Obstacle, type Point } from '../geo.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'

type Flight = { start: number, end: number, count: number, half: number, rows: number, y0: (a: number) => number, y1: (a: number) => number }
interface Level { d0: number, d1: number, k: number, flight: Flight | null, landing: boolean, half: number, rows: number }

// The surveyed profile has a steep flight, a broad resting shelf and a shorter lower flight.
function profile() {
  const upper: Flight = { ...upperStairs, rows: 12 }
  const lower: Flight = { ...lowerStairs, rows: 36 }
  const levels: Level[] = [{ d0: 0, d1: upper.start, k: 0, flight: upper, landing: false, half: upper.half, rows: upper.rows }]
  const append = (flight: Flight) => {
    for (let k = 1; k <= flight.count; k++) {
      const d0 = flight.start + (flight.end - flight.start) * (k - 1) / flight.count
      const d1 = flight.start + (flight.end - flight.start) * k / flight.count
      levels.push({ d0, d1, k, flight, landing: false, half: flight.half, rows: flight.rows })
    }
  }
  append(upper)
  levels.push({ d0: upper.end, d1: lower.start, k: 0, flight: null, landing: true, half: lower.half, rows: lower.rows })
  append(lower)
  return { levels, end: lower.end, upper, lower }
}

const DARK_TREAD: [number, number, number] = [.5, .49, .46], RISER: [number, number, number] = [.2, .195, .185], LIGHT: [number, number, number] = [.92, .91, .89]
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x) }

export function addSquare(b: Builder, g: G, base: number): Obstacle[] {
  const obstacles: Obstacle[] = []
  const c = Math.cos(front.turn), s = Math.sin(front.turn)
  const frame = new Frame([front.u, front.v], [c, s], [s, -c])
  b.frame = frame
  const gf = (a: number, d: number) => { const [u, , v] = frame.p([a, 0, d]); return g(u, v) }
  const { levels, end, upper, lower } = profile()
  const skin = .05
  const round = (a: number) => smooth((Math.abs(a) - (upper.half + 1.3)) / (lower.half - upper.half - 1.3))
  const depth = (l: Level, a: number, d: number) => {
    if (l.flight === upper) return d
    if (l.landing) return d - .45 * round(a) * smooth((d - upper.end) / (lower.start - upper.end))
    return d - .45 * round(a)
  }
  const targetY = (l: Level, a: number, actualD: number) => {
    if (l.landing) {
      const t = smooth((actualD - upper.end) / (lower.start - upper.end))
      const start = upper.y1(a), finish = lower.y0(a)
      return start + (finish-start)*t - base
    }
    const f = l.flight!
    return (f.y0(a) + (f.y1(a) - f.y0(a)) * l.k / f.count) - base
  }
  const heightAt = (l: Level, a: number, actualD: number) => Math.max(targetY(l, a, actualD), gf(a, actualD) + skin)
  const height = (l: Level, a: number, d: number) => heightAt(l, a, depth(l, a, d))
  const columns = (l: Level) => Array.from({ length: l.rows + 1 }, (_, i) => -l.half + 2 * l.half * i / l.rows)

  const tread = (l: Level, tint: [number, number, number]) => {
    const cols = columns(l)
    for (let i = 0; i < cols.length - 1; i++) {
      const [a0, a1] = [cols[i], cols[i + 1]]
      const p = (a: number, d: number): V3 => [a, height(l, a, d), depth(l, a, d)]
      b.poly('paving', [0, 1, 0], [p(a0, l.d0), p(a1, l.d0), p(a1, l.d1), p(a0, l.d1)], tint, [[a0 / 6.4, l.d0 / 6.4], [a1 / 6.4, l.d0 / 6.4], [a1 / 6.4, l.d1 / 6.4], [a0 / 6.4, l.d1 / 6.4]])
    }
  }
  const riser = (hi: Level, lo: Level) => {
    const d = hi.d1
    const narrow = hi.half <= lo.half ? hi : lo, cols = columns(narrow)
    for (let i = 0; i < cols.length - 1; i++) {
      const [a0, a1] = [cols[i], cols[i + 1]]
      const d0 = depth(hi,a0,d), d1 = depth(hi,a1,d)
      const t0 = height(hi, a0, d), t1 = height(hi, a1, d), u0 = height(lo, a0, d), u1 = height(lo, a1, d)
      const bottom0 = Math.min(u0, gf(a0, d0) - .1), bottom1 = Math.min(u1, gf(a1, d1) - .1)
      if (t0 - bottom0 < .004 && t1 - bottom1 < .004) continue
      b.poly('paving', [0, 0, 1], [[a0, bottom0, d0], [a1, bottom1, d1], [a1, t1, d1], [a0, t0, d0]], RISER)
    }
  }
  const cheek = (l: Level, a: number, side: 1 | -1) => {
    const d0 = depth(l,a,l.d0), d1 = depth(l,a,l.d1)
    const top0 = heightAt(l, a, d0), top1 = heightAt(l, a, d1), b0 = gf(a, d0) - .6, b1 = gf(a, d1) - .6
    if (top0 - b0 < .6 && top1 - b1 < .6) return
    b.poly('stone', [side, 0, 0], [[a, b0, d0], [a, b1, d1], [a, top1, d1], [a, top0, d0]], [.66, .63, .59])
  }
  const edge = (l: Level, d: number) => columns(l).map((a): Point => {
    const [u,,v] = frame.p([a, 0, depth(l, a, d)])
    return [u, v]
  })
  levels.forEach((l, i) => {
    const landing = l.landing || l.k === 0
    tread(l, landing ? LIGHT : DARK_TREAD)
    obstacles.push({
      ring: [...edge(l,l.d0), ...edge(l,l.d1).reverse()],
      top: Math.max(...columns(l).map(a => height(l, a, (l.d0 + l.d1) / 2))),
      tread: (x, z) => { const [a, d] = squareLocal(x, z); return heightAt(l, a, d) }
    })
    if (i + 1 < levels.length) riser(l, levels[i + 1])
    if (l.landing || l.flight && l.k > 0) { cheek(l, l.half, 1); cheek(l, -l.half, -1) }
  })
  // The paving continues over the slope, fading into the ground at its edges.
  const aMin = -lower.half, aMax = lower.half, dMax = 24, rows = Math.round((dMax - end) / 1.5)
  const ds = Array.from({ length: rows + 1 }, (_, j) => end + j * (dMax - end) / rows)
  const as = Array.from({ length: lower.rows + 1 }, (_, i) => aMin + i * (aMax-aMin) / lower.rows)
  const fade = (a: number, d: number) => smooth(Math.min(a - aMin, aMax - a, dMax - d) / 1.8)
  const pavingY = (a: number, d: number) => {
    const natural = gf(a, d) + .04 + .04 * fade(a, d)
    const t = smooth((d - end) / 1.8)
    const foot = Math.max(lower.y1(a)-base,gf(a,end-.45*round(a))+skin)
    return Math.max(gf(a,d)+.04,foot+(natural-foot)*t)
  }
  for (let j = 0; j < ds.length - 1; j++) for (let i = 0; i < as.length - 1; i++) {
    const p = (a: number, d: number): V3 => {
      const z = d - .45 * round(a)
      return [a, pavingY(a,z), z]
    }
    const [a0, a1, d0, d1] = [as[i], as[i + 1], ds[j], ds[j + 1]]
    const corners = [p(a0,d0),p(a1,d0),p(a1,d1),p(a0,d1)]
    b.poly('paving', [0, 1, 0], corners, LIGHT, [[a0 / 6.4, d0 / 6.4], [a1 / 6.4, d0 / 6.4], [a1 / 6.4, d1 / 6.4], [a0 / 6.4, d1 / 6.4]])
    if (d0<end+2) {
      const [v0,v1,v2,v3] = corners
      obstacles.push({
        ring: corners.map(q=>{const [u,,v]=frame.p(q); return [u,v]}),
        top: Math.max(...corners.map(q=>q[1])),
        tread: (x,z)=>{
          const [a,d]=squareLocal(x,z), u=clamp((a-a0)/(a1-a0))
          const v=clamp((d-v0[2]-(v1[2]-v0[2])*u)/(d1-d0))
          return v<=u ? (1-u)*v0[1]+(u-v)*v1[1]+v*v2[1] : (1-v)*v0[1]+u*v2[1]+(v-u)*v3[1]
        }
      })
    }
  }
  const rand = random(593)
  for (const a of [-9.1, 9.1]) {
    const d = 3.2, h = height(levels[0], a, d)
    const pot = (r: number, y: number, i: number): V3 => [a + r * Math.cos(i*Math.PI/8), h+y, d + r * Math.sin(i*Math.PI/8)]
    for (let i=0; i<16; i++) {
      const outward: V3 = [Math.cos(i*Math.PI/8), 0, Math.sin(i*Math.PI/8)]
      b.quad('dark', outward, pot(.4,-.17,i), pot(.4,-.17,i+1), pot(.64,.59,i+1), pot(.64,.59,i), 0x834f37)
      b.quad('dark', outward, pot(.68,.53,i), pot(.68,.53,i+1), pot(.68,.7,i+1), pot(.68,.7,i), 0xb16b48)
    }
    b.poly('dark', [0,1,0], Array.from({length:16}, (_,i)=>pot(.68,.69,i)), 0x473326)
    const [u,,v] = frame.p([a,0,d]), [x,z] = toWorld(u,v)
    const ring = Array.from({length:16}, (_,i): Point => {
      const [u,,v] = frame.p(pot(.68, .7, i))
      return [u,v]
    })
    obstacles.push({ring, top:h+.7})
    addPlants([plant(x,base+h+.54,z,kinds.shrub,10,rand,.88)])
  }
  b.frame = null
  return obstacles
}
