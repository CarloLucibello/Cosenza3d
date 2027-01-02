import { alzato, epoca, terreno, type Alzato, type Strada, type Zona } from './alzati.ts'
import { dist, random, type Point } from './geo.ts'

/**
 * The description of one wall, as data: what the generator draws and what a photograph can correct. Letters are those of
 * `Row` in src/corso/types.ts where they mean the same; the ones added here are listed below.
 * Upper floors: W window, D french window with a flush railing, B french window with its own balcony, C the same on a balcony
 * shared with the neighbouring Cs, L recessed loggia, S strip of glass, A arched window, . blank wall, - blank wall behind a
 * shared balcony; added: N small window of the stairwell, V glazed veranda, l the loggia as built, with a parapet and a wall at the back (L is all glass).
 * Ground floor: S shop window, P main door, Q arched main door, A arched shop window, G lowered shutter, H lowered shutter
 * under a lunette, O open portico, W window, F portal, . blank wall; added: R garage door, E open entrance hall, X closed shop.
 */
export const UPPER='.WDBCLSANV-l', GROUND='.SPQAGHOWFREX'
export type Lato='fronte'|'fianco'|'retro'
export type Famiglia='mattoni'|'intonaco'|'fasce'|'nastro'|'tapparelle'|'casa'|'capannone'
export type Uso='residential'|'commercial'|'industrial'|'agricultural'|'public'|'other'
export type Balcone='pietra'|'ferro'|'barre'|'pieno'|'mattoni'|'vetro'
export type Zoccolo='nessuno'|'pietra'|'fascia'|'bugnato'
export type Cornice='nessuna'|'fascia'|'cornicione'|'parapetto'
export type Cima='normale'|'attico'|'loggia'|'terrazza'

export type RettangoloFacciata={sinistra:number,destra:number,basso:number,alto:number}
export type MisuraApertura=RettangoloFacciata&{piano:number,campata:number,out?:number,sporgenza?:number,parapetto?:RettangoloFacciata}

export type Prospetto={
  side:Lato
  wall:string                  // plaster, or brick
  brick:boolean
  bayWidths:number[]           // metres, left to right looking at the wall from outside
  ground:string                // one letter per bay
  rows:string[]                // one per upper floor, from the first floor up, one letter per bay
  aperture?:MisuraApertura[]   // upper floors from 1, bays from 0; metres from the street-facing left edge and absolute Y
  floors:number                // upper floors drawn
  stair:number                 // bay of the stairwell, -1 none
  shutter:'nessuna'|'persiane'|'tapparelle'
  shutterColor:number          // index in the palette of the shader
  frame:number                 // 0 white, 1 cream, 2 wood, 3 dark metal
  balcony:Balcone
  depth:number                 // projection of the balconies, metres
  plinth:Zoccolo
  plinthHeight:number
  cornice:Cornice
  top:Cima
  bands:boolean                // string course at every floor
  pilasters:boolean
  pale:boolean                 // trims and plinth of pale stone instead of the colour of the wall
  sill:0|1|2                   // none, flat stone, projecting stone
  hood:0|1|2                   // none, flat lintel, moulded hood
  dirt:number                  // 0 clean … 7 neglected
  gable?:string                // colour of the triangle of wall above the eaves, where it is not the plaster of the building
}

/** What the generator knows about the wall before it invents it. */
export type Contesto={
  id:string
  lato:number                  // index of the side in its ring
  tipo:Lato
  era:number
  uso:Uso
  famiglia:Famiglia
  piani:number                 // upper floors above the ground floor
  lunghezza:number
  seme:number                  // of the building: all its walls share it
  muro:string
  area:number
  pianoTerra:'shops'|'garage'|'homes'
  continuo:boolean             // balconies that run along the whole wall
  balconi:boolean              // residential: the others have none
  cieco?:boolean               // the wall looks at another wall within 8 m: a blind side may be most of it
  largaStrada?:number          // width of the street in front, metres
  tinta?:number                // shift of the tone shared by the street, -1…1
  attesa?:boolean              // the street waits for its photographs: nothing about it changes
  zona?:Zona                   // of the census of the photographs; without it the front follows the rules written by hand
  interpiano?:number           // height of the upper floors, metres
  strada?:Strada               // the road in front, if the wall is on the street
  principale?:boolean          // the front with the entrance
}

const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v))
const pick=<T,>(rand:()=>number,list:readonly T[]):T=>list[Math.floor(rand()*list.length)]
function weighted<T>(rand:()=>number,list:readonly (readonly [T,number])[]):T {
  const total=list.reduce((n,[,w])=>n+w,0)
  let at=rand()*total
  for (const [value,weight] of list) if ((at-=weight)<0) return value
  return list.at(-1)![0]
}

/** A number from a text, to seed the dice of a building. */
export function hash(text:string) {
  let state=2166136261
  for (let i=0;i<text.length;i++) state=Math.imul(state^text.charCodeAt(i),16777619)
  return state>>>0
}

/** Observed walls: footprint id (or id without the part suffix) → side index → the fields a photograph read. */
let observed:Record<string,Record<string,Partial<Prospetto>>>={}
export function leggiProspetti(data:typeof observed|undefined) { observed=data??{} }
export const osservato=(id:string,lato:number):Partial<Prospetto>|undefined=>
  (observed[id]??observed[id.split(':')[0]])?.[lato]

// ------------------------------------------------------------------------------------------------------------------------------
// Rhythm of the bays

type Ritmo={ widths:number[], stair:number }

function bayWidth(c:Contesto) {
  const base=c.famiglia==='capannone'?6:c.famiglia==='nastro'?3.9:c.famiglia==='casa'?3.1:c.era<=9?3.1:c.era<=10?3.25:c.era<=11?3.45:3.65
  // Bays are written in 8 bits of 1/32 m: none may pass 7.9 m, even with the jitter of the rhythm.
  return Math.min(5.8,base*(c.tipo==='fianco'?1.28:c.tipo==='retro'?1.05:1))
}

