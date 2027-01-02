import * as THREE from 'three'
import { box, down, mitre, outline, overhang, railPanel, quad, ridges, signedArea, tileUV, tri, up, type Batch, type BuildingPart, type Facades, type Sector, type Shape, type Vec, type Wall } from './buildings.ts'
import { entranceUv, tileTint } from './materials.ts'
import { random, type Ground, type Point } from './geo.ts'
import { lift, planeHeight, roofBreaks } from './roofs.ts'
import { apertura, balconyCode, classificaMuri, coloreMuro, colonne, completa, corniceCode, hash, ingresso, letteraAl, osservato, pack, PIETRA, plinthCode, shutterCode, tintaStrada, unpack, UPPER,
  stradaDavanti, type Balcone, type Campata, type Contesto, type Prospetto } from './prospetto.ts'
import { altezzaTerra, epoca, zonaDi, type Zona } from './alzati.ts'
import type { Front } from './segni.ts'
import { apertureMisurate, type MisureCampata } from './prospettoAperture.ts'
import { gruppoFacciata, sagoma, type IdEdificio } from './edifici.ts'

// Only the street survey (scripts/ripetizioni.mjs) collects the bays as built, including changes on slopes.
type Observer=(id:string,index:number,side:Wall,bays:Campata[],edificio?:IdEdificio)=>void
let observe:Observer|undefined
export function osservaFronti(fn?:Observer) { observe=fn }

/** `tone` is the colour of the wall. */
export type Entrance={id:string,edificio?:IdEdificio,lato:number,campata:number,type:string,at:Point,normal:Point,width:number,level:number,tone:THREE.Color}
type Opening=Pick<Entrance,'at'|'normal'|'width'>
const surveys=new WeakMap<Ground,{entries:Entrance[],openings:Opening[],cliffs:number}>()
export function collectEntrances(ground:Ground) {
  const survey={entries:[] as Entrance[],openings:[] as Opening[],cliffs:0,finish:()=>surveys.delete(ground)}
  surveys.set(ground,survey)
  return survey
}

// A generated door here would open onto a bank steeper than a person can walk on.
function cliff([x,z]:Point,[nx,nz]:Point,ground:Ground) {
  const height=(d:number)=>ground(x+nx*d,z+nz*d)
  return Math.abs(height(3)-height(.5))>2
}

export type Profile={
  section:number
  era:number // ISTAT E8…E16
  use:'residential'|'commercial'|'industrial'|'agricultural'|'public'|'other'
  floors:number
  wall:string
  cover:string
  sheet:boolean
  zone?:Zona
  campus?:true
  hold?:boolean // waits for its photographs: keeps the rules of before the census
  origin:Record<'section'|'era'|'use'|'floors'|'wall'|'cover'|'sheet','misurato'|'dedotto'|'stimato'>
}
// What the balconies of a wall need of it and of the walls around the corner.
type Piano={top:number,storey:number,edges:number[],prospetto:Prospetto,letterOf:(bay:number,j:number)=>string,facing:Vec,bands:{left:number,right:number,split:number,floors:number}[],bayBand:number[],front:Front,misure?:Map<number,MisureCampata>}
type Family='mattoni'|'intonaco'|'fasce'|'nastro'|'tapparelle'|'casa'|'capannone'
type Ledge={ every:number, wide:number, depth:number, solid:boolean }
type Look={
  family:Family, row:number, bay:number, floors:number
  paint:THREE.Color, wall:THREE.Color, deck:THREE.Color
  declared:string, tint:number // colour on the card and tone of the street, before the variation of the building
  slab:THREE.Color, ledge:Ledge|null
  ground:'shops'|'garage'|'homes'
}

const white=new THREE.Color('#e7e3d9')
const tank=['#d9d8d2','#8fa0ab','#b9b6ae'].map(c=>new THREE.Color(c))
const canvas=['#668270','#d2b686','#b17862','#e1d7bc'].map(c=>new THREE.Color(c))
const rows:Record<Family,number>={mattoni:0,intonaco:1,fasce:2,nastro:3,tapparelle:4,casa:5,capannone:6}
// Some Cubi share a footprint and eaves with adjoining wings of a different use.
export const houseKey=(b:Pick<BuildingPart,'id'|'look'|'profile'>)=>gruppoFacciata(b)+(b.profile?.campus?':campus':'')

function facade(era:number,use:Profile['use'],floors:number,area:number):Family {
  if (use==='industrial' || use==='agricultural' || use==='other' && floors<=2 && area>400) return 'capannone'
  if (use!=='residential') return era<=10?'tapparelle':'nastro'
  if (floors<=2 || area<70 && floors<4) return 'casa'
  if (era<=9) return floors<4?'casa':'intonaco'
  if (era<=11) return floors>=6 && area>300?'tapparelle':'intonaco'
  if (era<=13) return area>=380 && floors>=5?'mattoni':floors>=5?'fasce':'tapparelle'
  return area>=300?'fasce':'intonaco'
}

