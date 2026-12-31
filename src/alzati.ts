import { random, type Point } from './geo.ts'
import { OSSERVATI } from './osservati.ts'

/**
 * How the fronts on the street are laid out: the rows of openings counted on the photographs of scripts/colori_censimento.json and on the buildings
 * described by hand, one record per building. A generated front draws one of them, as a wall draws its tint, and takes its rhythm and its letters.
 */
export type Zona='storico'|'moderna'|'ovest'|'nord'|'est'
export type Epoca='A'|'B'|'C'|'D'
export type Osservato={
  zona:Zona, epoca:Epoca, peso:number
  lato?:'secondo'    // a front on a side street, with fewer balconies and shops; the others are main fronts
  piani?:number      // upper floors
  passo?:number      // width of a bay, in heights of an upper floor
  fila?:string       // a typical upper floor
  ultimo?:string     // the top floor where it differs
  ripete?:'si'|'quasi'|'no'
  terra?:string      // ground floor
  alta?:number       // height of the ground floor, in heights of an upper floor
}
type Campo='passo'|'fila'|'terra'|'alta'

export const epoca=(era:number):Epoca=>era<=9?'A':era<=11?'B':era<=14?'C':'D'
/** Zone of the census of a building, from the centre of its outline: the same areas as scripts/colori_generati.py, up to a few metres of border. */
export function zonaDi([x,z]:Point,modern=false):Zona {
  return z<-3120?'nord':x>750?'est':x<-840 && z<-1620 && z>-2760?'ovest':!modern && Math.abs(x)<500 && Math.abs(z)<500?'storico':'moderna'
}
export const NEGOZI='SAGHX', INGRESSI='PQFE'
const VICINE:Record<Zona,Zona[]>={storico:['moderna'],moderna:['storico','ovest'],ovest:['moderna','nord'],nord:['ovest','moderna'],est:['storico','moderna']}
const DISTANTI=[1,.25,.06,.02], EPOCHE='ABCD'
/** Observations of the neighbouring zones and periods that every cell receives, as for the tints in scripts/colori_censimento.py. */
const EQUIVALENTI=8

let osservati:readonly Osservato[]=OSSERVATI, caselle=new Map<string,{list:Osservato[],pesi:number[]}>()
/** Another set of observations, for the tests that hide some buildings. Without an argument, that of the city. */
export function usaOsservati(list:readonly Osservato[]=OSSERVATI) {
  osservati=list
  caselle=new Map()
}

/** The observations of a field with their weights for a zone and a period: its own, and eight in all from the neighbours. */
export function casella(zona:Zona,e:Epoca,campo:Campo) {
  const key=zona+e+campo
  const known=caselle.get(key)
  if (known) return known
  const list=osservati.filter(o=>o[campo]), own=(o:Osservato)=>o.zona===zona && o.epoca===e
  const near=list.map(o=>own(o)?0:o.peso*(o.zona===zona?1:VICINE[zona].includes(o.zona)?.5:.15)*DISTANTI[Math.abs(EPOCHE.indexOf(o.epoca)-EPOCHE.indexOf(e))])
  const total=somma(near) || 1
  const made={list,pesi:list.map((o,i)=>own(o)?o.peso:EQUIVALENTI*near[i]/total)}
  caselle.set(key,made)
  return made
}

export type Luogo={zona:Zona,epoca:Epoca,piani:number,secondo?:boolean}
const somma=(w:number[])=>w.reduce((a,b)=>a+b,0)
// A front of two floors resembles those of one to three more than a tower, a front on a side street those of side streets. `misura` weighs what else matters.
function candidati({zona,epoca:e,piani,secondo=false}:Luogo,campo:Campo,misura:(o:Osservato)=>number) {
  const {list,pesi}=casella(zona,e,campo)
  return {list,w:list.map((o,i)=>pesi[i]*(!!o.lato===secondo?1:.1)*(o.piani===undefined?.4:Math.exp(-Math.abs(o.piani-piani)/1.5))*misura(o))}
}
/** Draws an observation. */
export function pesca(luogo:Luogo,campo:Campo,dado:number,misura:(o:Osservato)=>number=()=>1) {
  const {list,w}=candidati(luogo,campo,misura)
  let at=dado*somma(w)
  for (const [i,o] of list.entries()) if ((at-=w[i])<0) return o
  return list.at(-1)!
}

/** The letters of an observed row on `n` bays: a stretch of a longer row, a shorter one repeated or mirrored. */
export function distendi(row:string,n:number,rand:()=>number) {
  if (rand()<.5) row=[...row].reverse().join('')
  if (row.length>=n) {
    const from=Math.floor(rand()*(row.length-n+1))
    return row.slice(from,from+n)
  }
  // Mirrored halves share the bay on the axis.
  const back=[...row].reverse().join(''), mirror=rand()<.5
  let out=row
  for (let k=1;out.length<n;k++) out+=mirror?(k%2?back:row).slice(1)||row:row
  return out.slice(0,n)
}