type Stile='libero'|'alternato'|'regolare'|'simmetrico'
const stile=(c:Contesto,rand:()=>number):Stile=>c.era<=9?weighted(rand,[['libero',5],['alternato',2],['regolare',1],['simmetrico',2]] as const):weighted(rand,[['regolare',3],['alternato',3],['simmetrico',2],['libero',2]] as const)
const scarto=(c:Contesto,rand:()=>number,style:Stile,i:number,n:number)=>style==='regolare'?.97+rand()*.06:style==='alternato'?(i%2?.9:1.1)*(.97+rand()*.06):
  style==='simmetrico'?(1+.16*Math.cos(Math.PI*(i+.5)/n*2))*(.98+rand()*.04):c.era<=9?.74+rand()*.52:.82+rand()*.36

function ritmo(c:Contesto,rand:()=>number,bays?:number):Ritmo {
  const L=c.lunghezza
  if (bays) {
    const widths=Array.from({length:bays},()=>.85+rand()*.3), sum=widths.reduce((a,b)=>a+b,0)
    return {widths:widths.map(w=>w*L/sum),stair:-1}
  }
  const avg=bayWidth(c)
  if (L<avg*1.45) return {widths:Array.from({length:Math.ceil(L/7.5)},()=>L/Math.ceil(L/7.5)),stair:-1}
  // A stairwell column of its own, narrow, with a small window between landings.
  const stairW=c.era<=10?1.75:2.1+rand()*.3
  const stairs=c.tipo!=='fianco' && c.piani>=2 && c.famiglia!=='casa' && c.famiglia!=='capannone' && c.uso==='residential' && L>=avg*2+stairW
  const count=stairs?Math.max(1,Math.round(L/(avg*5.2))):0
  const flats=Math.max(stairs?count+1:1,Math.round((L-count*stairW)/avg))
  const style=stile(c,rand)
  const flatWidths=Array.from({length:flats},(_,i)=>scarto(c,rand,style,i,flats))
  const share=flatWidths.reduce((a,b)=>a+b,0), scale=(L-count*stairW)/share
  const widths=flatWidths.map(w=>w*scale)
  // Stairs between groups of flats, nearest to even spacing.
  const stairAt:number[]=[]
  for (let k=1;k<=count;k++) stairAt.push(clamp(Math.round(flats*k/(count+1)+(rand()-.5)*.8),1,flats-1))
  let stair=-1
  const out:number[]=[]
  widths.forEach((w,i)=>{
    stairAt.forEach(at=>{ if (at===i) { if (stair<0) stair=out.length; out.push(stairW*(.97+rand()*.06)) } })
    out.push(w)
  })
  // Rounded so that the bays fill the wall exactly.
  const total=out.reduce((a,b)=>a+b,0)
  return {widths:out.map(w=>w*L/total),stair}
}

// ------------------------------------------------------------------------------------------------------------------------------
// What the openings are

// Counted on the photographs of scripts/colori_censimento.json, in percent. White louvres are held below their 8%: beside a dark window they read as holes.
const TINTE_OSCURANTI:Record<Prospetto['shutter'],[number,number][]>={
  persiane:[[1,76],[0,9],[6,7],[4,5],[5,2],[2,1]],
  tapparelle:[[1,48],[5,10],[3,9],[4,11],[0,6],[2,6],[6,6],[7,4]],
  nessuna:[[0,1]]
}
const PARAPETTI:Record<'B'|'C'|'D',[Balcone,number][]>={
  B:[['pieno',45],['ferro',35],['barre',18],['vetro',2]],
  C:[['pieno',76],['ferro',10],['barre',8],['mattoni',4],['vetro',2]],
  D:[['pieno',70],['vetro',20],['barre',10]]
}

function balconyKind(c:Contesto,rand:()=>number):{kind:Balcone,depth:number} {
  const old=balconyShape(c,rand)
  if (c.attesa || c.era<=10 || c.era===11 && c.continuo) return old
  // One kind for all the walls of a building. Those of brick have the solid pale parapets that break up their fronts.
  return {...old,kind:c.famiglia==='mattoni'?'pieno':weighted(random(c.seme^0x2f6b),PARAPETTI[c.era===11?'B':c.era<=14?'C':'D'])}
}

function balconyShape(c:Contesto,rand:()=>number):{kind:Balcone,depth:number} {
  if (c.era<=9) return {kind:'pietra',depth:.8+rand()*.08}
  if (c.era<=10) return {kind:rand()<.35?'pietra':'ferro',depth:.85+rand()*.15}
  if (c.era<=11) return c.continuo?{kind:'pieno',depth:1.1+rand()*.15}:{kind:weighted(rand,[['barre',3],['ferro',2],['pieno',1]] as const),depth:1+rand()*.15}
  if (c.era<=12) return {kind:weighted(rand,[['pieno',3],['mattoni',3],['barre',1]] as const),depth:1.15+rand()*.2}
  if (c.era<=14) return {kind:weighted(rand,[['pieno',3],['barre',2],['mattoni',1],['vetro',1]] as const),depth:1.15+rand()*.2}
  return {kind:weighted(rand,[['vetro',4],['pieno',2],['barre',1]] as const),depth:1.2+rand()*.2}
}

