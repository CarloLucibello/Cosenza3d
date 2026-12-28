import { packSky, skyGrid, tall, wide } from '../cielo.ts'
import type { Ground, Obstacle } from '../geo.ts'

const {step,coarse,low,high,base,levels,west,north,columns,rows}=skyGrid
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
  const from=Int32Array.from(known,(k,i)=>k?i:-1), away=(i:number,j:number,s:number)=>s<0?Infinity:(s%columns-i)**2+(Math.floor(s/columns)-j)**2
  const pass=(order:(n:number,size:number)=>number,near:[number,number][])=>{
    for (let b=0;b<rows;b++) for (let a=0;a<columns;a++) {
      const i=order(a,columns), j=order(b,rows), at=j*columns+i
      for (const [di,dj] of near) {
        const u=i+di, v=j+dj
        if (u<0 || v<0 || u>=columns || v>=rows) continue
        const other=from[v*columns+u]
        if (away(i,j,other)<away(i,j,from[at])) from[at]=other
      }
    }
  }
  for (let turn=0;turn<2;turn++) {
    pass(n=>n,[[-1,0],[0,-1],[-1,-1],[1,-1]])
    pass((n,size)=>size-1-n,[[1,0],[0,1],[1,1],[-1,1]])
  }
  return values.map((v,i)=>from[i]<0?1:values[from[i]])
}

/** The file read by `hideSky`: the horizon of each square in 16 directions, from the ground and the buildings of the game. */
export function skyFile(ground:Ground,structures:Obstacle[]) {
  const {floor,top}=relief(ground,structures), cells=columns*rows, shares:Uint8Array[]=[]
  const rays=Array.from({length:directions},(_,k)=>{
    const a=2*Math.PI*(k+.5)/directions
    return reach.map(d=>[Math.round(d*Math.cos(a)/fine),Math.round(d*Math.sin(a)/fine)]).map(([i,j])=>({i,j,away:fine*Math.hypot(i,j)}))
  })
  for (const rise of [low,high]) {
    const seen=new Float32Array(cells), known=new Uint8Array(cells)
    for (let j=0;j<rows;j++) for (let i=0;i<columns;i++) {
      const a=2*i, b=2*j, y=floor[b*across+a]+rise, at=j*columns+i
      // Open when at least one of its four parts is.
      let open=false
      for (const [u,v] of [[0,0],[1,0],[0,1],[1,1]]) open||=top[(b+v)*across+a+u]<y
      if (!open) continue
      let sum=0
      for (const ray of rays) {
        let slope=0
        for (const {i:di,j:dj,away} of ray) {
          const u=a+di, v=b+dj
          if (u<0 || v<0 || u>=across || v>=down) break
          slope=Math.max(slope,(top[v*across+u]-y)/away)
        }
        sum+=1/(1+slope*slope)
      }
      seen[at]=sum/directions
      known[at]=1
    }
    shares.push(Uint8Array.from(spread(seen,known),v=>Math.round(v*levels)))
  }
  const heights=new Uint16Array(wide*tall)
  for (let j=0;j<tall;j++) for (let i=0;i<wide;i++) heights[j*wide+i]=Math.max(0,Math.round(2*(ground(west+i*coarse*step,north+j*coarse*step)-base)))
  return packSky(shares,heights)
}
