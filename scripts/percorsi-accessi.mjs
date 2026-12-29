// The same centre point as scripts/accessi.mjs, then offsets up to the jambs.
const start=.55, rise=.36, radius=.45, step=.12

export function threshold(door,at,footway) {
  const limit=Math.max(0,door.width/2-radius)
  const sides=[0]
  for (let i=1;i<=Math.ceil(limit/.08);i++) {
    const s=Math.min(limit,i*.08)
    sides.push(s,-s)
  }
  const heights=sides.map(s=>footway(...at(start,s)))
  const open=sides.filter((_,i)=>Math.abs(heights[i]-door.level)<=rise)
  return {center:Number.isFinite(heights[0]),high:heights.some(Number.isFinite) && !open.length,open}
}

// Try a straight approach first. Otherwise walk a grid with four neighbours per point.
// A rise can rule out an edge without ruling out the same point from another side.
export function route(door,{approach,footway,destination},maxDistance=10,lateral=5.04) {
  const at=approach(door),{open,high}=threshold(door,at,footway)
  if (!open.length) return {status:high?'soglia-alta':'ostacolo'}
  function clear(t,s,u,v) {
    const n=Math.ceil(Math.hypot(u-t,v-s)/step)
    let h=footway(...at(t,s))
    for (let k=1;k<=n;k++) {
      const y=footway(...at(t+(u-t)*k/n,s+(v-s)*k/n))
      if (!Number.isFinite(y) || Math.abs(y-h)>rise) return false
      h=y
    }
    return true
  }
  for (const s of open) {
    const arrival=destination(at,start,start+maxDistance,s)
    if (arrival && clear(start,s,arrival.to,s)) {
      return {status:'percorribile',arrival:arrival.tipo,metri:arrival.to-start,deviazione:Math.abs(s)}
    }
  }

  const half=Math.floor(lateral/step), columns=2*half+1,rows=Math.floor(maxDistance/step)+1
  const queue=new Int32Array(rows*columns), previous=new Int32Array(queue.length).fill(-2)
  const side=id=>(id%columns-half)*step, depth=id=>start+Math.floor(id/columns)*step
  const initial=new Map()
  let head=0,tail=0
  for (const s of open) {
    const j=half+Math.round(s/step)
    for (const id of [j,j+1,j-1]) {
      if (id<0 || id>=columns || previous[id]!==-2 || !clear(start,s,start,side(id))) continue
      initial.set(id,s)
      previous[id]=-1
      queue[tail++]=id
    }
  }
  while (head<tail) {
    const id=queue[head++], t=depth(id),s=side(id)
    const arrival=destination(at,t,t,s)
    if (arrival) {
      let metres=0, deviation=Math.abs(s),first=id
      while (previous[first]!==-1) {
        first=previous[first]
        metres+=step
        deviation=Math.max(deviation,Math.abs(side(first)))
      }
      metres+=Math.abs(side(first)-initial.get(first))
      return {status:'percorribile',arrival:arrival.tipo,metri:metres,deviazione:Math.max(deviation,Math.abs(initial.get(first)))}
    }
    for (const next of [id+columns,id-1,id+1,id-columns]) {
      if (previous[next]!==-2 || Math.abs(next%columns-id%columns)>1) continue
      if (!clear(t,s,depth(next),side(next))) continue
      previous[next]=id
      queue[tail++]=next
    }
  }
  return {status:'nessun-percorso'}
}
