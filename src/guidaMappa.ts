// The commands of the 3D map, drawn and explained: what opens with «Comandi», and the lessons of the first time.
import { el } from './hud.ts'

const ways='<path d="m19 9 5-5 5 5M19 39l5 5 5-5M9 19l-5 5 5 5M39 19l5 5-5 5"/>'
const finger=(x:number,y:number)=>`<circle class="full" cx="${x}" cy="${y}" r="5"/>`
/** A mouse with what one uses of it in yellow. */
const mouse=(part:string)=>'<rect x="16" y="13" width="16" height="22" rx="8"/><path d="M16 22h16M24 13v9"/>'+part
const left='<path class="full" d="M24 13v9h-8v-1a8 8 0 0 1 8-8Z"/>', right='<path class="full" d="M24 13v9h8v-1a8 8 0 0 0-8-8Z"/>'
const drawing=(shapes:string)=>'<svg viewBox="0 0 48 48" aria-hidden="true">'+shapes+'</svg>'
const icon=(name:string)=>`<svg class="small" aria-hidden="true"><use href="#i-${name}"/></svg>`
const needle=drawing('<circle cx="24" cy="24" r="19"/><path class="full" d="m24 10 6 14H18Z"/><path d="m24 38 6-14H18Z"/>')

type Row=[picture:string,title:string,text:string,keys?:string]
/** The first rows of the guide, in this order, are also the lessons. */
const gestures=['move','zoom','turn','go'] as const
export type Gesture=typeof gestures[number]
const byTouch:Row[]=[
  [drawing(ways+finger(24,24)),'Spostati','Trascina la mappa con un dito.'],
  [drawing(finger(18,30)+finger(30,18)+'<path d="M7 33v8h8M41 15V7h-8"/>'),'Avvicinati','Allarga due dita, oppure tocca +. Stringile per allontanarti.'],
  [drawing(ways+finger(18,24)+finger(30,24)),'Gira e inclina','Trascina con due dita insieme, oppure trascina la bussola in basso a destra.'],
  [drawing(finger(24,24)+'<circle cx="24" cy="24" r="13"/>'),'Vai in un punto','Tocca un nome, una casa o la strada. Ogni tocco ti porta più vicino.'],
  [needle,'Rimetti il nord in alto','Tocca il centro della bussola.'],
  [icon('camera'),'Invia foto','Scatta o carica foto del luogo che stai guardando.'],
  [icon('label'),'Etichette','Mostra o nascondi i nomi dei luoghi.'],
]
const byMouse:Row[]=[
  [drawing(ways+mouse(left)),'Spostati','Trascina la mappa.','← ↑ ↓ →'],
  [drawing(mouse('<path class="full" d="M22 15h4v6h-4Z"/>')+'<path d="m19 9 5-5 5 5M19 39l5 5 5-5"/>'),'Avvicinati e allontanati','Usa la rotella.','+ −'],
  [drawing(ways+mouse(right)),'Gira e inclina','Trascina con il tasto destro, oppure trascina la bussola in basso a destra.','Maiusc ← ↑ ↓ →'],
  [drawing(mouse(left)),'Vai in un punto','Clicca su un nome, una casa o la strada. Ogni clic ti porta più vicino.'],
  [needle,'Rimetti il nord in alto','Clicca al centro della bussola.'],
  [icon('camera'),'Invia foto','Scatta o carica foto del luogo che stai guardando.'],
  [icon('label'),'Etichette','Mostra o nascondi i nomi dei luoghi.','L'],
  [icon('map'),'Torna alla mappa','Da una vista ravvicinata, torna a quella di prima.','Esc'],
  [icon('locate'),'Centro storico','Torna alla vista iniziale.','Home'],
]

const screen=(keys?:string):Row=>[icon('full'),'Schermo intero','Entra o esci dallo schermo intero.',keys]
export const mapGuide=(touch:boolean,full:boolean)=>[...touch?byTouch:byMouse,...full?[screen(touch?undefined:'F')]:[]].map(([picture,title,text,keys])=>
  `<li>${picture}<div><h3>${title}</h3><p>${text}</p></div>${keys?'<span>'+keys.split(' ').map(key=>`<kbd>${key}</kbd>`).join('')+'</span>':''}</li>`).join('')

/** A card with a gesture at a time, which goes on by itself once the gesture has been tried: `changed` then gets `alone`. */
export function mapTutorial(touch:boolean,changed:(open:boolean,alone:boolean)=>void) {
  const card=el('map-lesson'), body=el('map-lesson-body'), next=el('map-lesson-next'), key='cosenza3d-tutorial-mappa'
  const lessons=(touch?byTouch:byMouse).slice(0,gestures.length)
  let step=lessons.length, tried=new Set<Gesture>(), timer=0, noted=false
  const open=()=>step<lessons.length
  function show(alone=false) {
    clearTimeout(timer)
    timer=0
    while (open() && tried.has(gestures[step])) step++
    card.hidden=!open()
    delete card.dataset.done
    if (open()) {
      const [picture,title,text]=lessons[step]
      body.innerHTML=`${picture}<div><h2>${step+1}/${lessons.length} · ${title}</h2><p>${text}</p></div>`
      next.textContent=gestures.slice(step+1).every(gesture=>tried.has(gesture))?'Fine':'Avanti'
    }
    changed(open(),alone)
  }
  function start() {
    step=0
    tried=new Set()
    show()
  }
  function close() {
    step=lessons.length
    show()
  }
  next.onclick=()=>{ step++; show() }
  el('map-lesson-close').onclick=close
  return {
    start,close,open,
    first() {
      try { if (localStorage.getItem(key)) return } catch {}
      start()
    },
    tried(gesture:Gesture) { if (open()) tried.add(gesture) },
    /** The card changes when the map is still again, after a moment in which it says that the gesture was right. */
    rest() {
      if (!open()) return
      // Not before the map has been seen: during the loading the page may still be replaced.
      if (!noted) try { localStorage.setItem(key,'1') } catch {}
      noted=true
      if (timer || !tried.has(gestures[step])) return
      card.dataset.done='true'
      timer=window.setTimeout(()=>show(true),900)
    },
  }
}