function upperRows(c:Contesto,rand:()=>number,r:Ritmo,floors:number):string[] {
  const n=r.widths.length, flat=(i:number)=>i!==r.stair
  const fianco=c.tipo==='fianco', retro=c.tipo==='retro'
  const plan=fianco?'nessuno':retro?weighted(rand,[['nessuno',2],['servizio',3],['tutti',1]] as const):
    c.famiglia==='casa'?weighted(rand,[['nessuno',3],['uno',2]] as const):
    c.continuo?'continuo':
    c.era<=10?weighted(rand,[['alternati',4],['assi',3],['tutti',2]] as const):
    c.era<=11?weighted(rand,[['tutti',4],['alternati',2],['assi',2]] as const):
    weighted(rand,[['tutti',4],['alternati',2],['assi',1]] as const)
  if (!c.balconi) return Array.from({length:floors},(_,f)=>Array.from({length:n},(_,i)=>{
    if (c.famiglia==='nastro') return i===0 || i===n-1 || rand()<.08?'.':'S'
    return f===0 && c.pianoTerra==='shops' && rand()<.15?'D':rand()<.04?'.':'W'
  }).join(''))
  const start=Math.floor(rand()*2), one=Math.floor(rand()*n)
  const column:string[]=Array.from({length:n},(_,i):string=>{
    if (!flat(i)) return 'N'
    const near=Math.abs(i-r.stair)<=1
    switch (plan) {
      case 'continuo': return 'C'
      case 'tutti': return 'B'
      case 'alternati': return (i+start)%2?'W':'B'
      case 'assi': return r.stair>=0?(near?'B':'W'):i%3===start?'B':'W'
      case 'uno': return i===one?'B':'W'
      case 'servizio': return rand()<.5?'B':'W'
      default: return rand()<(fianco?.08:.15)?'D':'W'
    }
  })
  // Blind bays and french windows without a balcony break the rhythm.
  const first=0, last=n-1
  if (!fianco) {
    if (n>3 && rand()<.07 && flat(first)) column[first]='.'
    if (n>3 && rand()<.07 && flat(last)) column[last]='.'
    for (let i=0;i<n;i++) if (column[i]==='W' && flat(i) && rand()<(c.era<=10?.12:.2)) column[i]='D'
  } else for (let i=0;i<n;i++) if (flat(i) && rand()<(c.lunghezza<14?.4:.12)) column[i]=rand()<(c.lunghezza<14?.7:.3)?'.':'N'
  // A long wall keeps a window in most of its bays, and a front never has two blind bays in a row.
  const blind=(i:number)=>column[i]==='.'
  const limit=c.lunghezza>14 && !c.cieco?Math.floor(n*.2):Math.floor(n*.5)
  let blinds=0
  for (let i=0;i<n;i++) {
    if (!blind(i)) continue
    if (++blinds>limit || i>0 && blind(i-1) && c.tipo!=='fianco' || i>0 && blind(i-1) && c.lunghezza>14 && !c.cieco) column[i]='W'
  }
  if (retro && c.era>=11) for (let i=0;i<n;i++) if (flat(i) && rand()<.1) column[i]='V'
  const attic=floors>=3 && rand()<(c.era>=11?.18:.06)
  const loggia=floors>=4 && c.era>=12 && !attic && rand()<.2
  return Array.from({length:floors},(_,f)=>{
    const top=f===floors-1
    return column.map((letter,i)=>{
      if (top && attic) return flat(i)?'W':'N'
      if (top && loggia && flat(i) && letter!=='.') return 'L'
      // A flat that closed its balcony, or never opened its door: the column keeps its type with exceptions.
      if (!top && f>0 && (letter==='B' || letter==='C') && rand()<.06) return 'D'
      if (letter==='W' && f===0 && c.pianoTerra==='shops' && rand()<.12) return 'D'
      return letter
    }).join('')
  })
}

function groundRow(c:Contesto,rand:()=>number,r:Ritmo):string {
  const n=r.widths.length
  const door=r.stair>=0?r.stair:clamp(Math.round((n-1)/2+(rand()-.5)*2),0,n-1)
  const arched=c.era<=10 && rand()<.45
  const letters:string[]=r.widths.map((w):string=>{
    if (c.famiglia==='capannone') return weighted(rand,[['R',5],['W',2],['.',2]] as const)
    if (c.tipo==='fianco') return c.lunghezza>14?weighted(rand,[['W',4],['.',2],['R',1.2],['E',.4]] as const):weighted(rand,[['.',6],['W',2],['R',1],['E',.4]] as const)
    if (c.tipo==='retro') return weighted(rand,[['W',5],['.',1.6],['R',2],['G',.5]] as const)
    if (c.famiglia==='casa') return c.era<=9?weighted(rand,[['W',5],['R',.5],['.',.6]] as const):weighted(rand,[['W',4],['R',2],['.',.6]] as const)
    switch (c.pianoTerra) {
      case 'shops': return w<2.6?'W':weighted(rand,[['S',9],['G',5],['X',2],[arched?'A':'S',2],['W',1.5]] as const)
      case 'garage': return weighted(rand,[['R',5],['W',2],['.',1.5],['G',1]] as const)
      default: return weighted(rand,[['W',4],['.',1],['R',1.4],['S',.6]] as const)
    }
  })
  if (c.tipo==='fronte' && c.famiglia!=='capannone') letters[door]=c.pianoTerra==='shops' && !arched?'P':arched?'Q':'P'
  return letters.join('')
}

/** Fronts of houses as counted on the photographs. The other walls follow the rules above: the photographs show the street side. */
const contato=(c:Contesto)=>!!c.zona && !c.attesa && c.tipo==='fronte' && c.uso==='residential' && c.famiglia!=='capannone'

/** The upper floors of an observed row. Where they differed on the photograph some floors have windows in place of the balconies. */
function piani({fila,ultimo,ripete}:Alzato,floors:number,rand:()=>number) {
  const balconies=Array.from({length:floors},()=>ripete!=='no' || rand()<.5)
  if (!balconies.some(Boolean)) balconies[Math.floor(rand()*floors)]=true
  return Array.from({length:floors},(_,f)=>f && f===floors-1 && ultimo?ultimo:
    [...fila].map(l=>'BC'.includes(l) && !balconies[f]?'W':l==='B' && ripete==='quasi' && f && rand()<.05?'D':l).join(''))
}

