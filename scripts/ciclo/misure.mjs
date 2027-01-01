// What a photograph with a measured camera says about one wall, and what the model built for the game has in the same place.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Matrix4, Vector3 } from 'three'
import { radice } from '../facciate/archivio.mjs'
import { citta, muroDi } from '../facciate/citta.mjs'
import { ottica, parete } from '../facciate/geometria.mjs'
import { posaDocumentata } from '../regia/pose-documentate.mjs'
import { impedimentoRiscontri, riscontriDi } from '../regia/riscontri.mjs'

const cartella='docs/verifica-fronti/isolati'
const json=path=>JSON.parse(readFileSync(join(radice,path),'utf8'))

/** The fronts of docs/verifica-fronti/isolati/ whose photograph has a measured camera. */
export function frontiMisurati() {
  return readdirSync(join(radice,cartella)).filter(f=>f.endsWith('.json')).flatMap(file=>{
    const caso=json(cartella+'/'+file)
    return caso.fronti.flatMap(fronte=>{
      const foto=caso.foto.find(f=>f.id===fronte.foto)
      return foto?.camera?[{...fronte,caso:caso.id,foto}]:[]
    })
  })
}

let perId
export const edificio=id=>(perId??=new Map(citta().edifici.map(b=>[b.id,b]))).get(id)

/** The wall of a front: a side of a footprint, or the stretch of it between two distances from the left. */
export function muro({id,sagoma,lato,tratto,quote,muroDaScheda}) {
  const intero=muroDaScheda?json(`docs/riferimenti/facciate/${id}.json`).muro:muroDi(edificio(sagoma),lato)
  if (!tratto && !quote) return intero
  const {punto,lunghezza}=parete(intero), at=s=>{ const [x,,z]=punto([s,0]); return [x,z] }, [da,a]=tratto??[0,lunghezza]
  return {da:at(da),a:at(a),basso:quote?.[0]??intero.basso,alto:quote?.[1]??intero.alto}
}

/** Width against the footprint, eaves of a second building against the LiDAR. `ferma` says why the front cannot be used. */
export function riscontri(fronte) {
  const {foto,tolleranzaPx,guide,scala}=fronte
  const carta={...foto,sagoma:fronte.sagoma,lato:fronte.lato,muro:muro(fronte),
    misure:{tolleranzaPx,guide:[guide[0].slice(1),guide[1]?.slice(1)??null],gronda:scala??null}}
  const {larghezza,scala:gronda}=riscontriDi(carta,edificio,posaDocumentata(carta))
  return {larghezza,gronda,ferma:impedimentoRiscontri({larghezza,scala:gronda})}
}

/** Where a pixel of the photograph falls on the wall: metres from the left end, absolute height. */
export function sulMuro(camera,size,wall,pixel) {
  const view=ottica(camera,size), {coordinate}=parete(wall), o=coordinate(view.centro), d=view.raggio(pixel)
  const p=coordinate(view.centro.map((v,i)=>v+d[i])), t=-o.out/(p.out-o.out)
  return t>0?{s:o.s+t*(p.s-o.s),y:o.y+t*(p.y-o.y)}:null
}

/** The triangles of the scene within `side` metres of the wall, as [s, y, out] corners. Versions for the distance stay out. */
export function triangoli(scene,wall,side=1,depth=[-3,8]) {
  const {lunghezza,coordinate}=parete(wall), list=[], v=new Vector3()
  scene.updateMatrixWorld(true)
  const visit=o=>{
    if (o.userData.beyond!==undefined) return
    if (o.isMesh) {
      const {position}=o.geometry.attributes, {index}=o.geometry, count=index?.count??position.count
      const {start,count:drawn}=o.geometry.drawRange, end=Math.min(count,start+drawn)
      const places=o.isInstancedMesh?Array.from({length:o.count},(_,i)=>{ const m=new Matrix4(); o.getMatrixAt(i,m); return m.premultiply(o.matrixWorld) }):[o.matrixWorld]
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
      const {min,max}=o.geometry.boundingBox
      for (const matrix of places) {
        const corners=[]
        for (const x of [min.x,max.x]) for (const y of [min.y,max.y]) for (const z of [min.z,max.z]) corners.push(coordinate(v.set(x,y,z).applyMatrix4(matrix).toArray()))
        const span=k=>[Math.min(...corners.map(c=>c[k])),Math.max(...corners.map(c=>c[k]))], [s0,s1]=span('s'), [o0,o1]=span('out')
        if (s1<-side || s0>lunghezza+side || o1<depth[0] || o0>depth[1]) continue
        for (let i=start;i+2<end;i+=3) {
          const t=[0,1,2].map(k=>{ const c=coordinate(v.fromBufferAttribute(position,index?index.getX(i+k):i+k).applyMatrix4(matrix).toArray()); return [c.s,c.y,c.out] })
          if (t.some(p=>p[0]>=-side && p[0]<=lunghezza+side && p[2]>=depth[0] && p[2]<=depth[1])) list.push(t)
        }
      }
    }
    o.children.forEach(visit)
  }
  visit(scene)
  return list
}

