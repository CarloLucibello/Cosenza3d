import { packSky, skyGrid, skyPages, tall, wide, type SkyPlanes } from '../cielo.ts'
import type { Ground, Obstacle } from '../geo.ts'

const {step,coarse,low,high,base,levels,west,north,columns,rows}=skyGrid, {slot,deep,pages}=skyPages
// Heights are sampled twice as finely as the shares, so that narrow streets stay open.
const fine=step/2, across=2*columns, down=2*rows
const reach=[2,4,6,8,11,15,20,28,40,60,90], directions=16

/** Tops of the structures over the ground, on the fine grid. */
function relief(ground:Ground,structures:Obstacle[]) {
  const floor=new Float32Array(across*down), top=new Float32Array(across*down)
  for (let j=0;j<=rows;j++) for (let i=0;i<=columns;i++) {
    const y=ground(west+i*step,north+j*step)
    for (const [a,b] of [[2*i,2*j],[2*i-1,2*j],[2*i,2*j-1],[2*i-1,2*j-1]]) if (a>=0 && b>=0 && a<across && b<down) floor[b*across+a]=y
  }
  top.set(floor)
  for (const {ring,holes,top:height,overhead,tread} of structures) {
    if (overhead || tread) continue
    const rings=[ring,...holes??[]], zs=ring.map(p=>p[1])
    for (let j=Math.max(0,Math.ceil((Math.min(...zs)-north)/fine-.5));j<=Math.min(down-1,Math.floor((Math.max(...zs)-north)/fine-.5));j++) {
      const z=north+(j+.5)*fine, cuts:number[]=[]
      for (const r of rings) r.forEach(([x0,z0],k)=>{
        const [x1,z1]=r[(k+1)%r.length]
        if (z0>z!==z1>z) cuts.push(x0+(z-z0)/(z1-z0)*(x1-x0))
      })
      cuts.sort((a,b)=>a-b)
      for (let k=0;k+1<cuts.length;k+=2) {
        const last=Math.min(across-1,Math.floor((cuts[k+1]-west)/fine-.5))
        for (let i=Math.max(0,Math.ceil((cuts[k]-west)/fine-.5));i<=last;i++) top[j*across+i]=Math.max(top[j*across+i],height)
      }
    }
  }
  return {floor,top}
}

/** For each square without a value, that of the nearest one that has it: walls are lit like the street in front of them. */
function spread(values:Float32Array,known:Uint8Array) {
  const from=Int32Array.from(known,(k,i)=>k?i:-1)
  const pass=(ahead:boolean,near:[number,number][])=>{
    for (let b=0;b<rows;b++) for (let a=0;a<columns;a++) {
      const i=ahead?a:columns-1-a, j=ahead?b:rows-1-b, at=j*columns+i
      let best=from[at]
      if (best===at) continue
      let least=best<0?Infinity:(best%columns-i)**2+(Math.floor(best/columns)-j)**2
      for (let k=0;k<near.length;k++) {
        const u=i+near[k][0], v=j+near[k][1]
        if (u<0 || v<0 || u>=columns || v>=rows) continue
        const other=from[v*columns+u]
        if (other<0) continue
        const away=(other%columns-i)**2+(Math.floor(other/columns)-j)**2
        if (away<least) { best=other; least=away }
      }
      from[at]=best
    }
  }
  for (let turn=0;turn<2;turn++) {
    pass(true,[[-1,0],[0,-1],[-1,-1],[1,-1]])
    pass(false,[[1,0],[0,1],[1,1],[-1,1]])
  }
  return values.map((v,i)=>from[i]<0?1:values[from[i]])
}

/** Keeps what depends only on `parts`, or computes it: scripts/riuso.mjs. */
type Reuse=(parts:Uint8Array[],make:()=>Uint8Array)=>Uint8Array
const bytesOf=({buffer,byteOffset,byteLength}:ArrayBufferView)=>new Uint8Array(buffer as ArrayBuffer,byteOffset,byteLength)