function fronte(c:Contesto,floors:number,bays?:number) {
  const edificio=random(c.seme^0x6d2b), muro=random(hash(c.id+'|'+c.lato+'|alzato')^c.seme)
  const luogo={zona:c.zona!,epoca:epoca(c.era),piani:floors,secondo:!c.principale}
  const seen=alzato(luogo,c.lunghezza,c.interpiano??3.1,edificio,muro,bays), {fila}=seen, n=fila.length
  const style=stile(c,muro), widths=[...fila].map((l,i)=>scarto(c,muro,style,i,n)*(l==='N'?.62:1)), total=widths.reduce((a,b)=>a+b,0)
  const r:Ritmo={widths:widths.map(w=>w*c.lunghezza/total),stair:fila.indexOf('N')}
  const ground=c.strada?terreno(luogo,r.widths,r.stair,c.strada,!!c.principale,edificio,muro):groundRow(c,muro,r)
  return {r,ground,rows:piani(seen,floors,muro)}
}

/** Shifts the lightness and the hue a little: neighbours of one palette must not be equal. */
export function varia(hex:string,rand:()=>number,tinta=0,rosso=-1) {
  const n=parseInt(hex.slice(1),16), rgb=[n>>16&255,n>>8&255,n&255].map(v=>v/255)
  const max=Math.max(...rgb), min=Math.min(...rgb), l=(max+min)/2, d=max-min
  let h=0
  if (d) h=max===rgb[0]?((rgb[1]-rgb[2])/d+(rgb[1]<rgb[2]?6:0)):max===rgb[1]?(rgb[2]-rgb[0])/d+2:(rgb[0]-rgb[1])/d+4
  const own=h/6, moved=own+(rand()-.5)*.03+tinta*.03
  h=((own<.2?Math.max(moved,Math.min(own,rosso)):moved)+1)%1 // `rosso` is the hue below which a warm plaster would turn mauve
  const s=clamp((l>.5?d/(2-max-min):d/(max+min))*(.85+rand()*.35),0,1), L=clamp(l+(rand()-.5)*.09+tinta*.04,.2,.93)
  const q=L<.5?L*(1+s):L+s-L*s, p=2*L-q
  const f=(t:number)=>{
    t=(t+1)%1
    return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p
  }
  return '#'+[f(h+1/3),f(h),f(h-1/3)].map(v=>Math.round(clamp(v,0,1)*255).toString(16).padStart(2,'0')).join('')
}

function cima(rows:string[]):Cima {
  const last=rows.at(-1)
  if (!last || rows.length<3) return 'normale'
  if (last.includes('L')) return 'loggia'
  return last!==rows.at(-2) && [...last].every(l=>l==='W' || l==='N')?'attico':'normale'
}

/** Plain trims on a coloured wall: median of those read on the photographs. */
export const PIETRA='#cbc4b8'
const BRICKS=['#9f7765','#a07355','#9a6a54','#a58164','#9f7863','#a5836d','#906049','#986b55']
const BRICKS_ATTESA=['#8f6c5d','#85695c','#977262','#8c6e5f','#80675b','#9c7867']
/** The colour of the walls of a building, shared by the near walls and by the plain block that stands for them from afar. */
export function coloreMuro(seme:number,muro:string,brick:boolean,tinta=0,attesa=false) {
  const rand=random(seme), bricks=attesa?BRICKS_ATTESA:BRICKS
  return brick?varia(bricks[Math.floor(rand()*bricks.length)],rand,0):varia(muro,rand,tinta,attesa?-1:.055)
}

/** Six coloured fronts out of ten before 1960 have trims of pale stone or paint, fewer later; on a pale wall they do not stand out. A strong tint always has them. */
function guarnizioniChiare(c:Contesto,wall:string,brick:boolean) {
  const n=parseInt(wall.slice(1),16), rgb=[n>>16&255,n>>8&255,n&255]
  const spread=Math.max(...rgb)-Math.min(...rgb)
  if (c.attesa || !brick && spread<44) return false
  return !brick && spread>=52 || random(c.seme^0x51a7)()<(c.era<=10?.6:c.era<=12?.35:.2)
}