const step=.01
/** How far the model stands out from the wall along the vertical at `s`, seen from `front` metres before it: one value every centimetre from `low`. */
export function profilo(list,s,[low,high],front=.9) {
  const out=new Float32Array(Math.round((high-low)/step)+1).fill(-Infinity)
  for (const t of list) {
    const ends=[]
    for (let k=0;k<3;k++) {
      const [a,b]=[t[k],t[(k+1)%3]]
      if (a[0]===b[0] || (a[0]-s)*(b[0]-s)>0) continue
      const f=(s-a[0])/(b[0]-a[0])
      ends.push([a[1]+f*(b[1]-a[1]),a[2]+f*(b[2]-a[2])])
    }
    if (ends.length<2) continue
    ends.sort((a,b)=>a[0]-b[0])
    const [p,q]=[ends[0],ends.at(-1)]
    for (let i=Math.max(0,Math.ceil((p[0]-low)/step-1e-6));i<out.length && low+i*step<=q[0]+1e-6;i++) {
      const d=q[0]-p[0]>1e-6?p[1]+(low+i*step-p[0])/(q[0]-p[0])*(q[1]-p[1]):Math.max(p[1],q[1])
      if (d<=front && d>out[i]) out[i]=d
    }
  }
  return out
}

/**
 * The height in the model of what the photograph shows at `y`, within `finestra` metres. `cima` is the top of the wall, `cuspide` the point where its two slopes meet.
 * `sporge` and `rientra` are where the surface, going up, comes forward or goes back the most. `piano` is the top of what stands before the wall, like a landing.
 * The edge may be the wrong one: the round draws it over the capture, to be looked at.
 */
export function quotaModello(list,{s,y,tipo,finestra=1.5}) {
  if (tipo==='cuspide') {
    // Beside the point, where a cross would hide it.
    const [a,b,c,d]=[-1,-.5,.5,1].map(k=>quotaModello(list,{s:s+k,y,tipo:'cima',finestra:3}))
    return [a,b,c,d].includes(null)?null:(2*b-a+2*c-d)/2
  }
  const span=tipo==='cima'?Math.max(3,finestra):finestra, low=y-span, out=profilo(list,s,[low,y+span],tipo==='piano'?3:.9)
  if (tipo==='cima') {
    // The roof starts behind the face. An opening is a recess: above a gap with nothing in it there is something else, like a chimney.
    let top=null, last=0
    for (let i=0;i<out.length && (top===null || i-last<.3/step);i++) {
      if (out[i]>-.15) top=i
      if (out[i]>-1) last=i
    }
    return top===null || top===out.length-1?null:low+top*step
  }
  const sign=tipo==='sporge'?1:-1
  let best=null, most=.05
  for (let i=1;i<out.length;i++) {
    const jump=sign*(out[i]-out[i-1])
    if (Number.isFinite(jump) && jump>most) { most=jump; best=low+(i-.5)*step }
  }
  return best
}

const media=list=>list.reduce((a,b)=>a+b)/list.length
/** Heights annotated on a front: the mean of their points on the photograph and in the scene of the game, which may be missing. */
export function quoteDi(fronte,scena,list=scena && triangoli(scena,muro(fronte))) {
  if (!fronte.livelli?.length) return []
  const wall=muro(fronte), {lunghezza}=parete(wall)
  return fronte.livelli.map(({nome,punti})=>{
    const lette=punti.map(p=>({...p,...sulMuro(fronte.foto.camera,fronte.foto.size,wall,p.pixel)}))
    const nel=list?lette.map(p=>quotaModello(list,{...p,s:Math.max(.05,Math.min(lunghezza-.05,p.s))})):[null]
    const foto=media(lette.map(p=>p.y)), gioco=nel.includes(null)?null:media(nel)
    return {nome,s:+media(lette.map(p=>p.s)).toFixed(2),foto:+foto.toFixed(2),gioco:gioco===null?null:+gioco.toFixed(2),scarto:gioco===null?null:+(gioco-foto).toFixed(2)}
  })
}

/** The heights of the fronts inside a rectangle, by id. */
export function quoteDelTratto([x0,z0,x1,z1],scena) {
  const inside=({da,a})=>[da,a].every(([x,z])=>x>=x0 && x<=x1 && z>=z0 && z<=z1)
  return Object.fromEntries(frontiMisurati().filter(f=>f.livelli && inside(muro(f))).map(f=>[f.id,quoteDi(f,scena)]))
}