/** Cuts the whole grid into the pages of src/cielo.ts. */
export function paged(shares:Uint8Array[],heights:Uint16Array):SkyPlanes {
  const inside=(i:number,n:number)=>Math.min(n-1,Math.max(0,i)), ground=new Uint16Array(pages.length*deep**2)
  const cut=shares.map(plane=>{
    const out=new Uint8Array(pages.length*slot**2)
    let at=0
    for (const {i,j,side} of pages) for (let y=-1;y<slot-1;y++) for (let x=-1;x<slot-1;x++) {
      let sum=0
      for (let b=0;b<side;b++) for (let a=0;a<side;a++) sum+=plane[inside(j+y*side+b,rows)*columns+inside(i+x*side+a,columns)]
      out[at++]=Math.round(sum/side**2)
    }
    return out
  })
  let at=0
  for (const {i,j,side} of pages) for (let y=0;y<deep;y++) for (let x=0;x<deep;x++) ground[at++]=heights[inside(j/coarse+y*side,tall)*wide+inside(i/coarse+x*side,wide)]
  return {shares:cut,ground}
}

/** The share of the sky seen by each square of the grid, low and high, and the height of the ground every `coarse` squares. */
export function wholeSky(ground:Ground,structures:Obstacle[]) {
  const {floor,top}=relief(ground,structures)
  return {shares:horizons(floor,top),heights:soil(ground)}
}
function soil(ground:Ground) {
  const heights=new Uint16Array(wide*tall)
  for (let j=0;j<tall;j++) for (let i=0;i<wide;i++) heights[j*wide+i]=Math.max(0,Math.round(2*(ground(west+i*coarse*step,north+j*coarse*step)-base)))
  return heights
}

/** The file read by `hideSky`: the horizon of each square in 16 directions, from the ground and the buildings of the game. */
export function skyFile(ground:Ground,structures:Obstacle[],reuse:Reuse=(_,make)=>make()) {
  const {floor,top}=relief(ground,structures), heights=soil(ground), places=Int32Array.from(pages.flatMap(({i,j,side})=>[i,j,side]))
  return reuse([floor,top,heights,places].map(bytesOf),()=>packSky(paged(horizons(floor,top),heights)))
}

function horizons(floor:Float32Array,top:Float32Array) {
  const cells=columns*rows, near=reach.length, shares:Uint8Array[]=[]
  const [di,dj,offset]=[0,1,2].map(()=>new Int32Array(directions*near)), away=new Float64Array(directions*near)
  for (let k=0;k<directions;k++) reach.forEach((d,n)=>{
    const a=2*Math.PI*(k+.5)/directions, r=k*near+n
    di[r]=Math.round(d*Math.cos(a)/fine)
    dj[r]=Math.round(d*Math.sin(a)/fine)
    offset[r]=dj[r]*across+di[r]
    away[r]=fine*Math.hypot(di[r],dj[r])
  })
  const edge=Math.ceil(reach.at(-1)!/fine)+1
  for (const rise of [low,high]) {
    const seen=new Float32Array(cells), known=new Uint8Array(cells)
    for (let j=0;j<rows;j++) for (let i=0;i<columns;i++) {
      const a=2*i, b=2*j, here=b*across+a, y=floor[here]+rise, at=j*columns+i
      // Open when at least one of its four parts is.
      if (!(top[here]<y || top[here+1]<y || top[here+across]<y || top[here+across+1]<y)) continue
      const inner=a>=edge && b>=edge && a<across-edge && b<down-edge
      let sum=0
      for (let k=0;k<directions;k++) {
        let slope=0
        for (let r=k*near;r<(k+1)*near;r++) {
          if (!inner) {
            const u=a+di[r], v=b+dj[r]
            if (u<0 || v<0 || u>=across || v>=down) break
          }
          const s=(top[here+offset[r]]-y)/away[r]
          if (s>slope) slope=s
        }
        sum+=1/(1+slope*slope)
      }
      seen[at]=sum/directions
      known[at]=1
    }
    shares.push(Uint8Array.from(spread(seen,known),v=>Math.round(v*levels)))
  }
  return shares
}