/** A wall invented from what is known of the building. The same context always gives the same wall. */
export function inventa(c:Contesto,bays?:number):Prospetto {
  const rand=random(hash(c.id+'|'+c.lato)^c.seme)
  // Brick is the front and sometimes the rear; the sides are plain plaster.
  const brick=c.famiglia==='mattoni' && (c.tipo==='fronte' || c.tipo==='retro' && random(c.seme)()<.5)
  const floors=Math.max(0,Math.round(c.piani))
  let r=ritmo(c,rand,bays)
  let ground=groundRow(c,rand,r)
  let rows=upperRows(c,rand,r,floors)
  // Drawn apart, so that materials and trims do not change with the bays.
  if (contato(c)) ({r,ground,rows}=fronte(c,floors,bays))
  const {kind,depth}=balconyKind(c,rand)
  const old=c.era<=9, early=c.era<=10, modern=c.era>=13
  // On the photographs 113 old houses have louvred shutters and 5 roller blinds.
  const shutter=old?weighted(rand,[['persiane',c.attesa?6:23],['tapparelle',1]] as const):early?weighted(rand,[['persiane',c.attesa?3:1.5],['tapparelle',c.attesa?3:4.5]] as const):
    c.famiglia==='casa'?weighted(rand,[['persiane',3],['tapparelle',2]] as const):modern?weighted(rand,[['tapparelle',6],['nessuna',2]] as const):'tapparelle'
  const wall=coloreMuro(c.seme,c.muro,brick,c.tinta,c.attesa)
  const drawn=rand()<.025?2:pick(rand,shutter==='persiane'?[0,0,0,0,1,1,1,4,5,7]:shutter==='tapparelle'?[1,1,3,3,4,4,5,5,6,3,7,4]:[0])
  return {
    side:c.tipo,wall,brick,bayWidths:r.widths,ground,rows,floors,stair:r.stair,
    shutter,shutterColor:c.attesa?drawn:weighted(random(c.seme^0x7c15),TINTE_OSCURANTI[shutter]),frame:old?weighted(rand,[[1,2],[2,3],[0,1]] as const):modern?weighted(rand,[[0,3],[3,3],[1,1]] as const):weighted(rand,[[0,4],[1,2],[2,1],[3,1]] as const),
    balcony:kind,depth,
    plinth:old?weighted(rand,[['pietra',6],['fascia',3],['bugnato',c.tipo==='fronte' && random(c.seme)()<.25?2:0]] as const):
      early?weighted(rand,[['pietra',4],['fascia',3],['nessuno',1]] as const):
      c.tipo==='fronte' && c.pianoTerra==='shops'?'pietra':weighted(rand,[['fascia',4],['nessuno',3],['pietra',2]] as const),
    plinthHeight:.4+Math.floor(rand()*4)*.2,
    cornice:old?'cornicione':early?weighted(rand,[['cornicione',3],['fascia',3]] as const):c.era<=12?weighted(rand,[['fascia',4],['parapetto',2],['nessuna',1]] as const):weighted(rand,[['parapetto',3],['nessuna',3],['fascia',1]] as const),
    top:cima(rows),
    bands:brick || c.famiglia==='fasce' || early && rand()<.3,pilasters:c.era<=10 && c.tipo==='fronte' && rand()<.3 || c.famiglia==='casa' && rand()<.15,pale:guarnizioniChiare(c,wall,brick),
    sill:old || early?2:c.era<=12?weighted(rand,[[1,3],[0,2],[2,1]] as const):weighted(rand,[[0,4],[1,2]] as const),
    hood:old?weighted(rand,[[2,3],[1,2]] as const):early?weighted(rand,[[1,3],[0,3],[2,1]] as const):weighted(rand,[[0,5],[1,1]] as const),
    dirt:clamp(Math.round((c.era<=9?5:c.era<=12?3:2)+(rand()-.5)*4+(c.tipo==='retro'?1.5:0)),0,7),
  }
}

/**
 * The wall as it is known: what a photograph read replaces, field by field, what it did not read is invented from the context.
 * The number of bays follows the observed rows or widths, if there are any.
 */
export function completa(osservato:Partial<Prospetto>|undefined,c:Contesto):Prospetto {
  const o=osservato??{}
  const bays=o.bayWidths?.length??o.ground?.length??o.rows?.[0]?.length
  const floors=o.floors??o.rows?.length
  const made=inventa({...c,piani:floors??c.piani},bays)
  const wall:Prospetto={...made}
  for (const [key,value] of Object.entries(o)) if (value!==undefined) (wall as Record<string,unknown>)[key]=value
  const n=wall.bayWidths.length
  // Fields of another length would leave bays without a letter.
  if (wall.ground.length!==n) wall.ground=made.ground.length===n?made.ground:wall.ground.padEnd(n,'.').slice(0,n)
  wall.rows=Array.from({length:wall.floors},(_,f)=>{
    const row=wall.rows[Math.min(f,wall.rows.length-1)]??''
    return row.padEnd(n,'.').slice(0,n)
  })
  if (o.bayWidths) {
    const total=wall.bayWidths.reduce((a,b)=>a+b,0)
    if (total>0 && Math.abs(total-c.lunghezza)>.01) wall.bayWidths=wall.bayWidths.map(w=>w*c.lunghezza/total)
  }
  return wall
}

// ------------------------------------------------------------------------------------------------------------------------------
// The record of one bay for the shader: four numbers of 24 bits, exact in a float.

export type Campata={
  width:number, storey:number, floors:number, groundHeight:number
  ground:string, column:string, top:string, seed:number, sign:number, plinthHeight:number, material:number
  shutter:number, shutterColor:number, frame:number, balcony:number, size:number, sill:number, hood:number, plinth:number, cornice:number
  exceptions:number[]       // 2 bits per floor from the second from the top down: 0 as the column, 1 the alternative, 2 blank, 3 window
  pilasters:boolean, family:number, dirt:number, flip:boolean, first:boolean, last:boolean, bands:boolean
}

export const BALCONY:readonly Balcone[]=['pietra','ferro','barre','pieno','mattoni','vetro']
export const FRAME_COLORS=['#f3f1ea','#e6dcc6','#6b4a34','#33363a']
const PLINTH=['nessuno','pietra','fascia','bugnato'], CORNICE=['nessuna','fascia','cornicione','parapetto']
export const balconyCode=(b:Balcone)=>BALCONY.indexOf(b)
export const plinthCode=(z:Zoccolo)=>PLINTH.indexOf(z)
export const corniceCode=(c:Cornice)=>CORNICE.indexOf(c)
const SHUTTER=['nessuna','persiane','tapparelle']
/** Code 3 is for louvred shutters with a frame; walls that wait for their photographs keep the plain ones. */
export const shutterCode=(s:Prospetto['shutter'],attesa=true)=>s==='persiane' && !attesa?3:SHUTTER.indexOf(s)
export const upperCode=(letter:string)=>Math.max(0,UPPER.indexOf(letter))
export const groundCode=(letter:string)=>Math.max(0,GROUND.indexOf(letter))

const bits=(value:number,width:number)=>{
  const v=Math.round(value)
  return clamp(v,0,2**width-1)
}

