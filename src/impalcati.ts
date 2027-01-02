// The axis and the heights of every bridge, without anything to draw: the scripts that decide what a photo shows read them too, and run without npm packages.
import { dist, type Bridge, type Ground, type Network, type Point } from './geo.ts'
import { fromBridge, stairLevel, stairs } from './lungofiume.ts'
import { martire, martireBridge } from './martire.ts'
import { deckProfile, deckSurface, type Deck } from './walk/deck.ts'

export type Path = {
  length: number
  at: (s: number, offset?: number) => { x: number, z: number, tx: number, tz: number }
}

export const castleFootbridge = 1271724653 // The entrance and walking surface are in castle.ts.
export const campusBridge = 'Ponte Pietro Bucci'

/** See martire.ts: the axis and the width of the Ponte Mario Martire as measured, in place of those of OpenStreetMap. */
export const measuredBridge = (b: Bridge): Bridge =>
  b.id === martireBridge ? { ...b, p: martire.axis, w: martire.width, y: martire.profile } : b

export function line(points: Point[]): Path {
  const cumulative = [0]
  for (let i=1;i<points.length;i++) cumulative.push(cumulative[i-1] + dist(points[i-1],points[i]))
  const length = cumulative.at(-1) ?? 0
  return {
    length,
    at(s, offset=0) {
      s = Math.max(0, Math.min(length, s))
      let i = 1
      while (i < cumulative.length - 1 && cumulative[i] < s) i++
      const segment = Math.max(1, i)
      const a = points[segment-1], b = points[segment]
      const span = Math.max(0.001, cumulative[segment]-cumulative[segment-1])
      const t = (s-cumulative[segment-1])/span
      const tx = (b[0]-a[0])/span, tz = (b[1]-a[1])/span
      return { x: a[0]+(b[0]-a[0])*t-tz*offset, z: a[1]+(b[1]-a[1])*t+tx*offset, tx, tz }
    },
  }
}

/** Deck height along a bridge, from the LiDAR when measured and otherwise from the ground under it. */
export function makeDeckY(path: Path, ground: Ground, points: Point[], width=0, measured?: Point[]) {
  if (measured?.length) return deckProfile(measured)
  const acrossSamples = Array.from({length:21},(_,i)=>i/20-0.5)
  const groundHeight = (s:number) => Math.max(...acrossSamples.map(t=>{
    const p=path.at(s,t*width)
    return ground(p.x,p.z)
  }))
  const start = groundHeight(0)+0.3, end = groundHeight(path.length)+0.3
  return (s: number) => Math.max(start+(end-start)*s/path.length,groundHeight(s)+0.3)
}

export function bridgePlan(p:Point[],w:number,kind:string,ground:Ground,measured?:Point[],followAxis=false) {
  const a=p[0], b=p[p.length-1], chord=dist(a,b)
  if(chord<3) return
  const bend=Math.max(...p.map(([x,z])=>Math.abs((x-a[0])*(b[1]-a[1])-(z-a[1])*(b[0]-a[0]))/chord))
  // Long bends are followed, the small kinks of the data are not.
  const curved=followAxis || bend>4, axis=curved?p:[a,b], path=line(axis), {length}=path
  // Beyond the ends the axis goes on straight.
  const point=(s:number,t:number):Point=>{
    const {x,z,tx,tz}=path.at(s), beyond=s<0?s:Math.max(0,s-length)
    return [x+beyond*tx-t*tz,z+beyond*tz+t*tx]
  }
  const motorway=kind==='motorway'
  const level=measured?.length?deckProfile(measured):undefined
  let deck=Math.max(ground(...a),ground(...b))+.35
  if(!level) {
    for(let s=1;s<length;s+=1.8) for(const t of [-1,0,1]) deck=Math.max(deck,ground(...point(s,t*w*.5))+.28)
    if (motorway) deck=Math.max(deck,ground(...point(length/2,0))+7)
  }
  // Height of the deck at distance s along the axis.
  const at=level??(()=>deck)
  const approach=(end:Point,s:number)=>Math.min(28,Math.max(3,(at(s)-ground(...end))*2.3))
  return {a,b,axis,length,point,at,motorway,approach,curved}
}

/** The decks that carry whoever walks over the bridges. */
export function deckPlans(bridges:Network['bridges'], ground:Ground):Deck[] {
  return bridges.map(measuredBridge).flatMap(({p,w,kind,id,name,y})=>{
    if(p.length<2 || id===castleFootbridge || kind==='narrow_gauge' || kind==='rail' || kind==='motorway') return []
    const plan=bridgePlan(p,w,kind,ground,y,name===campusBridge)
    if(!plan) return []
    const {a,b,axis,length,at,point,approach}=plan
    const arch=id===36913600 || id===120661967
    const profile=arch?makeDeckY(line(p),ground,p,w,y):at
    const start=arch?3:approach(a,0)+.5, end=arch?3:approach(b,length)+.5
    const ya=profile(0), yb=profile(length)
    const ha=ground(...point(-start,0)), hb=ground(...point(length+end,0))
    const deck={axis,w,length,start,end,ya,yb,ha,hb,profile}
    return id===120661967 ? [deck,stairDeck()] : [deck]
  })
}

function stairDeck():Deck {
  const from=3.1, {to,top,foot,near}=stairs, middle=near+1.5
  return {axis:[from,to].map((w):Point=>[...fromBridge(middle,w)]),w:3.3,length:to-from,start:1,end:.6,ya:top,yb:foot,ha:top,hb:foot,profile:s=>stairLevel(from+s)}
}

export const footbridges=(bridges:Network['bridges'], ground:Ground):Ground => deckSurface(deckPlans(bridges,ground))

/** The decks with their parapets, for what must not rise through them. */
export const overBridges=(bridges:Network['bridges'], ground:Ground):Ground => deckSurface(deckPlans(bridges,ground).map(d=>({...d,w:d.w+1.4})))
