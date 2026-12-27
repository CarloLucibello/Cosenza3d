/**
 * Coarse version of a square of `size` cells, as a right-triangulated irregular network (as in Mapbox Martini).
 * Along the sides asked for, every node stays on the border of the square, so that neighbours meet at any level of
 * detail: where the network skips some, the triangle on the edge becomes a fan from its opposite corner.
 */
export function coarsener(size:number) {
  const side=size+1, count=2*size*size-2, parents=count-size*size
  const corners=new Uint16Array(count*4), crossed=new Uint8Array(size*size), edges=new Uint8Array(count)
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
    // The sides of the square that an edge of the triangle lies along.
    const along=(x:number,y:number,u:number,v:number)=>(x===0 && u===0?1:0)|(x===size && u===size?2:0)|(y===0 && v===0?4:0)|(y===size && v===size?8:0)
    edges[i]=along(ax,ay,bx,by)|along(bx,by,cx,cy)|along(cx,cy,ax,ay)
    if (i<parents) continue
    // The full ground splits its cells along the anti-diagonal: the leaves cut along the other one differ at the centre.
    if ((cx-ax)*(cy-ay)>0) crossed[Math.min(ay,cy)*size+Math.min(ax,cx)]=1
    if ((cx-bx)*(cy-by)>0) crossed[Math.min(by,cy)*size+Math.min(bx,cx)]=1
  }
  // Per hypotenuse midpoint: the greatest error above and below, and the lowest bound of the nodes inside the
  // triangle when the bounds are given by nodes.
  const split=new Uint8Array(side*side), stat=new Float32Array(4*side*side)

  /**
   * `heights` has `side`² nodes by rows. Cells set in `keep` are left to the caller, which draws them in full; the
   * ones whose diagonal matters are added to them. The coarse surface rises at most `up` and sinks at most `down`
   * metres from the full one, and `emit` receives its triangles as node numbers. Bounds given by nodes apply to a
   * triangle as the lowest of those inside it. `borders` has a bit for each side (west, east, north, south) that a
   * neighbour draws in full, with the nodes in the fans.
   */
  return function coarsen(heights:Float32Array, keep:Uint8Array, up:number|Float32Array, down:number|Float32Array, emit:(a:number,b:number,c:number)=>void, borders=15) {
    const upField=typeof up==='number'?undefined:up, downField=typeof down==='number'?undefined:down, field=!!upField
    split.fill(0)
    for (let k=0;k<stat.length;k+=4) { stat[k]=stat[k+1]=0; stat[k+2]=stat[k+3]=Infinity }
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
      const i=y*side+x
      if (!crossed[y*size+x]) continue
      const twist=(heights[i]+heights[i+side+1]-heights[i+1]-heights[i+side])/2
      let rises=up as number, sinks=down as number
      if (upField) {
        rises=Math.min(upField[i],upField[i+1],upField[i+side],upField[i+side+1])
        sinks=Math.min(downField![i],downField![i+1],downField![i+side],downField![i+side+1])
      }
      if (twist>rises || twist< -sinks) keep[y*size+x]=1
    }
    for (let i=count-1;i>=0;i--) {
      const ax=corners[4*i], ay=corners[4*i+1], bx=corners[4*i+2], by=corners[4*i+3]
      const mx=(ax+bx)>>1, my=(ay+by)>>1, cx=mx+my-ay, cy=my+ax-mx, m=my*side+mx
      if (split[m]) continue
      const ia=ay*side+ax, ib=by*side+bx, ic=cy*side+cx
      const a=heights[ia], b=heights[ib], d=(a+b)/2-heights[m]
      let high=Infinity, low=Infinity, rises=up as number, sinks=down as number
      // Where the fan takes the surface to the nodes of a border it can add as much again: half the room is left.
      const share=edges[i]&borders?.5:1
      if (i<parents) {
        const l=((ay+cy)>>1)*side+((ax+cx)>>1), r=((by+cy)>>1)*side+((bx+cx)>>1)
        if (split[l] || split[r]) { split[m]=1; continue }
        if (field) { rises=Math.min(stat[4*l+2],stat[4*r+2]); sinks=Math.min(stat[4*l+3],stat[4*r+3]) }
        rises*=share; sinks*=share
        if (d>rises || d< -sinks) { split[m]=1; continue }
        // Cheap bound from the two halves; the exact error is needed only when it is not enough.
        high=Math.max(d,0)+Math.max(stat[4*l],stat[4*r])
        low=Math.max(-d,0)+Math.max(stat[4*l+1],stat[4*r+1])
      } else {
        if (field) {
          rises=Math.min(upField![ia],upField![ib],upField![ic],upField![m])
          sinks=Math.min(downField![ia],downField![ib],downField![ic],downField![m])
        }
        rises*=share; sinks*=share
        if (d>rises || d< -sinks || keep[((ay+cy)>>1)*size+((ax+cx)>>1)] || keep[((by+cy)>>1)*size+((bx+cx)>>1)]) {
          split[m]=1
          continue
        }
        // Next to the leaves: the middle of the edge, and the centres of the two cells where they are cut the other way.
        const c=heights[ic]
        const e1=(cx-ax)*(cy-ay)>0?(a+c)/2-(heights[Math.min(ay,cy)*side+Math.min(ax,cx)+1]+heights[Math.min(ay,cy)*side+Math.min(ax,cx)+side])/2:0
        const e2=(cx-bx)*(cy-by)>0?(b+c)/2-(heights[Math.min(by,cy)*side+Math.min(bx,cx)+1]+heights[Math.min(by,cy)*side+Math.min(bx,cx)+side])/2:0
        high=Math.max(d,e1,e2,0)
        low=Math.max(-d,-e1,-e2,0)
      }
      if (i<parents && (high>rises || low>sinks)) {
        const c=heights[cy*side+cx], scale=2/(4*((bx-ax)*(cy-ay)-(by-ay)*(cx-ax)))
        // In half cells: the nodes and the centres of the cells, where the two surfaces can differ most.
        const bu=(cy-ay)*scale, bv=-(cx-ax)*scale, cu=-(by-ay)*scale, cv=(bx-ax)*scale
        high=low=0
        for (let v=2*Math.min(ay,by,cy);v<=2*Math.max(ay,by,cy);v++) {
          const dv=v-2*ay, rowB=dv*bv, rowC=dv*cv
          for (let u=2*Math.min(ax,bx,cx)+(v&1);u<=2*Math.max(ax,bx,cx);u+=2) {
            const du=u-2*ax, wb=du*bu+rowB, wc=du*cu+rowC
            if (wb<0 || wc<0 || wb+wc>1) continue
            const j=(v>>1)*side+(u>>1)
            const e=a+(b-a)*wb+(c-a)*wc-(v&1?(heights[j+1]+heights[j+side])/2:heights[j])
            if (e>high) high=e
            else if (-e>low) low=-e
          }
        }
        if (high>rises || low>sinks) { split[m]=1; continue }
      } else if (high>rises || low>sinks) { split[m]=1; continue }
      stat[4*m]=Math.max(stat[4*m],high)
      stat[4*m+1]=Math.max(stat[4*m+1],low)
      if (field) { stat[4*m+2]=Math.min(stat[4*m+2],rises); stat[4*m+3]=Math.min(stat[4*m+3],sinks) }
    }
    function put(ax:number,ay:number,bx:number,by:number,cx:number,cy:number) {
      if (fan(ax,ay,bx,by,cx,cy) || fan(bx,by,cx,cy,ax,ay) || fan(cx,cy,ax,ay,bx,by)) return
      emit(ay*side+ax,by*side+bx,cy*side+cx)
    }
    // The edge from u to v, if it skips nodes of a border that must keep them, as triangles from w to each step.
    function fan(ux:number,uy:number,vx:number,vy:number,wx:number,wy:number) {
      const vertical=ux===vx && (ux===0 && borders&1 || ux===size && borders&2), horizontal=uy===vy && (uy===0 && borders&4 || uy===size && borders&8)
      const steps=vertical?Math.abs(vy-uy):horizontal?Math.abs(vx-ux):0
      if (steps<2) return false
      const dx=Math.sign(vx-ux), dy=Math.sign(vy-uy)
      for (let k=0;k<steps;k++) put(ux+k*dx,uy+k*dy,ux+(k+1)*dx,uy+(k+1)*dy,wx,wy)
      return true
    }
    function triangle(ax:number,ay:number,bx:number,by:number,cx:number,cy:number) {
      const mx=(ax+bx)>>1, my=(ay+by)>>1, leaf=Math.abs(ax-cx)+Math.abs(ay-cy)===1
      if (!leaf && split[my*side+mx]) {
        triangle(cx,cy,ax,ay,mx,my)
        triangle(bx,by,cx,cy,mx,my)
      } else if (!leaf || !keep[Math.min(ay,by,cy)*size+Math.min(ax,bx,cx)]) put(ax,ay,bx,by,cx,cy)
    }
    triangle(0,0,size,size,size,0)
    triangle(size,size,0,0,0,size)
  }
}