export function pack(m:Campata):[number,number,number,number] {
  const f0=bits(m.width*32,8)|bits((m.storey-2.4)*20,5)<<8|bits(m.floors,4)<<13|bits(m.groundHeight*16,7)<<17
  const f1=groundCode(m.ground)|upperCode(m.column)<<4|upperCode(m.top)<<8|bits(m.seed,8)<<12|bits((m.plinthHeight-.4)/.2,2)<<20|bits(m.material,2)<<22
  const f2=bits(m.sign,4)|bits(m.shutter,2)<<4|bits(m.shutterColor,3)<<6|bits(m.frame,2)<<9|bits(m.balcony,3)<<11|bits(m.size,2)<<14|
    bits(m.sill,2)<<16|bits(m.hood,2)<<18|bits(m.plinth,2)<<20|bits(m.cornice,2)<<22
  const exceptions=m.exceptions.slice(0,7).reduce((n,e,i)=>n|bits(e,2)<<2*i,0)
  const f3=exceptions|(m.pilasters?1:0)<<14|bits(m.family,2)<<15|bits(m.dirt,3)<<17|(m.flip?1:0)<<20|(m.first?1:0)<<21|(m.last?1:0)<<22|(m.bands?1:0)<<23
  return [f0,f1,f2,f3]
}

export function unpack([f0,f1,f2,f3]:number[]):Campata {
  const take=(v:number,from:number,width:number)=>v>>from&(2**width-1)
  return {
    width:take(f0,0,8)/32,storey:take(f0,8,5)/20+2.4,floors:take(f0,13,4),groundHeight:take(f0,17,7)/16,
    ground:GROUND[take(f1,0,4)]??'.',column:UPPER[take(f1,4,4)]??'.',top:UPPER[take(f1,8,4)]??'.',seed:take(f1,12,8),plinthHeight:take(f1,20,2)*.2+.4,material:take(f1,22,2),
    sign:take(f2,0,4),shutter:take(f2,4,2),shutterColor:take(f2,6,3),frame:take(f2,9,2),balcony:take(f2,11,3),size:take(f2,14,2),
    sill:take(f2,16,2),hood:take(f2,18,2),plinth:take(f2,20,2),cornice:take(f2,22,2),
    exceptions:Array.from({length:7},(_,i)=>take(f3,2*i,2)),pilasters:!!take(f3,14,1),family:take(f3,15,2),dirt:take(f3,17,3),
    flip:!!take(f3,20,1),first:!!take(f3,21,1),last:!!take(f3,22,1),bands:!!take(f3,23,1),
  }
}

/** The letter of a bay on the floor `j` counted from the top, as the shader reconstructs it from the record of the bay. */
export function letteraAl(column:string,top:string,exceptions:number[],j:number) {
  if (j===0) return top
  const e=exceptions[j-1]??0
  if (e===2) return '.'
  if (e===3) return 'W'
  if (e===1) return column==='B' || column==='C'?'D':column==='D'?'W':column==='W'?'D':column==='L' || column==='l'?'W':column
  return column
}

/**
 * The opening that a letter draws in a bay, as width and heights above the floor, with the numbers of the shader.
 * Upper floors; `top` is the storey that stops under the cornice.
 */
export function apertura(letter:string,width:number,storey:number,top=false) {
  const wide=(f:number,lo:number,hi:number)=>clamp(width*f,lo,hi)
  switch (letter) {
    case 'W': return {width:wide(.4,.78,1.5),low:.98,high:top?Math.min(2.28,storey-.68):2.28}
    case 'D': case 'B': case 'C': return {width:wide(.36,.82,1.3),low:.02,high:top?Math.min(2.26,storey-.68):2.26}
    case 'A': return {width:wide(.34,.8,1.1),low:.62,high:2.5}
    case 'N': return {width:.62,low:storey*.5-.1,high:storey*.5+.86}
    case 'S': return {width:width-.2,low:.95,high:2.15}
    case 'V': return {width:width*.84,low:.12,high:2.3}
    case 'L': case 'l': return {width:width*.7,low:.05,high:2.5}
    default: return null
  }
}

/** For each bay, its letter on the ground floor, its column letter on the upper floors, its top floor and what differs on single floors. */
export function colonne(p:Prospetto,measured=false) {
  const n=p.bayWidths.length
  return Array.from({length:n},(_,i)=>{
    const top=p.rows.length?p.rows.at(-1)![i]:'.'
    const below=p.rows.slice(0,-1).map(r=>r[i])
    const counts=new Map<string,number>()
    for (const l of below) counts.set(l,(counts.get(l)??0)+1)
    // B and C both encode W, D and blank exceptions. A W or D column cannot encode a projecting balcony.
    const balcony=measured?below.find(l=>l==='B' || l==='C'):undefined
    const column=balcony??(below.length?[...counts].sort((a,b)=>b[1]-a[1])[0][0]:top)
    // From the second floor from the top down.
    const exceptions=below.slice().reverse().map(l=>l===column?0:l==='.'?2:l==='W'?3:1)
    return {ground:p.ground[i]??'.',column,top,exceptions}
  })
}

// ------------------------------------------------------------------------------------------------------------------------------
// Which side of a building is its front

type Segment=[number,number,number,number,number,number,number]
const cell=40
let segments:Segment[]=[], grid=new Map<number,number[]>()
const key=(i:number,j:number)=>i+4096*j
type Affaccio={at:Point,road:number,segment:number}
const junctions=new Map<string,Point[]>(), lines:Point[][]=[]
const entrances=new Map<string,{owner:string,street:Affaccio}[]>()

