import type { Ground, Point } from '../geo.ts'

/** Height along a deck from its LiDAR levels, as [distance from the first vertex, height] pairs. */
export function deckProfile(y: Point[]) {
  return (s: number) => {
    if (s <= y[0][0]) return y[0][1]
    for (let i=1;i<y.length;i++) {
      if (s > y[i][0]) continue
      const [s0,h0] = y[i-1], [s1,h1] = y[i]
      return h0+(h1-h0)*(s-s0)/(s1-s0)
    }
    return y[y.length-1][1]
  }
}

/** A deck seen from above: its axis, width and length, the heights `ya` and `yb` of its ends, the ground `ha` and `hb` that the ramps `start` and `end` m long reach. */
export type Deck = { axis:Point[], w:number, length:number, start:number, end:number, ya:number, yb:number, ha:number, hb:number, profile:(s:number)=>number }

/** Distances of a point along a line, which goes on straight beyond its ends, and to its right. */
function along(axis:Point[],x:number,z:number) {
  let start=0, best=Infinity, s=0, t=0
  for(let i=1;i<axis.length;i++) {
    const a=axis[i-1], length=Math.hypot(axis[i][0]-a[0],axis[i][1]-a[1]), dx=(axis[i][0]-a[0])/length, dz=(axis[i][1]-a[1])/length
    const u=(x-a[0])*dx+(z-a[1])*dz, v=(z-a[1])*dx-(x-a[0])*dz
    const over=Math.max(i>1?-u:0,i<axis.length-1?u-length:0,0), off=Math.hypot(v,over)
    if(off<best) { best=off; s=start+Math.max(i>1?0:u,Math.min(i<axis.length-1?length:u,u)); t=v }
    start+=length
  }
  return {s,t}
}

/** Height of the deck at a point, or -Infinity off it. */
export function deckHeight({axis,w,length,start,end,ya,yb,ha,hb,profile}:Deck,x:number,z:number):number {
  const {s,t}=along(axis,x,z)
  if(s < -start || s>length+end || Math.abs(t)>w/2-.45) return -Infinity
  if(s<0) return ya+(ha-ya)*(-s/start)
  if(s>length) return yb+(hb-yb)*((s-length)/end)
  return profile(s)
}

export function deckSurface(decks:Deck[]):Ground {
  return (x,z)=>{
    let top=-Infinity
    for(const deck of decks) top=Math.max(top,deckHeight(deck,x,z))
    return top
  }
}