export function buildingLooks(data:BuildingPart[]) {
  const groups=new Map<string,{area:number,main:BuildingPart,size:number}>()
  for (const b of data) {
    const key=houseKey(b), size=Math.abs(signedArea(b.ring))-(b.holes??[]).reduce((a,h)=>a+Math.abs(signedArea(h)),0)
    const group=groups.get(key)??{area:0,main:b,size:0}
    group.area+=size
    if (size>group.size) { group.main=b; group.size=size }
    groups.set(key,group)
  }
  const looks=new Map<string,Look>()
  for (const [key,{area,main:b}] of groups) {
    const {era=11,use='residential',floors=Math.max(1,Math.round(b.h/3.2))}=b.profile??{}
    const built=facade(era,use,floors,area)
    // A plaster read on a photograph is not brick.
    const family=b.wall && built==='mattoni'?'fasce':built
    const tint=tintaStrada(b.ring), brick=family==='mattoni', hold=b.profile?.hold, card=new THREE.Color(b.profile?.wall??b.wall??'#e7deca')
    // Brick is only on the bays: the sides, gables, piers and parapets around it are of pale plaster.
    if (brick && !hold) card.lerp(white,.7)
    const declared='#'+card.getHexString()
    const wall=new THREE.Color(hold?declared:coloreMuro(hash(sagoma(b.id)),declared,false,tint))
    const continuous=built==='mattoni' || era>=13 && area>350 || era===11 && floors>=5 && area>250
    const ledge=use!=='residential' || floors<2?null:
      continuous?{every:1,wide:1,depth:1.25,solid:era>=12}:
      family==='casa'?{every:4,wide:1,depth:.8,solid:false}:
      era===10 && floors>=6 && area>=450?{every:4,wide:3,depth:1.05,solid:false}:
      {every:era<=10?2:3,wide:era<=10?1:2,depth:era<10?.85:1.1,solid:era>=12 && floors>=5}
    const ground=use==='commercial' || use==='residential' && floors>=4 && era<=12 && area>=220?'shops':
      use==='industrial' || use==='agricultural' || use==='residential' && era>=13 && floors>=3?'garage':'homes'
    looks.set(key,{
      family,row:rows[family],floors,wall,declared,tint,ledge,ground,
      paint:brick?wall.clone().multiplyScalar(1.15):wall,
      bay:family==='capannone'?5:family==='nastro'?3.8:era<=10?3.15:3.45,
      slab:era<=10?wall.clone().lerp(white,.42):white,
      deck:new THREE.Color(b.profile?.cover??b.cover??'#aba59c')
    })
  }
  return looks
}

export const plainWall=new THREE.Color(1.1,1.11,1.1)
export function blockColours(data:BuildingPart[]) {
  const looks=buildingLooks(data)
  return (b:BuildingPart)=>{
    const look=looks.get(houseKey(b))
    if (!look) return
    const wall=new THREE.Color(coloreMuro(hash(sagoma(b.id)),look.declared,look.family==='mattoni',b.profile?.hold?tintaStrada(b.ring):look.tint,b.profile?.hold)).multiply(plainWall)
    return {wall,roof:new THREE.Color(b.profile?.cover??b.cover??look.deck)}
  }
}

const cell=(column:number,row:number,floors:number):Point=>[column,32*row+8+floors]
export const blank=cell(.5,6,.5)
const entranceHeight=2.5
/** Half of the widest model of src/walk/shops.ts, in the middle of its wall: no opening of the generator stays behind it. */
const MEZZA_BOTTEGA=1.9

function sheet(out:Batch,points:Vec[],color:THREE.Color,facing:Vec,uv:Point[]=points.map(()=>blank)) {
  for (let i=2;i<points.length;i++) tri(out,[points[0],points[i-1],points[i]],color,facing,[uv[0],uv[i-1],uv[i]])
}

function streetBands(edges:number[],length:number,groundAt:(t:number)=>number) {
  const bands:{left:number,right:number,low:number,high:number}[]=[], bayBand:number[]=[]
  let high=-Infinity
  for (let bay=0;bay<edges.length-1;bay++) {
    const [left,right]=[edges[bay],edges[bay+1]], steps=Math.max(2,Math.ceil((right-left)*length))
    let foot=Infinity, shoulder=-Infinity
    for (let j=0;j<=steps;j++) {
      const y=groundAt(left+(right-left)*j/steps)
      foot=Math.min(foot,y)
      shoulder=Math.max(shoulder,y)
    }
    const last=bands.at(-1)
    if (last && Math.max(last.high,shoulder)-Math.min(last.low,foot)<=.34) {
      last.right=right
      last.low=Math.min(last.low,foot)
      last.high=Math.max(last.high,shoulder)
    } else bands.push({left,right,low:foot,high:shoulder})
    bayBand.push(bands.length-1)
    high=Math.max(high,shoulder)
  }
  return {bands,high,bayBand}
}


