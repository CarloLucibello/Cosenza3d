import type { Body } from './carrozzeria.ts'
import { Kind, Shape, unit, type V3 } from './forme.ts'

/**
 * A grid of quads laid on the nose (`end` 1) or the tail (-1) of the body, a few millimetres off the surface. `color` gives each
 * cell its colour, so that a lamp is a lens, a reflector and a bulb in a few quads.
 */
export function decal(shape:Shape,body:Body,end:number,z:[number,number],y:[number,number],cols:number,rows:number,
  kind:number,color:(u:number,v:number)=>number,lift=.004,kindAt:(u:number,v:number)=>number=()=>kind) {
  const point=(zz:number,yy:number):{p:V3,n:V3}=>{
    const x=body.face(end,zz,yy), e=.004
    const dz=(body.face(end,zz+e,yy)-body.face(end,zz-e,yy))/(2*e), dy=(body.face(end,zz,yy+e)-body.face(end,zz,yy-e))/(2*e)
    const n=unit([end,-end*dy,-end*dz])
    return {p:[x+n[0]*lift,yy+n[1]*lift,zz+n[2]*lift],n}
  }
  const grid=Array.from({length:rows+1},(_,r)=>Array.from({length:cols+1},(_,c)=>point(z[0]+(z[1]-z[0])*c/cols,y[0]+(y[1]-y[0])*r/rows)))
  for (let r=0;r<rows;r++) for (let c=0;c<cols;c++) {
    const k=kindAt((c+.5)/cols,(r+.5)/rows)
    const corners=[[c,r],[c+1,r],[c+1,r+1],[c,r+1]]
    // Colours at the corners, nudged towards the cell so that the edge of a lamp stays clean.
    const ids=corners.map(([cc,rr])=>{
      const {p,n}=grid[rr][cc]
      return shape.vertex(p,n,k,color((cc*.8+(c+.5)*.2)/cols,(rr*.8+(r+.5)*.2)/rows))
    })
    shape.quad(ids[0],ids[1],ids[2],ids[3])
  }
}

const mix=(a:number,b:number,t:number)=>{
  const c=(h:number,s:number)=>(h>>s)&255
  return [16,8,0].reduce((hex,s)=>hex|Math.round(c(a,s)+(c(b,s)-c(a,s))*t)<<s,0)
}

/** Head lamps, grille and plate on the nose; tail lamps and plate on the tail. */
export function fascia(shape:Shape,body:Body,rich:boolean) {
  const {s}=body, W=s.W/2, nose=s.line[0][1]
  const outline=(inside:(u:number,v:number)=>boolean,kind:number,color:(u:number,v:number)=>number)=>({
    colour:(u:number,v:number)=>inside(u,v)?color(u,v):0xffffff,kindAt:(u:number,v:number)=>inside(u,v)?kind:Kind.paint})
  for (const sgn of [-1,1]) {
    // Head lamp: a wedge, tall at the grille and thin at the fender, with a bright daytime strip along its lower edge.
    const top=nose-.02, bottom=top-.14
    const zs:[number,number]=sgn>0?[.40,W-.03]:[-(W-.03),-.40]
    const head=outline((u,v)=>v<.28+.72*(1-.85*u)*(1-.1*u),Kind.lamp,(u,v)=>{
      if (v<.3) return u<.1?0xb9bdbf:0xf3f5f5
      return mix(0x4d535a,0x9aa2a8,Math.max(0,.8-u)*(.4+v*.5))
    })
    decal(shape,body,1,zs,[bottom,top],rich?8:3,rich?3:1,Kind.lamp,(u,v)=>head.colour(sgn>0?u:1-u,v),.004,(u,v)=>head.kindAt(sgn>0?u:1-u,v))
    // Tail lamp: a red lens, brighter outside, with a white reversing light low and inside.
    const [low,high]=s.lamp
    const zt:[number,number]=sgn>0?[.46,W-.025]:[-(W-.025),-.46]
    const tail=outline((u,v)=>v<.58+.42*u,Kind.tail,(u,v)=>{
      if (v<.26 && u<.45) return 0xd9d6d0
      if (v<.26) return 0xa8281c
      return mix(0x7f1610,0xd5301f,u*.7+.3*v)
    })
    decal(shape,body,-1,zt,[low,high],rich?6:2,rich?4:1,Kind.tail,(u,v)=>tail.colour(sgn>0?u:1-u,v),.004,(u,v)=>tail.kindAt(sgn>0?u:1-u,v))
  }
  // Grille and lower intake, in black plastic; the plate in the middle.
  decal(shape,body,1,[-.3,.3],[nose-.225,nose-.12],rich?4:1,1,Kind.trim,(u,v)=>mix(0x151617,0x232527,v))
  decal(shape,body,1,[-.64,.64],[s.floor+.01,.33],rich?6:2,1,Kind.trim,()=>0x111213)
  decal(shape,body,-1,[-.7,.7],[.26,.4],rich?6:2,1,Kind.trim,()=>0x131415)
  const plate=(end:number,y:number)=>{
    const lo=y, hi=y+.11, z0=-.26, z1=.26
    const x=body.face(end,0,y+.055)+end*.011
    const corners:V3[]=[[x,lo,z0],[x,lo,z1],[x,hi,z1],[x,hi,z0]]
    const ids=corners.map(p=>shape.vertex(p,[end,0,0],Kind.plate,0xf4f4ee))
    shape.quad(ids[0],ids[1],ids[2],ids[3])
  }
  plate(1,.4)
  plate(-1,s.lamp[0]-.2<.3?.5:.66)
}

