import * as THREE from 'three'
import { type Network, type Point, rad } from './geo.ts'
import type { Building } from './buildings.ts'
import { type Flight, duration } from './flight.ts'
import { controls } from './input.ts'
import { chart, stops } from './map.ts'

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
const help = '<p>Trascina sulla scena per guardarti intorno. Usa la rotella per inclinare la camera. Rilascia i comandi per restare in volo stazionario.</p>' +
  '<p class="touch-only">Muovi la leva sinistra per volare. Con la destra sali o scendi e ruoti. Trascina un dito sul paesaggio per orientare la visuale.</p>' +
  table.map(([label,keys])=>'<div class="line"><span>'+label+'</span><span>'+keys.split(' ').map(k=>'<kbd>'+k+'</kbd>').join('')+'</span></div>').join('')
const credits=`
  <p>Prima area esplorabile di 1 km² intorno al centro storico di Cosenza. Quote in metri sopra il suolo, edifici e monumenti ricostruiti con altezze stimate.</p>
  <p>Strade, corsi d’acqua e luoghi © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Edifici <a href="https://docs.eubucco.com/latest/license/">EUBUCCO v0.2</a>, Calabria. Ritagli ed elaborazioni distribuiti con licenza <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>.</p>
  <p>Rilievo riproiettato, ricampionato e adattato agli alvei. Tarquini S., I. Isola, M. Favalli, A. Battistini, G. Dotta (2023). <a href="https://doi.org/10.13127/tinitaly/1.1">TINITALY, a digital elevation model of Italy with a 10 meters cell size (Version 1.1)</a>. INGV · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
  <p><a href="./data/README.txt">Fonti e dati scaricabili</a> · Three.js · Manrope · IBM Plex Mono</p>`
type Page='pause'|'help'|'map'|'info'

export function hud(flight:Flight,camera:THREE.Camera,network:Network,buildings:Building[],context:[Point[],number][]) {
  const dialog=el<HTMLDialogElement>('panel'), ui=el('hud')
  const rotate=el<HTMLDialogElement>('rotate')
  const input=controls(el('view'),flight,()=>dialog.open || rotate.open)
  const drawMap=chart(network,buildings,context)
  const view=el<HTMLCanvasElement>('map')
  let labels=true, guided=false, lastUpdate=-Infinity, lastMap=-Infinity
  const marks=stops.map((stop,i)=>{
    const button=document.createElement('button')
    button.className='mark'
    button.innerHTML='<span>'+stop.name+'<em></em></span>'
    button.title='Vai a '+stop.name
    button.onclick=()=>jump(stop.t)
    el('marks').append(button)
    const target=new THREE.Vector3(stop.x,flight.floor(stop.x,stop.z)+stop.lift,stop.z)
    return {button, distance:button.querySelector('em')!, target, width:[152,110,239][i]}
  })

  function jump(t=0) {
    input.clear()
    flight.reset(t)
    if (dialog.open) dialog.close()
    lastMap=lastUpdate=-Infinity
  }
  function toggleTour() {
    input.clear()
    if (flight.elapsed===null) { jump(); flight.elapsed=0 }
    else flight.elapsed=null
  }
  function togglePins() {
    labels=!labels
    el('pins').setAttribute('aria-pressed',String(labels))
    el('marks').hidden=!labels
  }
  async function fullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen()
  }
  document.addEventListener('fullscreenchange',()=>{
    el('full').innerHTML=svg(document.fullscreenElement?'small':'full')
  })
  if (!document.fullscreenEnabled) el('full').hidden=true
  function open(page:Page) {
    input.clear()
    const heading={pause:'Volo in pausa',help:'Comandi di volo',map:'Punti di partenza',info:'Fonti e crediti'}
    text('title',heading[page])
    const body=el('content')
    body.replaceChildren()
    const action=(icon:string,label:string,cb:()=>void,meta='')=>{
      const b=document.createElement('button')
      b.className='link'
      b.innerHTML=svg(icon)+label+'<small>'+meta+'</small>'
      b.onclick=cb
      body.appendChild(b)
    }
    if (page==='pause') {
      action('home','Torna alla partenza',()=>jump(),'R')
      action('map','Mappa e punti di partenza',()=>open('map'),'M')
      action('keys','Comandi di volo',()=>open('help'),'?')
      action('info','Fonti e crediti',()=>open('info'))
    } else if (page==='map') {
      body.innerHTML='<canvas id="atlas" width="880" height="880"></canvas>'
      drawMap(el('atlas'),flight.pose,true)
      for (const {t,name} of stops) action('goto',name,()=>jump(t),'↗')
      action('goto','Panorama sulla città moderna',()=>jump(duration),'↗')
    } else {
      body.innerHTML=page==='help'?help:credits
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
  el('full').onclick=fullscreen
  el('guide').onclick=toggleTour
  el('home').onclick=()=>jump()
  el('close').onclick=el('resume').onclick=()=>dialog.close()
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  dialog.onclose=()=>{input.clear();(document.activeElement as HTMLElement)?.blur()}
  document.addEventListener('pointerup',e=>{
    if ((e.target as Element).closest('button')) (document.activeElement as HTMLElement)?.blur()
  })
  window.addEventListener('keydown',e=>{
    if (rotate.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    if (dialog.open) {
      if (e.code==='KeyP' || e.code==='KeyM' || e.key==='?') dialog.close()
      return
    }
    if (e.code==='KeyP' || e.code==='Escape') open('pause')
    if (e.key==='?') open('help')
    if (e.code==='KeyM') open('map')
    if (e.code==='KeyL') togglePins()
    if (e.code==='KeyR') jump()
    if (e.code==='KeyG') toggleTour()
    if (e.code==='KeyF') void fullscreen()
  })

  const pin = new THREE.Vector3()
  function update(now:number) {
    if (ui.hidden) return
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
      for (const {button,target,distance,width} of marks) {
        pin.copy(target).project(camera)
        const x=(pin.x+1)*innerWidth/2, y=(1-pin.y)*innerHeight/2
        const d=camera.position.distanceTo(target), w=width*(innerWidth<740?.44:.51)
        button.hidden=pin.z>=1 || pin.z<=-1 || x<w+8 || x>innerWidth-w-8 || y<(innerWidth<620?180:125) ||
          y>innerHeight-100 || d<32 || (guided && y<210 && Math.abs(x-innerWidth/2)<185) ||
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
    text('notice',flight.warning)
    compass(p.heading)
    if (flight.elapsed!==null) {
      const t=flight.elapsed
      text('leg',t<16?'Crati e Busento':t<46?'Verso il Duomo':t<75?'Salita al Castello':'Panorama sulla valle')
      text('timer',clock(t)+' / 1:30')
      el<HTMLProgressElement>('progress').value=t
    }
    if (now-lastMap<95) return
    lastMap=now
    const location=p.z<-270?'Confluenza': Math.hypot(p.x+77,p.z-349)<174?'Castello':Math.hypot(p.x-141,p.z-78)<125?'Piazza Duomo':'Centro storico'
    text('location',location)
    drawMap(view,p)
  }
  return { update, input, paused:()=>dialog.open }
}
