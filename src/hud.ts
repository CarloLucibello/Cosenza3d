import * as THREE from 'three'
import { rad } from './geo.ts'
import { center, contains, corso, oldTown, west, type Area } from './areas.ts'
import { type Flight, type Pose, type Route, duration } from './flight.ts'
import { controls } from './input.ts'
import { type chart, corsoVisits, locationName, modern, stops, visits, westVisits } from './map.ts'

export const el=<T extends HTMLElement=HTMLElement>(id:string) => document.getElementById(id) as T
const svg=(name:string)=>'<svg><use href="#i-'+name+'"/></svg>'
const clock=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
function text(id:string,value:string) {
  const at=el(id)
  if (at.textContent!==value) at.textContent=value
}

function compass(heading:number) {
  const h=(heading%360+360)%360, labels=['N','NE','E','SE','S','SO','O','NO']
  const g=el<HTMLCanvasElement>('compass').getContext('2d')!
  g.clearRect(0,0,720,104)
  g.textAlign='center'
  g.font='bold 25px Plex, monospace'
  for (let i=Math.floor((h-56)/5)*5;i<=h+56;i+=5) {
    const x=360+(i-h)*6.8
    g.fillStyle=i%90===0?'#ffda6f':'#fff'
    if (i%45===0) g.fillText(labels[(i/45+8)%8],x,27)
    const big=i%15===0
    g.fillRect(x-1,39,big?3:2,big?15:8)
  }
  text('heading',(Math.round(h)%360).toString().padStart(3,'0')+'°')
}

const table = [
  ['Avanti e indietro','W S'],['Spostamento laterale','A D'],['Sali e scendi','E Q'],
  ['Gira e inclina la vista','← → ↑ ↓'],['Accelera','Maiusc'],['Ritorna al punto di partenza','R'],
  ['Mappa e punti di partenza','M'],['Etichette dei luoghi','L'],['Volo guidato','G'],['Pausa','P']
]
const touchHelp = '<p>Muovi la leva sinistra per volare. Con la destra sali, scendi e ruoti. Trascina un dito sul paesaggio per orientare la visuale.</p>'+
  '<p>Rilascia le leve per fermarti in aria. Tocca la mappa per cambiare punto di partenza o la casa per tornare alla confluenza.</p>'
const help = '<p>Trascina sulla scena per guardarti intorno. Usa la rotella per inclinare la camera. Rilascia i comandi per restare in volo stazionario.</p>' +
  table.map(([label,keys])=>'<div class="line"><span>'+label+'</span><span>'+keys.split(' ').map(k=>'<kbd>'+k+'</kbd>').join('')+'</span></div>').join('')
const credits=`
  <p>Due aree di volo a Cosenza. Centro storico e Corso Mazzini coprono circa 1,8 km², Città 2000 e via degli Stadi circa 2,6 km². Quote in metri sopra il suolo, altezze degli edifici stimate.</p>
  <p>Strade, corsi d’acqua e luoghi © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Edifici <a href="https://docs.eubucco.com/latest/license/">EUBUCCO v0.2</a>, Calabria. Ritagli ed elaborazioni distribuiti con licenza <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>.</p>
  <p>Rilievo riproiettato, ricampionato e adattato agli alvei, agli impianti sportivi e alla rotatoria. Tarquini S., I. Isola, M. Favalli, A. Battistini, G. Dotta (2023). <a href="https://doi.org/10.13127/tinitaly/1.1">TINITALY, a digital elevation model of Italy with a 10 meters cell size (Version 1.1)</a>. INGV · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
  <p><a href="./data/README.txt">Fonti e dati scaricabili</a> · Three.js · Manrope · IBM Plex Mono</p>`
type Page='pause'|'help'|'map'|'info'|'results'