/** Mirrors, door handles, roof rails: small things that stick out of the sides. */
export function furniture(shape:Shape,body:Body,rich:boolean) {
  const {s}=body
  for (const sgn of [-1,1]) {
    // Mirror: a flattened housing on a short stalk.
    const mx=s.L/2-s.mirror, my=s.belt+.1, mz=sgn*(s.W/2+.055)
    const z0=Math.min(mz,mz+sgn*.1), z1=Math.max(mz,mz+sgn*.1)
    shape.box([mx-.09,my-.055,z0],[mx+.06,my+.055,z1],Kind.paint,0xffffff,'+x+y-y+z-z')
    shape.box([mx-.09,my-.055,z0],[mx-.09,my+.055,z1],Kind.trim,0x16181a,'-x')
    const stalkZ=sgn*(s.W/2-.01)
    shape.box([mx-.03,my-.045,Math.min(stalkZ,mz)],[mx+.04,my-.015,Math.max(stalkZ,mz)],Kind.trim,0x16181a)
    if (rich) for (const g of s.handles) {
      const x=s.L/2-g, y=s.belt-.1, z=sgn*(body.side(x,y)+.001)
      shape.box([x-.07,y-.012,Math.min(z,z+sgn*.022)],[x+.07,y+.012,Math.max(z,z+sgn*.022)],Kind.trim,0x2a2c2e)
    }
  }
  if (s.cladding || s.name==='familiare') {
    // Roof rails.
    const front=body.xw[1]-.1, back=body.xr[0]+.05, z=s.W/2*s.roof*.86, pieces=5
    for (const sgn of [-1,1]) for (let i=0;i<pieces;i++) {
      const x0=back+(front-back)*i/pieces, x1=back+(front-back)*(i+1)/pieces
      const y=(x:number)=>body.top(x)-.028
      const h=(x:number)=>y(x)
      shape.flat([[x0,h(x0)+.03,sgn*z-.014],[x1,h(x1)+.03,sgn*z-.014],[x1,h(x1)+.03,sgn*z+.014],[x0,h(x0)+.03,sgn*z+.014]],[0,1,0],Kind.trim,0x2a2c2f)
      for (const g of [-1,1]) shape.flat([[x0,h(x0),sgn*z+g*.014],[x1,h(x1),sgn*z+g*.014],[x1,h(x1)+.03,sgn*z+g*.014],[x0,h(x0)+.03,sgn*z+g*.014]],[0,0,g],Kind.trim,0x2a2c2f)
    }
  }
}