export function apartmentBlock(sector:Sector,b:BuildingPart,look:Look,shape:Shape,mobile:boolean,ground:Ground,district:boolean,fronts?:Facades,shopEdges?:Set<Point>) {
  const {walls,roofs,eaves,details,fixtures}=sector
  const {bottom,eave,kind,planes,faces}=shape, holes=b.holes??[]
  const campus=b.profile?.campus, {paint,wall}=look, parapet=kind==='flat'?(campus?.16:.85):0
  const tile=kind!=='flat' && !(b.profile?.sheet??b.sheet)
  const colour=new THREE.Color(b.profile?.cover??b.cover??look.deck)
  const cover=tile?tileTint(colour):colour
  const ridge=colour.clone().multiplyScalar(tile?.82:1.12)
  const rand=random(Math.round(b.ring[0][0]*97+b.ring[0][1]*13))
  const cloths=b.profile?.hold?rand:random(Math.round(b.ring[0][0]*89+b.ring[0][1]*17))
  const continuous=look.ledge && (look.ledge.every===1 || mobile && look.ledge.wide>1)
  const era=b.profile?.era??11, hold=b.profile?.hold, seme=hash(sagoma(b.id))
  const zona=b.profile?.zone??zonaDi(b.ring.reduce(([u,v],[x,z]):Point=>[u+x/b.ring.length,v+z/b.ring.length],[0,0]),b.modern)
  // Houses and shops on the street have a taller ground floor, as on the photographs.
  const tall=hold || look.family==='capannone' || (b.profile?.use??'residential')!=='residential'?1:altezzaTerra({zona,epoca:epoca(era),piani:look.floors-1},seme)

  for (const {plane,triangle} of faces) {
    const points=triangle.map((p):Vec=>[p[0],eave+planeHeight(plane,p),p[1]])
    if (tile) tri(roofs,points,cover,up,triangle.map(p=>tileUV(p,plane)))
    else if (!mobile && !district) tri(sector.terraces,points,cover,up)
    else sheet(walls,points,cover,up)
    if (!mobile) ridges(fixtures,triangle,plane,planes,eave,ridge)
  }

  for (const [ring,hole] of [[b.ring,false],...holes.map(h=>[h,true])] as [Point[],boolean][]) {
    const sides=outline(ring,hole,b.party??[])
    const info=sides.map(({a,b:c,shared},i)=>{
      const length=Math.hypot(c[0]-a[0],c[1]-a[1])
      const spot=(t:number):Point=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t]
      const cuts=roofBreaks(a,c,planes), tops=cuts.map(t=>eave+lift(planes,spot(t))+parapet)
      const low=Math.min(...tops), next=shared && !hole?b.over?.[b.party!.indexOf(i)]:undefined
      const hidden=next==null?bottom:Math.max(bottom,Math.min(low,next-.4))
      // A wall that rises a storey or more above the neighbours has windows of its own.
      const upper=shared && next!=null && length>4 && low-hidden>4.2
      const joined=shared && !!b.flat && b.y!==undefined // parts of one large roof
      const open=!shared && !joined && length>=2 && !hole
      return {length,spot,cuts,tops,low,next,hidden,upper,joined,open}
    })
    const kinds=classificaMuri(sides.map(({a,b:c,normal},i)=>({a,b:c,normal,length:info[i].length,exposed:info[i].open})),hole,b.id)
    // The main front, with the entrance: on the street, the longer and the wider the street the better.
    const weight=(i:number)=>info[i].length+(streets[i]?100+3*streets[i].larghezza:0)
    const streets=sides.map((side,i)=>kinds[i].tipo==='fronte'?stradaDavanti(side):undefined)
    const main=kinds.reduce((best,k,i)=>k.tipo==='fronte' && (best<0 || weight(i)>weight(best))?i:best,-1)
    // On phones houses have balconies only on the street.
    const shortest=hold?look.family==='casa'?5:look.family==='mattoni'?5.5:7.5:4
    const ledged=info.map((s,i)=>{
      if (!s.open || fronts?.[i]) return false
      const rows=osservato(b.id,i)?.rows
      if (rows) return rows.some(row=>/[BC]/.test(row))
      return !!look.ledge && !(mobile && look.family==='casa' && (hold || !streets[i])) && s.length>=shortest && b.h>=(!hold || look.family==='casa'?5.5:8)
    })
    const plans:Piano[]=[]
    const turn=(Math.sign(signedArea(ring)) || 1)*(hole?-1:1)
    sides.forEach((side:Wall,i)=>{
      const {normal,shared}=side, {length,spot,cuts,tops,low,next,hidden,upper,joined}=info[i]
      if (length<.02 || joined) return
      const facing:Vec=[normal[0],0,normal[1]]
      const at=([x,z]:Point,y:number):Vec=>[x,y,z]
      const point=(t:number,y:number)=>at(spot(t),y)
      const gable=hole?undefined:osservato(b.id,i)?.gable
      const color=gable?new THREE.Color(gable):shared && !upper?wall.clone().multiplyScalar(.82):wall
      const bare=(p:Vec,q:Vec,r:Vec,s:Vec,shade:THREE.Color)=>{
        if (!district) quad(details,p,q,r,s,shade,facing)
        else sheet(walls,[p,q,r,s],shade,facing)
      }
      const model=hole?undefined:fronts?.[i]
      if (!model) for (let k=1;k<cuts.length;k++) {
        if (Math.max(tops[k-1],tops[k])<low+.02) continue
        bare(point(cuts[k-1],low),point(cuts[k],low),point(cuts[k],tops[k]),point(cuts[k-1],tops[k-1]),color)
      }
      const top=low-parapet
      const plain=(y0:number,y1:number,shade=color)=>{
        if (y1>y0+.02) bare(point(0,y0),point(1,y0),point(1,y1),point(0,y1),shade)
      }
      if (model) (sector.fronts??=[]).push(model(side,hidden,cuts,tops))
      else if (shared && !upper || length<2 || campus && Math.abs(normal[1])>.8) plain(hidden,low)
      else {
        const streetAt=(t:number)=>{
          const [x,z]=spot(t)
          return Math.max(ground(x,z),ground(x+.15*normal[0],z+.15*normal[1]))
        }
        const street=Math.min(...[0,.5,1].map(t=>ground(...spot(t))))
        const height=top-street
        const capannone=look.family==='capannone' && !upper
        const observed=hole?undefined:osservato(b.id,i)
        const count=observed?.floors??observed?.rows?.length
        const inferred=upper?Math.max(1,Math.round((top-hidden)/3.1)):capannone?0:Math.max(0,Math.min(count??look.floors-1,Math.floor((height-2.6)/2.65)))
        const storey=upper?THREE.MathUtils.clamp((top-hidden)/inferred,2.65,3.8):THREE.MathUtils.clamp(height/(inferred+(count===undefined?tall:1)),2.65,3.8)
        const profile=b.profile
        const context:Contesto={id:b.id,lato:hole?1000+i:i,tipo:upper?'fianco':kinds[i].tipo,cieco:kinds[i].vicolo,era,uso:profile?.use??'residential',famiglia:look.family,
          zona,interpiano:storey,strada:streets[i],principale:i===main,piani:inferred,lunghezza:length,seme,muro:look.declared,area:Math.abs(signedArea(b.ring)),
          pianoTerra:look.ground,continuo:!!look.ledge && look.ledge.every===1,balconi:!!look.ledge,tinta:profile?.hold?tintaStrada(b.ring):look.tint,attesa:profile?.hold}
        const prospetto=completa(observed,context)
        // Measurements run left to right from the street. The ring may run the other way.
        const reverse=observed && turn>0
        const widths=reverse?[...prospetto.bayWidths].reverse():prospetto.bayWidths, bays=widths.length
        const edges=[0]
        for (const w of widths) edges.push(edges.at(-1)!+w/length)
        edges[bays]=1
        if (parapet) plain(top,low,wall)
        const {bands,high,bayBand}=streetBands(edges,length,streetAt)
        const entries=colonne(prospetto,!!observed?.rows), built=(l:string)=>l==='L' && !hold?'l':l
        for (const entry of entries) Object.assign(entry,{column:built(entry.column),top:built(entry.top)})
        if (reverse) entries.reverse()
        const paint=new THREE.Color(prospetto.wall)
        if (prospetto.brick) paint.multiplyScalar(1.15)
        const stepped=bands.map(band=>{
          if (upper) {
            const foot=high<=hidden?hidden:Math.max(hidden,top-3.2*Math.max(0,Math.floor((top-high-.06)/3.2)))
            return {...band,foot,floors:inferred,split:foot,possible:false,enough:false,base:hidden}
          }
          const foot=band.high+.04
          const possible=band.high-band.low<=.46
          const clear=possible?foot+entranceHeight:band.high+.06
          // Uphill the ground hides storeys that downhill show, and a wall never has a ground floor taller than one storey and a half.
          const floors=capannone?0:Math.max(0,Math.min(15,count??15,Math.floor((top-clear)/storey)))
          const split=capannone?Math.min(top,foot+4.6):top-floors*storey
          return {...band,foot,floors,split,possible,enough:possible && split-foot>=entranceHeight,base:band.low-1.2}
        })
        const estimated=!observed?.ground && !hole && !capannone && prospetto.side==='fronte'
        const vani=surveys.get(ground), doors=estimated?vani:undefined
        if (estimated) entries.forEach((entry,k)=>{
          if ('PQFOE'.includes(entry.ground) && stepped[bayBand[k]].enough && cliff(spot((edges[k]+edges[k+1])/2),normal,ground)) {
            entry.ground='W'
            if (doors) doors.cliffs++
          }
        })
        // Where a door has no threshold there is a window: decided before looking for repetitions.
        if (!hold && !upper && !capannone) entries.forEach((entry,k)=>{ if (!stepped[bayBand[k]].enough && entry.ground!=='.') entry.ground='W' })
        const bottega=shopEdges?.has(side.a)
        if (bottega) entries.forEach((entry,k)=>{ if (edges[k]<.5+MEZZA_BOTTEGA/length && edges[k+1]>.5-MEZZA_BOTTEGA/length) entry.ground='.' })
        const level=stepped.every(s=>s.enough)
        if (!hole && !capannone && !bottega && bays<=2 && prospetto.side==='fronte' && (level || !hold)) {
          const visible=entries.map((e,k)=>({...e,width:widths[k],floors:stepped[bayBand[k]].floors}))
          const change=ingresso(context,side,visible,turn>0,level)
          if (change) entries[change.door].ground=change.choice
        }
        const misure=prospetto.aperture?.length?new Map<number,MisureCampata>():undefined
        const letterOf=(bay:number,j:number)=>{
          const picked=misure?.get(bay), a=picked?.aperture.get(j)
          const floor=stepped[bayBand[bay]].floors-1-j
          if (!a && picked && floor>=0 && picked.skip&(1<<floor)) return '.'
          return a?UPPER[a.kind]:entries[bay]?letteraAl(entries[bay].column,entries[bay].top,entries[bay].exceptions,j):'.'
        }
        const signs=random(hash(b.id+'|'+i+'|insegne'))
        const survey=observe && !hole && !upper && prospetto.side==='fronte'?[] as Campata[]:undefined
        let word=-1
        entries.forEach((entry,k)=>{
          const band=stepped[bayBand[k]], {foot,floors,split,possible,enough,base}=band
          if (top<=base+.001) return
          let ground=entry.ground
          if (upper) ground='.'
          else if (capannone) ground=top-foot<2.6 || !possible?'.':ground==='R' || ground==='W' || ground==='.'?ground:'W'
          else if (!possible || !enough) ground='WW.'.includes(ground)?ground:'W'
          if (!upper && ground==='S' || ground==='G' || ground==='H' || ground==='X' || ground==='A' && !hold) {
            word=(word+1+Math.floor(signs()*7))%16
          }
          const record:Campata={
            width:widths[k],storey,floors:Math.min(15,floors),groundHeight:upper?0:Math.min(7.9,split-foot),
            ground,column:entry.column,top:entry.top,seed:hash(b.id+'|'+i+'|'+k)&255,sign:Math.max(0,word),plinthHeight:prospetto.plinthHeight,
            material:(prospetto.brick?1:0)+(prospetto.pale?2:0),shutter:shutterCode(prospetto.shutter,!!profile?.hold),shutterColor:prospetto.shutterColor,frame:prospetto.frame,
            balcony:balconyCode(prospetto.balcony),size:hash(b.id+i+'s'+k)%4,sill:prospetto.sill,hood:prospetto.hood,plinth:plinthCode(prospetto.plinth),
            cornice:corniceCode(prospetto.cornice),exceptions:entry.exceptions,pilasters:prospetto.pilasters,
            family:capannone?1:look.family==='casa' || (b.profile?.era??11)<=9?2:0,dirt:prospetto.dirt,flip:turn>0,
            first:k===0,last:k===bays-1,bands:prospetto.bands
          }
          const code=pack(record)
          survey?.push(record)
          const [t0,t1]=[edges[k],edges[k+1]], w=widths[k], v0=base-split, v1=top-split
          // Use the same height as the shader, rounded to sixteenths of a metre.
          const mid=(t0+t1)/2
          if (misure && !upper) {
            const campata=reverse?bays-1-k:k
            const selected=prospetto.aperture!.filter(a=>a.campata===campata)
            if (selected.length) {
              const a=apertureMisurate(unpack(code),piano=>built(prospetto.rows[piano-1]?.[campata]??'.'),
                selected,t0*length,w,length,split,v1,foot,prospetto.floors,!!reverse)
              if (a.aperture.size) {
                misure.set(k,a)
                const saved=sector.prospetti.misure??=new Map()
                saved.set(sector.prospetti.positions.length/3,a)
              }
            }
          }
          if (vani && 'SPQAGHXFOER'.includes(ground)) vani.openings.push({at:spot(mid),normal,width:w})
          if (doors && 'SPQAGHXFOE'.includes(ground))
            doors.entries.push({id:b.id,edificio:b.edificio,lato:i,campata:k,type:ground,at:spot(mid),normal,width:w,level:split-((code[0]>>17)&127)/16,tone:paint})
          const corners=[point(t0,base),point(t1,base),point(t1,top),point(t0,top)]
          const uv:Point[]=[[0,v0],[w,v0],[w,v1],[0,v1]]
          for (const t of [[0,1,2],[0,2,3]]) tri(sector.prospetti,t.map(n=>corners[n]),paint,facing,t.map(n=>uv[n]),code)
        })
        if (survey?.length===bays) observe?.(b.id,i,side,survey,b.edificio)
        const front:Front={id:b.id,a:side.a,b:side.b,normal,length,side:upper?'fianco':kinds[i].tipo,era:profile?.era??11,use:profile?.use??'residential',
          bays,floors:inferred,storey,top,foot:high,ground:look.ground,balconies:[],openings:[]}
        if (!mobile && parapet && prospetto.cornice!=='nessuna') {
          const stone=prospetto.pale?new THREE.Color(PIETRA):prospetto.brick?paint.clone().lerp(look.slab,.6):wall.clone().lerp(white,.3)
          const dark=stone.clone().multiplyScalar(.6)
          const at=(t:number,y:number,d:number):Vec=>{
            const [x,z]=spot(t)
            return [x+normal[0]*d,y,z+normal[1]*d]
          }
          // A box of stone from t0 to t1 and from y0 to y1, standing out by d.
          const slab=(t0:number,t1:number,y0:number,y1:number,d:number,color=stone)=>{
            quad(sector.reliefs,at(t0,y0,d),at(t1,y0,d),at(t1,y1,d),at(t0,y1,d),color,facing)
            quad(sector.reliefs,at(t0,y1,0),at(t1,y1,0),at(t1,y1,d),at(t0,y1,d),color,up)
            quad(sector.reliefs,at(t0,y0,0),at(t0,y0,d),at(t1,y0,d),at(t1,y0,0),dark,down)
            for (const [t,s] of [[t0,-1],[t1,1]] as [number,number][])
              quad(sector.reliefs,at(t,y0,0),at(t,y0,d),at(t,y1,d),at(t,y1,0),color,[s*normal[1]*turn*-1,0,s*normal[0]*turn])
          }
          const big=prospetto.cornice==='cornicione'
          slab(0,1,low-(big?.4:.09),low+.04,big?.2:.07,big || prospetto.pale?stone:wall.clone().lerp(white,.2))
        }
        entries.forEach((entry,k)=>{
          const {foot,floors,split,base}=stepped[bayBand[k]], w=widths[k], mid=(edges[k]+edges[k+1])/2
          const at=edges[k]
          if (top<=base+.001) return
          const add=(width:number,low:number,high:number)=>front.openings.push({from:mid-width/2/length,to:mid+width/2/length,low,high})
          const reading=misure?.get(k)
          for (let j=0;j<(reading?prospetto.floors:floors);j++) {
            const a=reading?.aperture.get(j)
            if (a) front.openings.push({from:at+a.left/length,to:at+a.right/length,low:split+a.bottom,high:split+a.head})
            else if (j<floors) {
              const hole=apertura(letterOf(k,j),w,storey,j===0), y=top-(j+1)*storey
              if (hole) add(hole.width,y+hole.low,y+hole.high)
            }
          }
          if ('SPQAGHXFE'.includes(entry.ground) && split-foot>=2.2) {
            if ('PQ'.includes(entry.ground)) add(Math.min(1.7,Math.max(1.25,w*.5)),foot,foot+Math.min(2.55,split-foot-.35))
            else if (entry.ground==='F') add(w-.7,foot,foot+Math.min(2.7,split-foot-.4))
            else if (entry.ground==='E' && prospetto.side==='fronte') add(1.7,foot,foot+Math.min(2.7,split-foot-.35))
            else {
              const height=Math.min(split-foot,Math.max(1.15*storey,3.4))
              add(Math.max(.8,w-.4),foot+.07,foot+Math.max(height-.78,Math.min(2.22,height-.24)))
            }
          }
        })
        if (!upper && !capannone && (ledged[i] || !hold || misure?.size)) plans[i]={top,storey,edges,prospetto,letterOf,facing,bands:stepped,bayBand,front,misure}
        if (!campus) sector.notes?.push(front)
      }
      const exposed=!shared || next!=null && low>next+.6
      if (model?.parapet || !exposed || kind==='flat' || mobile && !tile) return
      const trim=tile?look.slab:cover
      overhang(sides,i,cuts,planes,eave,hole,(corners,drop,plane)=>{
        const points=corners.map(([x,z],j):Vec=>[x,eave+planeHeight(plane,[x,z])+.03-drop[j],z])
        if (tile) for (const t of [[0,1,2],[0,2,3]]) tri(eaves,t.map(j=>points[j]),cover,up,t.map(j=>tileUV(corners[j],plane)))
        else if (district) sheet(walls,points,cover,up)
        else quad(fixtures,points[0],points[1],points[2],points[3],cover,up)
      },(p,q,r,s,soffit)=>{ if (!mobile && !soffit) quad(fixtures,p,q,r,s,trim,facing) })
    })
    plans.forEach((plan,i)=>balconies(i,plan))

    // One balcony of side `i` from l to r, fractions of its length; at the ends of the side it turns the corner.
    function ledge(i:number,l:number,r:number,j:number,y:number,depth:number,facing:Vec,kind:Balcone) {
      const side=sides[i], {a,b:c,normal}=side, {spot,length}=info[i]
      const n=sides.length, before=(i+n-1)%n, after=(i+1)%n
      // Around a corner a shared balcony goes on only where the next wall has one at the same height.
      const goesOn=(k:number,last:boolean)=>{
        if (hold) return continuous && ledged[k]
        const next=ledged[k]?plans[k]:undefined
        return !!next && next.letterOf(last?next.edges.length-2:0,j)==='C' && Math.abs(next.top-(j+1)*next.storey-y)<.2
      }
      const left=l===0 && goesOn(before,true), right=r===1 && goesOn(after,false)
      if (!hold) {
        if (l===0 && !left) l=.3/length
        if (r===1 && !right) r=1-.3/length
      }
      const out=([x,z]:Point,d:number):Point=>[x+normal[0]*d,z+normal[1]*d]
      const inner=[left?a:spot(l),right?c:spot(r)]
      const edge=[left?mitre(a,side,sides[before],true,depth):out(inner[0],depth),
        right?mitre(c,side,sides[after],true,depth):out(inner[1],depth)]
      const at=([x,z]:Point,h:number):Vec=>[x,y+h,z]
      const along:Vec=[(c[0]-a[0])/length,0,(c[1]-a[1])/length], back:Vec=[-along[0],0,-along[2]]
      quad(fixtures,at(inner[0],0),at(inner[1],0),at(edge[1],0),at(edge[0],0),look.slab,up)
      if (!mobile) quad(fixtures,at(inner[0],-.19),at(edge[0],-.19),at(edge[1],-.19),at(inner[1],-.19),look.slab.clone().multiplyScalar(.62),down)
      const panel=(a:Point,b:Point,outward:Vec)=>railPanel(sector,
        [at(a,-.19),at(b,-.19),at(b,1.02),at(a,1.02)],look.slab,outward,kind,.19,hold)
      panel(edge[0],edge[1],facing)
      if (!left) panel(inner[0],edge[0],back)
      if (!right) panel(inner[1],edge[1],along)
    }

    // The balconies that the rows of letters ask for, wherever the ground leaves room for them.
    function balconies(i:number,{top,storey,edges,prospetto:p,letterOf,facing,bands,bayBand,front,misure}:Piano) {
      const {depth,balcony}=p, {spot,length}=info[i]
      const bays=edges.length-1
      const groundAt=([left,right]:Point,reach=depth)=>{
        const steps=Math.max(1,Math.ceil((right-left)*length)), levels:number[]=[]
        for (let j=0;j<=steps;j++) {
          const [x,z]=spot(left+(right-left)*j/steps)
          levels.push(ground(x+facing[0]*reach,z+facing[2]*reach))
        }
        return Math.max(...levels)
      }
      // On a slope people would walk into a balcony lower than this: its french window keeps a rail on the wall.
      const clear=ledged[i] && !hold?edges.slice(1).map((t,k)=>groundAt([edges[k],t])+2.1):[]
      const measured=(k:number,j:number)=>{
        const {split}=bands[bayBand[k]], a=misure?.get(k)?.aperture.get(j)
        if (a) return {...a, y:split+a.bottom, l:edges[k]+a.left/length, r:edges[k]+a.right/length}
      }
      for (let j=0;j<p.floors;j++) {
        const y=top-(j+1)*storey
        const spans:{l:number,r:number,y:number,depth:number,measured?:boolean}[]=[], low=new Set<number>()
        for (let k=0;k<bays;k++) {
          const letter=letterOf(k,j), [t0,t1]=[edges[k],edges[k+1]]
          if (!ledged[i]) break
          const a=letter==='B'?measured(k,j):undefined
          const limit=a?.sporgenza && !hold?groundAt([t0,t1],a.sporgenza)+2.1:clear[k]
          if ('BC'.includes(letter) && (a?.y??y)<limit) {
            low.add(k)
            continue
          }
          if (letter==='B') {
            const half=Math.min(2.6,.86*(t1-t0)*length)/2/length, mid=a?(a.l+a.r)/2:(t0+t1)/2
            spans.push({l:Math.max(t0,Math.min(a?.l??t1,mid-half)),r:Math.min(t1,Math.max(a?.r??t0,mid+half)),
              y:a?.y??y,depth:a?.sporgenza??depth,measured:!!a})
          } else if (letter==='C') {
            let end=k
            for (let m=k+1;m<bays;m++) {
              const next=letterOf(m,j)
              if (next==='C' && y<clear[m]) break
              if (next==='C') end=m
              else if (next!=='-' && next!=='N') break
            }
            spans.push({l:t0,r:edges[end+1],y,depth})
            k=end
          }
        }
        // French windows and loggias with a rail flush to the wall. On the computer also those too narrow for a balcony.
        for (let k=0;k<bays;k++) {
          const letter=letterOf(k,j), loggia=letter==='l'
          const a=measured(k,j)
          if (a?.parapetto) {
            const {left,right,bottom,head}=a.parapetto, {split}=bands[bayBand[k]]
            const at=(s:number,h:number):Vec=>{
              const [x,z]=spot(edges[k]+s/length)
              return [x+facing[0]*.006,split+h,z+facing[2]*.006]
            }
            railPanel(sector,[at(left,bottom),at(right,bottom),at(right,head),at(left,head)],look.slab,facing,balcony,0,true)
            continue
          }
          if (hold?letter!=='D' || mobile:!loggia && (mobile || letter!=='D' && (ledged[i] && !low.has(k) || !'BC'.includes(letter)))) continue
          const hole=apertura(letter,(edges[k+1]-edges[k])*length,storey,j===0)!
          const mid=a?(a.l+a.r)/2:(edges[k]+edges[k+1])/2, half=a?(a.r-a.l)/2:hole.width/2/length
          const floor=a?.y??y
          const grade=groundAt([mid,mid])+.2
          if (floor<(a?grade:bands.reduce((high,{left,right,split})=>mid<right && mid>left?Math.max(high,split):high,grade))-.001) continue
          const flush=(t:number,h:number):Vec=>{
            const [x,z]=spot(t)
            return [x+facing[0]*.07,floor+(a?0:.02)+h,z+facing[2]*.07]
          }
          railPanel(sector,[flush(mid-half,0),flush(mid+half,0),flush(mid+half,.98),flush(mid-half,.98)],look.slab,facing,loggia?balcony:'ferro')
        }
        // Houses have only a few.
        if (hold && look.family==='casa' && j>0 && j<p.floors-1) continue
        for (const {l,r,y,depth,measured} of spans) {
          // A balcony omitted on a slope must not move the tanks and stair heads on the roof.
          const fabric=!mobile && cloths()<=.085?canvas[Math.floor(cloths()*canvas.length)]:undefined
          const ground=groundAt([l,r],depth)
          const grade=measured?ground+2.1:bands.reduce((high,{left,right,split})=>l<right && r>left?Math.max(high,split):high,ground+.2)
          if (y<grade-.001) continue
          ledge(i,l,r,j,y,depth,facing,balcony)
          front.balconies.push({from:l,to:r,y,depth})
          if (!fabric) continue
          const bay=r-l, start=l+.05/length, end=Math.min(r-.05/length,start+1.6/length)
          const cloth=(t:number,d:number,h:number):Vec=>{
            const [x,z]=info[i].spot(t)
            return [x+facing[0]*d,y+h,z+facing[2]*d]
          }
          if (bay<=0) continue
          const p=cloth(start,depth,1.9), q=cloth(end,depth,1.9)
          quad(fixtures,cloth(start,0,2.4),cloth(end,0,2.4),q,p,fabric,up)
          quad(fixtures,p,q,cloth(end,depth,1.75),cloth(start,depth,1.75),fabric,facing)
        }
      }
    }
  }


  if (campus) return
  const area=Math.abs(signedArea(b.ring))
  if (kind==='flat') {
    // Even-odd over the outline and the courtyards together.
    const inside=([x,z]:Point)=>[b.ring,...holes].reduce((odd,ring)=>ring.reduce((odd,[u,v],i)=>{
      const [p,q]=ring[(i+1)%ring.length]
      return (v>z)!==(q>z) && x<u+(z-v)/(q-v)*(p-u)?!odd:odd
    },odd),false)
    const [a,c]=b.ring, angle=Math.atan2(c[1]-a[1],c[0]-a[0]), u=Math.cos(angle), v=Math.sin(angle)
    const fits=([x,z]:Point,w:number,d:number)=>[[-1,-1],[1,-1],[1,1],[-1,1]].every(([s,t])=>
      inside([x+s*w/2*u-t*d/2*v,z+s*w/2*v+t*d/2*u]))
    const spot=():Point=>{
      const {triangle:[p,q,r]}=faces[Math.floor(rand()*faces.length)]
      const s=rand(), t=rand(), m=Math.sqrt(s)
      return [p[0]*(1-m)+q[0]*m*(1-t)+r[0]*m*t,p[1]*(1-m)+q[1]*m*(1-t)+r[1]*m*t]
    }
    // The LiDAR measured the other roofs: a stair tower there would be in the wrong place.
    const tall=b.source!=='LiDAR'
    const put=(w:number,d:number,h:number,color:THREE.Color,cap?:THREE.Color,into=fixtures)=>{
      for (let k=0;k<6;k++) {
        const p=spot()
        if (!fits(p,w+.6,d+.6)) continue
        box(into,[p[0],eave,p[1]],[w,h,d],angle,color)
        if (cap) box(into,[p[0],eave+h,p[1]],[w+.3,.14,d+.3],angle,cap)
        return p
      }
    }
    if (tall && area>110 && b.h>8) put(3.6,3,2.45,wall,look.deck,details)
    if (mobile || area<60 || look.family==='capannone' && area<300) return
    for (let k=Math.floor(rand()*3);k>0;k--) put(1.1,.8,.8,tank[Math.floor(rand()*tank.length)])
    if (tall && area>220 && b.h>8 && look.family!=='capannone' && rand()<.3) {
      // An open attic frame.
      const p=spot(), w=5+rand()*3, d=3.5+rand()
      if (!fits(p,w,d)) return
      const at=(s:number,t:number):Point=>[p[0]+s*w/2*u-t*d/2*v,p[1]+s*w/2*v+t*d/2*u]
      for (const s of [-1,0,1]) for (const t of [-1,1]) box(fixtures,[at(s,t)[0],eave,at(s,t)[1]],[.22,2.4,.22],angle,look.slab)
      for (let s=-1;s<=1;s+=.5) box(fixtures,[at(s,0)[0],eave+2.4,at(s,0)[1]],[.16,.14,d+.4],angle,look.slab)
    }
  } else if (!mobile && tile && area>55 && rand()<.45) {
    const face=faces.find(({triangle:t})=>Math.abs(signedArea(t))>6)
    if (!face) return
    const x=face.triangle.reduce((s,p)=>s+p[0],0)/3, z=face.triangle.reduce((s,p)=>s+p[1],0)/3
    const height=lift(planes,[x,z])
    if (height<=.5) return
    const angle=Math.atan2(planes[0][1],planes[0][0])
    box(fixtures,[x,eave+height-.3,z],[.55,1.05,.42],angle,wall)
    box(fixtures,[x,eave+height+.75,z],[.7,.12,.56],angle,cover)
  }
}