export function hud(flight:Flight,camera:THREE.Camera,mapFor:(area:Area)=>ReturnType<typeof chart>,
  prepareWest:()=>Promise<void>,go:(start:number|Pose,route?:Route)=>void) {
  const dialog=el<HTMLDialogElement>('panel'), ui=el('hud')
  const rotate=el<HTMLDialogElement>('rotate')
  const input=controls(el('view'),flight,()=>dialog.open || rotate.open)
  const view=el<HTMLCanvasElement>('map')
  let labels=true, guided=false, lastUpdate=-Infinity, lastMap=-Infinity
  let samples:number[]|null=null
  const marks=[...stops,...westVisits,...corsoVisits.map(v=>({...v,lift:20}))].map((stop,i)=>{
    const button=document.createElement('button')
    button.className=i===0?'mark river':'mark'
    button.innerHTML='<span>'+stop.name+'<em></em></span>'
    button.title='Vai a '+stop.name
    button.onclick=()=>jump('t' in stop?stop.t:stop.pose)
    el('marks').append(button)
    const target=new THREE.Vector3(stop.x,0,stop.z)
    return {button, distance:button.querySelector('em')!, target,lift:stop.lift,width:[152,110,239,135,162,251,153,150,145,175,145,130][i],river:i===0}
  })

  function jump(t:number|Pose=0,route:Route='centro') {
    input.clear()
    samples=null
    go(t,route)
    if (dialog.open) dialog.close()
    lastMap=lastUpdate=-Infinity
  }
  function toggleTour() {
    input.clear()
    samples=null
    if (flight.elapsed===null) { jump(0,modern(flight.pose)?'corso':'centro'); flight.elapsed=0 }
    else flight.elapsed=null
  }
  function measure() {
    jump()
    flight.elapsed=0
    samples=[]
    lastUpdate=-Infinity
  }
  function togglePins() {
    labels=!labels
    el('pins').setAttribute('aria-pressed',String(labels))
    el('marks').hidden=!labels
  }
  const full=el<HTMLButtonElement>('full')
  full.hidden=!document.fullscreenEnabled
  let fullscreenNoticeUntil=0
  async function fullscreen() {
    if (full.hidden) return
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen({navigationUI:'hide'})
    } catch {
      fullscreenNoticeUntil=performance.now()+3000
    }
  }
  document.addEventListener('fullscreenchange',()=>{
    const active=!!document.fullscreenElement
    const label=active?'Esci dallo schermo intero':'Schermo intero'
    full.innerHTML=svg(active?'small':'full')
    full.setAttribute('aria-label',label)
    full.title=label+' (F)'
    fullscreenNoticeUntil=0
  })
  function open(page:Page) {
    input.clear()
    const heading={pause:'Volo in pausa',help:'Comandi di volo',map:'Punti di partenza',info:'Fonti e crediti',results:'Prestazioni in volo'}
    text('title',heading[page])
    const body=el('content')
    dialog.classList.toggle('atlas',page==='map')
    body.replaceChildren()
    let actions=body
    const action=(icon:string,label:string,cb:()=>void,meta='')=>{
      const b=document.createElement('button')
      b.className='link'
      b.innerHTML=svg(icon)+label+'<small>'+meta+'</small>'
      b.onclick=cb
      actions.appendChild(b)
    }
    if (page==='pause') {
      action('home','Torna alla partenza',()=>jump(),'R')
      action('map','Mappa e punti di partenza',()=>open('map'),'M')
      action('keys','Comandi di volo',()=>open('help'),'?')
      action('speed','Prova prestazioni',measure,duration+' s')
      action('info','Fonti e crediti',()=>open('info'))
    } else if (page==='results' && samples?.length) {
      samples.sort((a,b)=>a-b)
      const sorted=samples
      const percentile=(p:number)=>sorted[Math.ceil(p*sorted.length)-1]
      const number=(x:number)=>x.toFixed(1).replace('.',',')
      const canvas=el<HTMLCanvasElement>('view')
      const stat=(title:string,value:string)=>'<div class="line"><span>'+title+'</span><strong>'+value+'</strong></div>'
      body.innerHTML=stat('FPS mediani',number(1000/percentile(.5)))+
        stat('Tempo per fotogramma · p95',number(percentile(.95))+' ms')+
        stat('Fotogrammi oltre 100 ms',String(sorted.filter(t=>t>100).length))+
        stat('Risoluzione',canvas.width+' × '+canvas.height)+
        '<p>'+sorted.length+' fotogrammi in '+duration+' secondi di volo. Il 95% ha richiesto al massimo '+number(percentile(.95))+' ms.</p>'
      action('speed','Ripeti la prova',measure,duration+' s')
    } else if (page==='map') {
      body.innerHTML='<div id="areas"><button>Centro storico</button><button>Corso Mazzini</button><button>Città 2000 e via degli Stadi</button></div>'+
        '<canvas id="atlas" width="880" height="880"></canvas><div id="locations" aria-live="polite"></div>'
      const buttons=body.querySelectorAll<HTMLButtonElement>('#areas button')
      const atlas=el<HTMLCanvasElement>('atlas'), list=el('locations')
      actions=list
      const districts=[oldTown,corso,west]
      let request=0
      async function display(area:Area) {
        const version=++request
        const current=()=>list.isConnected && version===request && dialog.open
        const outer=area===west
        districts.forEach((d,i)=>buttons[i].setAttribute('aria-pressed',String(d===area)))
        list.replaceChildren()
        list.scrollTop=0
        atlas.height=outer?468:880
        if (outer) {
          list.textContent='Caricamento della zona…'
          try { await prepareWest() }
          catch {
            if (!current()) return
            list.textContent='Zona non disponibile. '
            action('map','Riprova',()=>display(area))
            return
          }
          if (!current()) return
          list.replaceChildren()
        }
        mapFor(outer?west:center)(atlas,flight.pose,area)
        if (area===oldTown) for (const {t,name} of stops) action('goto',name,()=>jump(t),'↗')
        for (const {pose,name} of outer?westVisits:area===corso?corsoVisits:visits) action('goto',name,()=>jump(pose),'↗')
        if (area===corso) action('play','Volo guidato sul Corso',()=>{ jump(0,'corso'); flight.elapsed=0 })
        if (area===oldTown) action('goto','Panorama sulla città moderna',()=>jump(duration),'↗')
      }
      districts.forEach((d,i)=>{ buttons[i].onclick=()=>display(d) })
      void display(flight.area===west?west:modern(flight.pose)?corso:oldTown)
    } else {
      body.innerHTML=page==='help'?(matchMedia('(pointer:coarse)').matches?touchHelp:help):credits
      body.querySelectorAll('a').forEach(a=>{a.target='_blank';a.rel='noopener'})
    }
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop=0
  }
  el('pause').onclick=()=>open('pause')
  el('help').onclick=()=>open('help')
  el('info').onclick=()=>open('info')
  el('mini').onclick=()=>open('map')
  el('pins').onclick=togglePins
  full.onclick=fullscreen
  el('guide').onclick=toggleTour
  el('home').onclick=()=>jump()
  el('close').onclick=el('resume').onclick=()=>dialog.close()
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  dialog.onclose=()=>(document.activeElement as HTMLElement)?.blur()
  document.addEventListener('pointerup',e=>{
    if ((e.target as Element).closest('button')) (document.activeElement as HTMLElement)?.blur()
  })
  window.addEventListener('keydown',e=>{
    if (rotate.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    if (dialog.open) {
      if (e.code==='KeyP' || e.code==='KeyM' || e.key==='?') dialog.close()
      return
    }
    if (e.code==='KeyP' || e.code==='Escape') { e.preventDefault(); open('pause') }
    if (e.key==='?') open('help')
    if (e.code==='KeyM') open('map')
    if (e.code==='KeyL') togglePins()
    if (e.code==='KeyR') jump()
    if (e.code==='KeyG') toggleTour()
    if (e.code==='KeyF') void fullscreen()
  })

  const pin = new THREE.Vector3()
  function update(now:number,dt:number) {
    if (ui.hidden) return
    if (samples) {
      if (dt>0) samples.push(dt*1000)
      if (flight.elapsed===null) {
        if (flight.completed) open('results')
        samples=null
      }
    }
    if (guided!==(flight.elapsed!==null)) {
      guided=!guided
      ui.classList.toggle('guiding',guided)
      text('mode',guided?'Volo guidato':'Volo libero')
      el('guide').innerHTML=svg(guided?'stop':'play')+'<span>'+(guided?'Interrompi':'Volo guidato')+'</span>'
      el('route').hidden=!guided
    }
    const p=flight.pose
    if (labels) {
      const shown:[number,number,number][]=[]
      for (const {button,target,lift,distance,width,river} of marks) {
        if (!contains(flight.area,target.x,target.z)) { button.hidden=true; continue }
        target.y=flight.floor(target.x,target.z)+lift
        pin.copy(target).project(camera)
        const x=(pin.x+1)*innerWidth/2, y=(1-pin.y)*innerHeight/2
        const d=camera.position.distanceTo(target), w=width*(innerWidth<740?.44:.51)
        button.hidden=pin.z>=1 || pin.z<=-1 || x<w+8 || x>innerWidth-w-8 || y<(innerWidth<620?180:125) ||
          y>innerHeight-(river?140:100) || d<(river?45:109) || (flight.area===center && d>900) || (guided && y<210 && Math.abs(x-innerWidth/2)<185) ||
          shown.some(([a,b,c])=> Math.abs(x-a)<c+w+10 && Math.abs(y-b)<47)
        if (button.hidden) continue
        shown.push([x,y,w])
        button.style.left=x.toFixed(1)+'px'
        button.style.top=y.toFixed(1)+'px'
        const value=Math.round(d)+' m'
        if (distance.textContent!==value) distance.textContent=value
      }
    }
    if (now-lastUpdate<40) return
    lastUpdate=now
    text('height',String(Math.round(p.y-flight.floor(p.x,p.z))))
    text('speed',String(Math.round(flight.speed*3.6)))
    text('notice',flight.warning || (now<fullscreenNoticeUntil?'Schermo intero non disponibile.':''))
    compass(p.heading)
    if (flight.elapsed!==null) {
      const t=flight.elapsed
      text('leg',samples?'Prova prestazioni':flight.route==='corso'?locationName(p):t<16?'Crati e Busento':t<46?'Verso il Duomo':t<75?'Salita al Castello':'Panorama sulla valle')
      text('timer',clock(t)+' / 1:30')
      el<HTMLProgressElement>('progress').value=t
    }
    if (now-lastMap<95) return
    lastMap=now
    text('location',locationName(p))
    mapFor(flight.area)(view,p)
  }
  return { update, input, paused:()=>dialog.open }
}
