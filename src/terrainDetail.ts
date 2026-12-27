/**
 * Coarse version of a square of `size` cells, as a right-triangulated irregular network (as in Mapbox Martini).
 * The vertices on the border of the square all stay, so that neighbours meet at any level of detail.
 */
export function coarsener(size:number) {
  const side=size+1, count=2*size*size-2, parents=count-size*size
  const corners=new Uint16Array(count*4)
  for (let i=0;i<count;i++) {
    let id=i+2, ax=0, ay=0, bx=0, by=0, cx=0, cy=0
    if (id&1) bx=by=cx=size
    else ax=ay=cy=size
    while ((id>>=1)>1) {
      const mx=(ax+bx)>>1, my=(ay+by)>>1
      if (id&1) { bx=ax; by=ay; ax=cx; ay=cy }
      else { ax=bx; ay=by; bx=cx; by=cy }
      cx=mx; cy=my
    }
    corners.set([ax,ay,bx,by],4*i)
  }
  const split=new Uint8Array(side*side), rise=new Float32Array(side*side), sink=new Float32Array(side*side)

  /**
   * `heights` has `side`² nodes by rows. Cells set in `keep` are left to the caller, which draws them in full; the
   * ones whose diagonal matters are added to them. The coarse surface rises at most `up` and sinks at most `down`
   * metres from the full one, and `emit` receives its triangles as node numbers.
   */
  return function coarsen(heights:Float32Array, keep:Uint8Array, up:number, down:number, emit:(a:number,b:number,c:number)=>void) {
    split.fill(0); rise.fill(0); sink.fill(0)
    for (let k=0;k<side;k++) split[k]=split[side*size+k]=split[side*k]=split[side*k+size]=1
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
      const i=y*side+x
      // The error at the centre of a cell drawn with the other diagonal.
      const twist=(heights[i]+heights[i+side+1]-heights[i+1]-heights[i+side])/2
      if (twist>up || twist< -down) keep[y*size+x]=1
    }
    for (let i=count-1;i>=0;i--) {
      const ax=corners[4*i], ay=corners[4*i+1], bx=corners[4*i+2], by=corners[4*i+3]
      const mx=(ax+bx)>>1, my=(ay+by)>>1, cx=mx+my-ay, cy=my+ax-mx, m=my*side+mx
      if (split[m]) continue
      const a=heights[ay*side+ax], b=heights[by*side+bx], d=(a+b)/2-heights[m]
      if (d>up || d< -down) { split[m]=1; continue }
      let high=Infinity, low=Infinity
      if (i<parents) {
        const l=((ay+cy)>>1)*side+((ax+cx)>>1), r=((by+cy)>>1)*side+((bx+cx)>>1)
        if (split[l] || split[r]) { split[m]=1; continue }
        // Cheap bound from the two halves; the exact error is needed only when it is not enough.
        high=Math.max(d,0)+Math.max(rise[l],rise[r])
        low=Math.max(-d,0)+Math.max(sink[l],sink[r])
      } else if (keep[((ay+cy)>>1)*size+((ax+cx)>>1)] || keep[((by+cy)>>1)*size+((bx+cx)>>1)]) {
        split[m]=1
        continue
      }
      if (high>up || low>down) {
        const c=heights[cy*side+cx], area=4*((bx-ax)*(cy-ay)-(by-ay)*(cx-ax))
        high=low=0
        // In half cells: the nodes and the centres of the cells, where the two surfaces can differ most.
        for (let v=2*Math.min(ay,by,cy);v<=2*Math.max(ay,by,cy);v++) {
          for (let u=2*Math.min(ax,bx,cx)+(v&1);u<=2*Math.max(ax,bx,cx);u+=2) {
            const wb=2*((u-2*ax)*(cy-ay)-(v-2*ay)*(cx-ax))/area, wc=2*((bx-ax)*(v-2*ay)-(by-ay)*(u-2*ax))/area
            if (wb<0 || wc<0 || wb+wc>1) continue
            const j=(v>>1)*side+(u>>1)
            const e=a+(b-a)*wb+(c-a)*wc-(v&1?(heights[j+1]+heights[j+side])/2:heights[j])
            if (e>high) high=e
            else if (-e>low) low=-e
          }
        }
        if (high>up || low>down) { split[m]=1; continue }
      }
      rise[m]=Math.max(rise[m],high)
      sink[m]=Math.max(sink[m],low)
    }
    function triangle(ax:number,ay:number,bx:number,by:number,cx:number,cy:number) {
      const mx=(ax+bx)>>1, my=(ay+by)>>1, leaf=Math.abs(ax-cx)+Math.abs(ay-cy)===1
      if (!leaf && split[my*side+mx]) {
        triangle(cx,cy,ax,ay,mx,my)
        triangle(bx,by,cx,cy,mx,my)
      } else if (!leaf || !keep[Math.min(ay,by,cy)*size+Math.min(ax,bx,cx)]) emit(ay*side+ax,by*side+bx,cy*side+cx)
    }
    triangle(0,0,size,size,size,0)
    triangle(size,size,0,0,0,size)
  }
}