/** The roads that the fronts look at: those wide enough for cars. Footpaths and steps do not make a front. */
export function usaStrade(roads:[Point[],number][]) {
  segments=[]
  grid=new Map()
  entrances.clear()
  junctions.clear()
  lines.length=0
  for (const [id,[line,width]] of roads.entries()) {
    if (width<3.5) continue
    lines[id]=line
    for (const [k,p] of line.entries()) {
      const neighbours=junctions.get(p.join())??[]
      if (k>0) neighbours.push(line[k-1])
      if (k+1<line.length) neighbours.push(line[k+1])
      junctions.set(p.join(),neighbours)
    }
    for (let k=1;k<line.length;k++) {
      const [a,b]=[line[k-1],line[k]], at=segments.push([a[0],a[1],b[0],b[1],width,id,k-1])-1
      const i0=Math.floor(Math.min(a[0],b[0])/cell), i1=Math.floor(Math.max(a[0],b[0])/cell)
      const j0=Math.floor(Math.min(a[1],b[1])/cell), j1=Math.floor(Math.max(a[1],b[1])/cell)
      for (let i=i0;i<=i1;i++) for (let j=j0;j<=j1;j++) {
        if (!grid.has(key(i,j))) grid.set(key(i,j),[])
        grid.get(key(i,j))!.push(at)
      }
    }
  }
}

/** Distance to the nearest edge of a road, its width and the point on its axis. */
export function stradaVicina([x,z]:Point,reach=40) {
  let best:{distance:number,width:number,at:Point,road:number,segment:number}|undefined
  const i0=Math.floor((x-reach)/cell), i1=Math.floor((x+reach)/cell), j0=Math.floor((z-reach)/cell), j1=Math.floor((z+reach)/cell)
  const seen=new Set<number>()
  for (let i=i0;i<=i1;i++) for (let j=j0;j<=j1;j++) for (const s of grid.get(key(i,j))??[]) {
    if (seen.has(s)) continue
    seen.add(s)
    const [ax,az,bx,bz,width,road,segment]=segments[s], dx=bx-ax, dz=bz-az, len=dx*dx+dz*dz
    const t=len?clamp(((x-ax)*dx+(z-az)*dz)/len,0,1):0, px=ax+dx*t, pz=az+dz*t
    const distance=Math.hypot(x-px,z-pz)-width/2
    if (!best || distance<best.distance) best={distance,width,at:[px,pz],road,segment}
  }
  return best
}

// Two projections on the same segment see each other directly. Else follow the roads through shared vertices.
function nearby(a:Affaccio,b:Affaccio) {
  if (dist(a.at,b.at)>100) return false
  if (a.road===b.road && a.segment===b.segment) return true
  const ends=({road,segment}:Affaccio)=>lines[road].slice(segment,segment+2)
  const goal=ends(b).map(p=>p.join())
  const queue:Point[]=[], best=new Map<string,number>()
  const visit=(p:Point,d:number)=>{
    if (d<=100 && d<(best.get(p.join())??Infinity)) {
      best.set(p.join(),d)
      queue.push(p)
    }
  }
  for (const p of ends(a)) visit(p,dist(a.at,p))
  for (const p of queue) {
    const d=best.get(p.join())!
    if (goal.includes(p.join()) && d+dist(p,b.at)<=100) return true
    for (const q of junctions.get(p.join())!) visit(q,d+dist(p,q))
  }
  return false
}

type Colonna=Pick<Campata,'width'|'ground'|'column'|'top'|'exceptions'|'floors'>

/** On a repeated short frontage vary the entrance in its own bay, or the only opening. Keep the first design and every photographic reading. */
export function ingresso(c:Contesto,side:Pick<LatoInfo,'a'|'b'|'normal'>,bays:Colonna[],flip:boolean,soglia=true) {
  const counted=!!c.zona && !c.attesa
  if (c.tipo!=='fronte' || (c.cieco || !soglia) && !(counted && bays.length===1) || bays.length>2) return
  const entrance=bays.findIndex(b=>'PQFE'.includes(b.ground)), alone=entrance<0 && counted && bays.length===1 && 'WSG'.includes(bays[0].ground)
  const door=alone?0:entrance
  if (door<0 || !alone && !soglia) return
  const street=stradaDavanti(side)?.street
  if (!street) return
  const owner=c.id.split(':')[0], columns=bays.map(({ground,column,top,exceptions,floors,width},k)=>{
    const saved=exceptions.slice(0,7)
    const above=Array.from({length:floors},(_,j)=>letteraAl(column,top,saved,j)).join('')
    return Math.round(width*10)+(k===door?'*':ground)+above
  })
  const pattern=(flip?columns.reverse():columns).join('|')
  const {ground,width}=bays[door]
  const free=(kind:string)=>!entrances.get(pattern+kind)?.some(p=>p.owner!==owner && nearby(street,p.street))
  let choice=ground
  if (!osservato(c.id,c.lato)?.ground && !free(ground)) {
    const traditional=c.era<=10?'PQ':'P'
    const glass=width>=2.4 && width<=4.1?'F':''
    const hall=width>=2.5?'E':''
    // Without a threshold only a blank wall can replace the window.
    choice=[...alone?!soglia || c.cieco?'.':ground==='W'?(width>=2.6?'PR.':'P.'):'SGX':traditional+glass+hall].find(free)??ground
  }
  const seen=entrances.get(pattern+choice)??[]
  seen.push({owner,street})
  entrances.set(pattern+choice,seen)
  if (choice!==ground) return {door,choice}
}

/** The tone that the buildings of a street share, between -1 and 1: that of the street nearest to the centre of the footprint. */
export function tintaStrada(ring:Point[]) {
  const x=ring.reduce((n,p)=>n+p[0],0)/ring.length, z=ring.reduce((n,p)=>n+p[1],0)/ring.length
  const road=stradaVicina([x,z],45)
  return road?hash('strada'+road.road)%2001/1000-1:0
}

type Facet=[number,number,number,number,number]
let facets:Facet[]=[], facetGrid=new Map<number,number[]>()