export const commerciale=(terra:string)=>[...terra].filter(l=>NEGOZI.includes(l)).length>=terra.length/3

/** Height of the ground floor in storeys, the same on every wall of a building so that their floors meet at the corners. */
export function altezzaTerra(luogo:Luogo,seme:number) {
  return Math.min(1.45,Math.max(1,.6*pesca(luogo,'alta',random(seme^0x3a91)()).alta!+.4*1.2))
}

/** No two blind bays in a row on a front, and at most one in five: those of the photographs often hide what the picture cuts off. */
const aperta=(row:string)=>{
  let left=Math.max(1,Math.floor(row.length*.2))
  return [...row].map((l,i)=>l!=='.' || row.length>2 && (!i || row[i-1]!=='.') && left-->0?l:'W').join('')
}

export type Alzato={fila:string,ultimo?:string,ripete:NonNullable<Osservato['ripete']>}
/** The upper floors of a front `length` metres long, on `bays` bays if a photograph counted them. The top floor keeps the stretch and the verse of the others. */
export function alzato(luogo:Luogo,length:number,storey:number,edificio:()=>number,muro:()=>number,bays?:number):Alzato {
  const {list,pesi}=casella(luogo.zona,luogo.epoca,'passo')
  const mean=list.reduce((s,o,i)=>s+o.passo!*pesi[i],0)/pesi.reduce((a,b)=>a+b,0)
  // Half of the spread is the error of the reading on a photograph.
  const passo=mean+.6*(pesca(luogo,'passo',edificio()).passo!-mean)
  const width=Math.min(4.9,Math.max(2.7,passo*storey))
  const campate=bays??(length<width*1.45?Math.ceil(length/5.8):Math.round(length/width))
  const seen=pesca(luogo,'fila',edificio(),o=>Math.min(1,o.fila!.length/Math.min(campate,4)))
  const from=muro(), same=()=>random(Math.floor(from*2**31))
  return {fila:aperta(distendi(seen.fila!,campate,same())),ultimo:seen.ultimo && aperta(distendi(seen.ultimo,campate,same())),ripete:seen.ripete??'quasi'}
}

export type Strada={distanza:number,larghezza:number,dado:number}
/** How often a building follows its street in having shops or not. Within 150 m the described fronts differ half as much in their shops as farther away. */
const COME_LA_VIA=.7
/** The catalogue mostly shows shopping streets: a front set back from the road, or on a narrow one outside the old town, has shops less often. The factors are estimates. */
export function pesoNegozi(zona:Zona,{distanza,larghezza}:Strada) {
  return (distanza>8?.25:1)*(zona==='storico' || larghezza>=6.4?1:.5)
}

/** The ground floor of a front on the street, one letter per bay. The main front of a building has at least one entrance. */
export function terreno(luogo:Luogo,widths:number[],stair:number,strada:Strada,principale:boolean,edificio:()=>number,muro:()=>number) {
  const n=widths.length, cover=(o:Osservato)=>Math.min(1,o.terra!.length/Math.min(n,4))
  const {list,w}=candidati(luogo,'terra',cover), k=pesoNegozi(luogo.zona,strada)
  const seenShops=somma(w.filter((_,i)=>commerciale(list[i].terra!)))/somma(w), share=k*seenShops/(k*seenShops+1-seenShops)
  const own=edificio(), shops=(edificio()<COME_LA_VIA?strada.dado:own)<share
  const seen=pesca(luogo,'terra',edificio(),o=>commerciale(o.terra!)===shops?cover(o):0).terra!
  const letters=[...distendi(seen,n,muro)].map((l,i)=>
    NEGOZI.includes(l) && widths[i]<2.4 || l==='F' && widths[i]<2.4 || l==='E' && widths[i]<2.5?'W':
    // Two arches out of three in the old town are the closed doors of cellars and workshops.
    l==='A' && luogo.zona==='storico' && muro()<.65?'Q':
    // Its shops are doors in the wall: no glass four metres wide.
    luogo.zona==='storico' && NEGOZI.includes(l) && widths[i]>4?muro()<.5?'Q':'W':l)
  if (principale && !letters.some(l=>INGRESSI.includes(l)) && (n>1 || !NEGOZI.includes(letters[0]))) {
    const at=stair>=0?stair:Math.min(n-1,Math.max(0,Math.round((n-1)/2+(muro()-.5)*2)))
    letters[at]=luogo.epoca==='A' && muro()<.3?'Q':'P'
  }
  return letters.join('')
}