/** The outlines of the buildings, to see what a wall looks at: another wall close by, or open space. */
export function usaEdifici(list:{id:string,ring:Point[]}[]) {
  facets=[]
  facetGrid=new Map()
  for (const {id,ring} of list) {
    const own=hash(id.split(':')[0])
    ring.forEach(([ax,az],k)=>{
      const [bx,bz]=ring[(k+1)%ring.length], at=facets.push([ax,az,bx,bz,own])-1
      for (let i=Math.floor(Math.min(ax,bx)/cell);i<=Math.floor(Math.max(ax,bx)/cell);i++)
        for (let j=Math.floor(Math.min(az,bz)/cell);j<=Math.floor(Math.max(az,bz)/cell);j++) {
          if (!facetGrid.has(key(i,j))) facetGrid.set(key(i,j),[])
          facetGrid.get(key(i,j))!.push(at)
        }
    })
  }
}

/** Distance from `from` along `normal` to the first wall of another building, `reach` if there is none. */
export function sguardoLibero(from:Point,normal:Point,own:string,reach=60) {
  const me=hash(own.split(':')[0]), end:Point=[from[0]+normal[0]*reach,from[1]+normal[1]*reach]
  let best=reach
  const seen=new Set<number>()
  for (let i=Math.floor(Math.min(from[0],end[0])/cell);i<=Math.floor(Math.max(from[0],end[0])/cell);i++)
    for (let j=Math.floor(Math.min(from[1],end[1])/cell);j<=Math.floor(Math.max(from[1],end[1])/cell);j++)
      for (const f of facetGrid.get(key(i,j))??[]) {
        if (seen.has(f)) continue
        seen.add(f)
        const [ax,az,bx,bz,owner]=facets[f]
        if (owner===me) continue
        const ex=bx-ax, ez=bz-az, denominator=normal[0]*ez-normal[1]*ex
        if (Math.abs(denominator)<1e-9) continue
        const t=((ax-from[0])*ez-(az-from[1])*ex)/denominator, u=((ax-from[0])*normal[1]-(az-from[1])*normal[0])/denominator
        if (t>=0 && u>=0 && u<=1 && t<best) best=t
      }
  return best
}

export type LatoInfo={a:Point,b:Point,normal:Point,length:number,exposed:boolean}

/** The road that a wall stands on: within 16 m of its middle and 60° of its normal. */
export function stradaDavanti({a,b,normal:[nx,nz]}:Pick<LatoInfo,'a'|'b'|'normal'>) {
  const x=(a[0]+b[0])/2, z=(a[1]+b[1])/2
  const street=stradaVicina([x+2*nx,z+2*nz])
  if (!street) return
  const [u,v]=street.at, d=Math.hypot(u-x,v-z), distanza=d-street.width/2
  if (distanza<=16 && (u-x)*nx+(v-z)*nz>=d*.5) return {street,distanza,larghezza:street.width,dado:random(hash('negozi'+street.road))()}
}

// Distance to the nearest road that a wall looks at, from three points along it.
function sguardo({a,b,normal,length}:LatoInfo) {
  let best=Infinity
  for (const t of length>=14?[.2,.5,.8]:[.5]) {
    const probe:Point=[a[0]+(b[0]-a[0])*t+normal[0]*2,a[1]+(b[1]-a[1])*t+normal[1]*2]
    const road=stradaVicina(probe,62)
    if (!road) continue
    const dx=road.at[0]-probe[0], dz=road.at[1]-probe[1], toward=dx*normal[0]+dz*normal[1]
    // The road must lie within 60° of the normal, or at the foot of the wall.
    if (toward>.5*Math.hypot(dx,dz) || road.distance<2 && toward>-1) best=Math.min(best,road.distance)
  }
  return best
}

// How far a wall sees in front of it, from three points along it.
function veduta({a,b,normal,length}:LatoInfo,own:string) {
  let best=60
  for (const t of length>=14?[.2,.5,.8]:[.5]) {
    const probe:Point=[a[0]+(b[0]-a[0])*t+normal[0]*.5,a[1]+(b[1]-a[1])*t+normal[1]*.5]
    best=Math.min(best,sguardoLibero(probe,normal,own))
  }
  return best
}

/**
 * Front, side or rear of each wall of a ring, and whether it looks at another wall within 8 m. A wall is a front when it looks at
 * a street within 16 m, or when it is long (14 m or more) and looks at a street within 60 m or at open space for 20 m; without
 * a street the longest wall is the front. The others are rears if they are long or opposite to a front, and short sides
 * otherwise. Courtyards are always rears.
 */
export function classificaMuri(sides:LatoInfo[],hole:boolean,own='') {
  if (hole) return sides.map(()=>({tipo:'retro' as Lato,vicolo:false}))
  const reach=sides.map(side=>side.exposed && side.length>=2.5?sguardo(side):Infinity)
  const gap=sides.map(side=>side.exposed && side.length>=2.5?veduta(side,own):60)
  const fronts=sides.map((side,i)=>side.exposed && (reach[i]<=16 || side.length>=14 && (reach[i]<=60 || gap[i]>=20)))
  if (!fronts.some(Boolean)) {
    const longest=sides.reduce((best,s,i)=>s.exposed && s.length>(sides[best]?.length??0)?i:best,-1)
    if (longest>=0) fronts[longest]=true
  }
  return sides.map((side,i)=>{
    const vicolo=side.exposed && gap[i]<8 && reach[i]>16
    if (fronts[i]) return {tipo:'fronte' as Lato,vicolo}
    if (side.length>=14) return {tipo:'retro' as Lato,vicolo}
    const front=sides.findIndex((s,j)=>fronts[j] && s.normal[0]*side.normal[0]+s.normal[1]*side.normal[1]<-.6)
    return {tipo:(front>=0?'retro':'fianco') as Lato,vicolo}
  })
}
export const classifica=(sides:LatoInfo[],hole:boolean,own='')=>classificaMuri(sides,hole,own).map(m=>m.tipo)
