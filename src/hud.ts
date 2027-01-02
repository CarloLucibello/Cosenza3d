import * as THREE from 'three'
import { rad } from './geo.ts'
import { city, contains, corso, east, extensions, north, oldTown, rende, west, type Area } from './areas.ts'
import { departure, type Flight, type Pose, duration, insideArea, tourPose } from './flight.ts'
import { controls } from './input.ts'
import { updateTo } from './aggiornamento.ts'
import { type chart, corsoVisits, eastVisits, locationName, northVisits, rendeVisits, stops, visits, westVisits } from './map.ts'
import { walkAt, walkStops } from './walk/route.ts'
import { cityPosition, gpsLabel } from './coordinate.ts'
import { type AddressBook, openAddresses } from './indirizzi.ts'
import { devicePosition } from './site/gps.ts'
import { poseView } from './site/links.ts'
import { currentGame, forgetAppStart, gameQuery, openPhotos } from './partita.ts'
import { publicSite } from './site/indirizzo.ts'
import { inApp } from './app.ts'
import { clockTime, daytime, hourOf, moments, phaseAt } from './sun.ts'
import { showResults } from './prestazioni.ts'
import { showReport } from './segnalazione.ts'
import { tutorial } from './tutorial.ts'

export const el=<T extends HTMLElement=HTMLElement>(id:string) => document.getElementById(id) as T
const appIos=import.meta.env.MODE==='ios'
const svg=(name:string)=>'<svg><use href="#i-'+name+'"/></svg>'
const noLanding='Nessun punto libero qui vicino'
const elapsedTime=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
/** Milliseconds after which a press on the map reads the point instead of going there. */
const reading=400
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
  ['Avanti e indietro','W S'],['Spostamento laterale','A D'],['Sali e scendi in volo','↑ ↓'],
  ['Gira','← →'],['Guarda in alto e in basso a piedi','↑ ↓'],['Accelera o corri','Maiusc'],['Ritorna al punto di partenza','R'],
  ['Passa a piedi o in volo','T'],['Mappa e punti di partenza','M'],['Etichette in volo','L'],['Cambia l’ora del giorno','O ← →'],['Pausa','P']
]
const walkHelp='<p>Scegli <b>A piedi</b> per scendere a terra. Segui la linea verde sulla mappa per percorrere Corso Telesio fino al Rendano. Con <b>Vola</b> riparti dal punto in cui sei.</p>'+
  (inApp?'':'<p>Se sei a Cosenza, apri la mappa e scegli <b>Localizzami a piedi</b> per partire da dove sei. Il gioco legge la posizione una sola volta.</p>')+
  '<p>Con <b>Invia foto</b> apri il sito sul punto in cui sei. Le tue foto di palazzi e strade ci aiutano a ricostruire la città.'+
  (import.meta.env.MODE==='android'?' Torna all’app per riprendere da qui.</p>':' Scegli <b>Torna al gioco</b> per riprendere da qui.</p>')
const touchHelp = '<p>Con la leva sinistra ti muovi e, spingendola oltre il bordo, acceleri. Con la destra ruoti e, in volo, sali e scendi.</p>'+
  '<p>In volo la vista si inclina verso il basso quando sali e si rialza quando scendi. Trascina un dito sul paesaggio per correggerla. A piedi inclini lo sguardo con la leva destra.</p>'+
  walkHelp+'<p>Apri la mappa e tocca un luogo, o un punto qualsiasi, per andarci. Con la casa torni alla confluenza. Con il sole in alto scegli l’ora: alba, tramonto e notte sono a un tocco.</p>'
const help = '<p>Trascina sulla scena per guardarti intorno. Usa la rotella per inclinare la camera. In volo la vista segue la quota quando usi le frecce. Puoi salire e scendere anche con <kbd>E</kbd> e <kbd>Q</kbd>.</p><p>Apri la mappa e fai clic su un luogo, o su un punto qualsiasi, per andarci.</p>'+walkHelp+
  table.map(([label,keys])=>'<div class="line"><span>'+label+'</span><span>'+keys.split(' ').map(k=>'<kbd>'+k+'</kbd>').join('')+'</span></div>').join('')
const creditsPage=(inApp?publicSite:'./')+'crediti.html'
const credits=`
  <p>Cosenza3d è un progetto di <a href="https://carlolucibello.github.io/">Carlo Lucibello</a>. Il modello 3D della città è a disposizione di tutti con licenza <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>: chi lo usa deve citare Cosenza3d. Se lo usi in un software, ci fa piacere saperlo. <a href="${creditsPage}#modello">Come fare</a>.</p>
  <p>Circa 46,3 km² da esplorare in volo e a piedi. La mappa raggiunge il campus UniCal a nord, Castrolibero e Rende centro storico a ovest, le piscine di Casali a est e le frazioni a sud di Cosenza. Terreno, altezze e tetti derivano da un rilievo laser del 2009–2014. Colori e finestre di molte case sono verosimili. Alcune botteghe di Corso Telesio sono ricostruite dalle foto. Altre botteghe e gli arredi sono indicativi.</p>
  <p>Strade, corsi d’acqua e luoghi © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Edifici <a href="https://docs.eubucco.com/latest/license/">EUBUCCO v0.2</a>, Calabria. Ritagli ed elaborazioni distribuiti con licenza <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>. Numeri civici <a href="https://www.anncsu.gov.it/">ANNCSU</a>, Agenzia delle Entrate e Istat · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
  <p>Rilievo laser a 1 m del <a href="https://sim.mase.gov.it/pst">Ministero dell’Ambiente e della Sicurezza Energetica</a>, Piano Straordinario di Telerilevamento, riproiettato e ricampionato · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Per i monti intorno, Tarquini S., I. Isola, M. Favalli, A. Battistini, G. Dotta (2023). <a href="https://doi.org/10.13127/tinitaly/1.1">TINITALY, a digital elevation model of Italy with a 10 meters cell size (Version 1.1)</a>. INGV · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. I loro colori contengono dati Copernicus <a href="https://registry.opendata.aws/sentinel-2-l2a-cogs/">Sentinel-2</a> modificati, 2022–2026.</p>
  <p>Colori dei tetti, alberi, suolo e stalli ricavati dall’<a href="https://geoportale.agea.gov.it/">ortofoto AGEA 2024</a>, © AGEA · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
  <p><a href="${creditsPage}">Fonti e crediti completi</a> · Three.js · Manrope · IBM Plex Mono</p>
  ${inApp?`<p><a href="${publicSite}privacy.html#app-${import.meta.env.MODE}">Privacy dell’app</a></p>`:''}`
type Page='pause'|'help'|'map'|'info'|'results'|'report'

export function hud(flight:Flight,camera:THREE.Camera,map:ReturnType<typeof chart>,go:(start:number|Pose)=>void,
  startHour:number,setTime:(hour:number)=>void,capture:()=>string|null,day:string,locate:(path:string)=>string,
  territory:{readyAt:(x:number,z:number,radius:number)=>boolean, prepareAt:(x:number,z:number,radius:number)=>Promise<void>}) {
  const dialog=el<HTMLDialogElement>('panel'), ui=el('hud')
  const rotate=el<HTMLDialogElement>('rotate')
  const close=el<HTMLButtonElement>('close')
  const input=controls(el('view'),flight,()=>dialog.open || rotate.open)
  const touch=matchMedia('(pointer:coarse)')
  const lesson=tutorial(()=>!!flight.walker,touch)
  const reticle=el('reticle')
  const view=el<HTMLCanvasElement>('map')
  let labels=true, outside=false, measuring=false, walking=false, lastUpdate=-Infinity, lastMap=-Infinity
  let notice='', noticeUntil=0
  let samples:number[]|null=null
  let current:Page|undefined
  let book:AddressBook|undefined, asked=false
  // The small map shows an address only where it has room for it: see src/style.css.
  const roomy=matchMedia('(min-width:981px) and (pointer:fine)')
  async function addresses() {
    asked=true
    try { book=await openAddresses(locate) } catch { asked=false }
    return book
  }
  const sizes=new Map<string,number>()
  const screen=el<HTMLCanvasElement>('view')
  const marks=[...stops,...westVisits,...northVisits,...eastVisits,...rendeVisits,...corsoVisits.map(v=>({...v,lift:20}))].map((stop,i)=>{
    const button=document.createElement('button')
    button.className=i===0?'mark river':'mark'
    button.innerHTML='<span>'+stop.name+'<em></em></span>'
    button.title='Vai a '+stop.name
    button.onclick=()=>jump('t' in stop?stop.t:stop.pose)
    el('marks').append(button)
    const target=new THREE.Vector3(stop.x,0,stop.z)
    return {button, distance:button.querySelector('em')!, target,lift:stop.lift,width:[152,110,239,135,162,251,153,215,120,205,155,185,182,172,150,145,175,145,130][i],river:i===0}
  })

  function notify(message:string,ms:number) {
    notice=message
    noticeUntil=performance.now()+ms
  }
  function arrive() {
    input.clear()
    samples=null
    noticeUntil=0
    if (dialog.open) dialog.close()
    lastMap=lastUpdate=-Infinity
  }
  let destination=0
  const loadingZone='Caricamento della zona…'
  async function navigate({x,z}:Pick<Pose,'x'|'z'>,radius:number,action:()=>boolean) {
    const request=++destination
    if (territory.readyAt(x,z,radius)) return action()
    const status=dialog.open?document.getElementById('locate-status'):null
    const panel=dialog.open?el('content').firstChild:null
    const current=()=>request===destination && (!panel || dialog.open && panel===el('content').firstChild)
    if (status) status.textContent=loadingZone
    else notify(loadingZone,4000)
    try { await territory.prepareAt(x,z,radius) }
    catch {
      if (current()) {
        const message='Zona non disponibile · Riprova'
        if (status) status.textContent=message
        else notify(message,3500)
      }
      return false
    }
    if (!current()) return false
    if (status) status.textContent=''
    return action()
  }
  function jump(t:number|Pose=departure) {
    return navigate(typeof t==='number'?tourPose(t):t,0,()=>{
      go(t)
      arrive()
      return true
    })
  }
  function land(view:Omit<Pose,'y'>) {
    return navigate(view,46,()=>{
      if (!flight.land(view)) {
        const status=dialog.open?document.getElementById('locate-status'):null
        if (status) status.textContent=noLanding
        else notify(noLanding,2400)
        return false
      }
      arrive()
      return true
    })
  }
  function walkFrom(at=0) {
    return land(walkAt(at))
  }
  /** Brings the point to the middle of the view, seen from the side the drone faces now if there is room. */
  function flyOver(x:number,z:number) {
    const back=(turn:number):[number,number]=>{
      const a=(flight.pose.heading+turn)*rad
      return [x-110*Math.sin(a),z+110*Math.cos(a)]
    }
    const [u,v]=[0,180,90,270].map(back).find(([u,v])=>contains(city,u,v)) ?? insideArea(city,...back(0))
    const ground=flight.floor(x,z), y=Math.max(ground,flight.floor(u,v))+75
    jump({x:u,y,z:v,heading:Math.atan2(x-u,v-z)/rad,pitch:-Math.atan2(y-ground,Math.hypot(x-u,z-v))/rad})
  }
  function home() {
    if(flight.walker) walkFrom()
    else jump()
  }
  function changeMode() {
    const p=flight.pose
    if(flight.walker) jump(p)
    else if(Math.hypot(p.x-departure.x,p.z-departure.z)<1) walkFrom()
    else land({...p,pitch:1})
  }
  function endMeasure() {
    samples=null
    flight.elapsed=flight.paused=null
  }
  async function measure() {
    if (!await jump(0)) return
    flight.elapsed=0
    samples=[]
    sizes.clear()
    lastUpdate=-Infinity
  }
  function togglePins() {
    labels=!labels
    el('pins').setAttribute('aria-pressed',String(labels))
    el('marks').hidden=!labels
  }
  if (gameQuery.get('etichette')==='0') togglePins()
  const slider=el<HTMLInputElement>('hour'), hours=el('daytime')
  Object.assign(slider,{min:daytime.from,max:daytime.to,step:daytime.step,value:startHour})
  const times=moments(day), choices=times.map(({name,hour})=>{
    const button=document.createElement('button')
    button.type='button'
    button.textContent=name
    button.onclick=()=>glide(hour)
    return button
  })
  el('moments').append(...choices)
  // The strip under the clock: night, dawn, day, sunset, night.
  const shades:[string,number,boolean][]=[['#131f40',-12,true],['#6d5a86',-4,true],['#f2a25c',1,true],['#8fc4e8',14,true],['#8fc4e8',14,false],['#f28d4b',1,false],['#7a4f7d',-4,false],['#131f40',-12,false]]
  el('phases').style.background=`linear-gradient(90deg,${shades.map(([shade,height,morning])=>`${shade} ${(hourOf(height,morning,day)/.24).toFixed(1)}%`)})`
  function showHour() {
    const hour=Number(slider.value), value=clockTime(hour), phase=phaseAt(hour,day)
    text('clock',value)
    slider.setAttribute('aria-valuetext',value+', '+phase.toLowerCase())
    choices.forEach((button,i)=>button.setAttribute('aria-pressed',String(times[i].name===phase)))
    const icon=phase==='Notte'?'#i-moon':'#i-sun', use=el('sun').querySelector('use')!
    if (use.getAttribute('href')!==icon) use.setAttribute('href',icon)
  }
  function changeHour(hour:number) {
    slider.value=String(hour)
    showHour()
    setTime(Number(slider.value))
  }
  let gliding=0
  /** The hours run past on the way to the one that was asked for. */
  function glide(to:number) {
    cancelAnimationFrame(gliding)
    const from=Number(slider.value), start=performance.now(), length=matchMedia('(prefers-reduced-motion:reduce)').matches?0:500+140*Math.abs(to-from)
    const step=(now:number)=>{
      const t=length?Math.min(1,Math.max(0,now-start)/length):1
      changeHour(from+(to-from)*t*t*(3-2*t))
      if (t<1) gliding=requestAnimationFrame(step)
    }
    gliding=requestAnimationFrame(step)
  }
  showHour()
  slider.oninput=()=>{ cancelAnimationFrame(gliding); showHour(); setTime(Number(slider.value)) }
  // The arrow keys go back to the game once the pointer lets go.
  slider.onpointerup=()=>slider.blur()
  function toggleHours(show=hours.hidden) {
    hours.hidden=!show
    el('sun').setAttribute('aria-expanded',String(show))
    if (show) slider.focus({preventScroll:true})
    else slider.blur()
  }
  const full=el<HTMLButtonElement>('full')
  // This media query also matches when the site has already asked for fullscreen, and then the button is needed to leave it.
  const installed=!document.fullscreenElement && matchMedia('(display-mode: fullscreen)').matches
  full.hidden=inApp || !document.fullscreenEnabled || (touch.matches && installed)
  el('locate').hidden=inApp
  function firstTouch(e:TouchEvent) {
    if (ui.hidden || rotate.open || dialog.open || e.touches.length || full.contains(e.target as Node)) return
    void fullscreen('auto')
  }
  if (touch.matches && !full.hidden && !document.fullscreenElement) document.addEventListener('touchend',firstTouch)
  async function fullscreen(mode:'auto'|'toggle'='toggle') {
    document.removeEventListener('touchend',firstTouch)
    if (full.hidden) return
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen({navigationUI:'hide'})
      else if (mode==='toggle') await document.exitFullscreen()
    } catch {
      if (mode==='toggle') notify('Schermo intero non disponibile.',3000)
    }
  }
  function showFullscreen() {
    const active=!!document.fullscreenElement
    const label=active?'Esci dallo schermo intero':'Schermo intero'
    full.innerHTML=svg(active?'small':'full')
    full.setAttribute('aria-label',label)
    full.title=label+' (F)'
  }
  showFullscreen()
  document.addEventListener('fullscreenchange',()=>{
    showFullscreen()
    noticeUntil=0
  })
  const here=()=>currentGame(flight,Number(slider.value),labels)
  let inPhotos=false
  function contribute() {
    cancelAnimationFrame(gliding)
    inPhotos=true
    if (!dialog.open) open('pause')
    openPhotos(here())
  }
  function backFromPhotos() {
    if (!inPhotos || (inApp && document.hidden)) return
    inPhotos=false
    if (appIos) forgetAppStart()
    dialog.close()
  }
  if (inApp) document.addEventListener('visibilitychange',backFromPhotos)
  else window.addEventListener('pageshow',backFromPhotos)
  el('contribute').onclick=contribute
  function open(page:Page) {
    destination++
    if (notice===loadingZone) noticeUntil=0
    input.clear()
    const heading={pause:flight.walker?'Passeggiata in pausa':'Volo in pausa',help:'Comandi',map:(touch.matches?'Tocca':'Clicca')+' dove vuoi andare',info:'Fonti e crediti',results:'Prestazioni in volo',report:'Segnala un problema'}
    text('title',heading[page])
    const body=el('content')
    current=page
    el('version').hidden=page!=='pause'
    dialog.classList.toggle('atlas',page==='map')
    dialog.classList.toggle('results',page==='results')
    dialog.classList.toggle('report',page==='report')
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
      action('camera','Fotografa qui',contribute,inApp?'Sito ↗':'')
      if (!inApp) action('report','Segnala un problema',()=>open('report'))
      action('home','Torna alla partenza',home,'R')
      action('map','Mappa e punti di partenza',()=>open('map'),'M')
      action('keys','Comandi',()=>open('help'),'?')
      action('speed','Prova prestazioni',measure,duration+' s')
      action('info','Fonti e crediti',()=>open('info'))
      if (inApp) action('info','Apri il sito',()=>window.open(publicSite,'_blank','noopener'))
      else action('info','Torna al sito',()=>location.assign('./index.html?sito'))
    } else if (page==='report') {
      const pose=flight.pose, walking=!!flight.walker
      showReport(body,{vista:poseView(pose),a_piedi:walking,luogo:locationName(pose,walking)},capture(),sending=>{ close.disabled=sending },()=>{
        if (dialog.classList.contains('report')) dialog.close()
        notify('Segnalazione ricevuta. Grazie!',3500)
      })
      close.focus({preventScroll:true})
    } else if (page==='results' && samples?.length) {
      showResults(body,samples,sizes,duration)
      action('speed','Ripeti la prova',measure)
    } else if (page==='map') {
      body.innerHTML='<div id="locate-status" role="status"></div>'+
        '<div id="areas"><button>Tutta Cosenza</button><button>Centro storico</button><button>Corso Mazzini</button><button>Città 2000 e via degli Stadi</button><button>Torre Alta e Vaglio Lise</button><button>Casali e cimitero</button><button>Rende</button></div>'+
        '<canvas id="atlas" aria-label="Mappa di Cosenza e Rende"></canvas><div id="destinations">'+
        '<div id="travel"><button>'+svg('drone')+'In volo</button><button>'+svg('walk')+'A piedi</button></div>'+
        '<div id="locations" aria-live="polite"></div>'+
        '<div id="point" role="group" aria-label="Indirizzo e coordinate"><small></small><button title="Copia l’indirizzo"><b></b>'+svg('copy')+'</button><button title="Copia le coordinate GPS"><b></b>'+svg('copy')+'</button></div></div>'+
        '<i id="spot" hidden></i>'
      for (const {nome} of extensions) {
        const button=document.createElement('button')
        button.textContent=nome
        body.querySelector('#areas')!.append(button)
      }
      const buttons=body.querySelectorAll<HTMLButtonElement>('#areas button')
      const travel=body.querySelectorAll<HTMLButtonElement>('#travel button')
      const atlas=el<HTMLCanvasElement>('atlas'), list=el('locations')
      actions=list
      const departures=new Map<string,()=>void>()
      const depart=(icon:string,name:string,cb:()=>void)=>{
        departures.set(name,cb)
        action(icon,name,cb,'↗')
      }
      const districts=[city,oldTown,corso,west,north,east,rende,...extensions.map(e=>e.area)]
      let pedestrian=!!flight.walker, selected=city
      const locate=el<HTMLButtonElement>('locate'), status=el('locate-status')
      let request=0
      locate.onclick=async()=>{
        const id=++request, choice=++destination
        locate.disabled=true
        status.textContent='Ricerca della posizione…'
        const {coords,error}=await devicePosition()
        if (id!==request || !dialog.open || !status.isConnected) return
        locate.disabled=false
        if (choice!==destination) return
        if (!coords) { status.textContent=error; return }
        const point=cityPosition(coords.latitude,coords.longitude)
        if (!point) { status.textContent='La posizione è fuori dall’area esplorabile di Cosenza.'; return }
        if (!await land({...point,heading:flight.pose.heading,pitch:0})) return
        const offset=Math.round(Math.hypot(flight.pose.x-point.x,flight.pose.z-point.z))
        const message=offset?'Punto libero a '+offset+' m':locationName(flight.pose,true)
        notify(message+' · Precisione ±'+Math.ceil(coords.accuracy)+' m',3500)
      }
      const [door,gps]=body.querySelectorAll<HTMLButtonElement>('#point button'), title=body.querySelector('#point small')!, spot=el('spot')
      let point={x:flight.pose.x,z:flight.pose.z}
      /** Address and coordinates of a point of the map, or of the player without one. */
      function describe(at?:{x:number,z:number}) {
        point=at??{x:flight.pose.x,z:flight.pose.z}
        title.textContent=at?'Punto sulla mappa':'Sei qui · tieni premuta la mappa per un altro punto'
        door.querySelector('b')!.textContent=book?book(point.x,point.z)??'Nessuna via vicina':'Ricerca della via…'
        door.disabled=!book?.(point.x,point.z)
        gps.querySelector('b')!.textContent=gpsLabel(point.x,point.z)
        spot.hidden=!at
      }
      void addresses().then(found=>{
        if (!door.isConnected) return
        if (found) describe(spot.hidden?undefined:point)
        else door.querySelector('b')!.textContent='Indirizzo non disponibile'
      })
      for (const button of [door,gps]) button.onclick=async()=>{
        const text=button.querySelector('b')!, value=text.textContent!
        try {
          await navigator.clipboard.writeText(value)
          text.textContent='Copiato'
        } catch { text.textContent='Copia non disponibile' }
        setTimeout(()=>{ if (/^Copia/.test(text.textContent!)) text.textContent=value },1300)
      }
      // The mouse reads the map as it moves, a finger while it stays down. A long press keeps the point, a short one goes there.
      let pressed=0, kept=false
      function read(e:PointerEvent) {
        const at=map.pick(atlas,selected,pedestrian,e)
        if (!contains(city,at.x,at.z)) { describe(); return }
        describe(at)
        const box=body.getBoundingClientRect()
        spot.style.left=e.clientX-box.x+'px'
        spot.style.top=e.clientY-box.y+'px'
      }
      atlas.onpointerdown=e=>{
        pressed=e.timeStamp
        kept=false
        if (e.pointerType!=='mouse') atlas.setPointerCapture(e.pointerId)
        read(e)
      }
      atlas.onpointermove=e=>{ if (e.buttons || e.pointerType==='mouse' && !kept) read(e) }
      atlas.onpointerleave=e=>{ if (e.pointerType==='mouse' && !kept) describe() }
      atlas.oncontextmenu=e=>e.preventDefault()
      function display(area:Area) {
        kept=false
        describe()
        destination++
        request++
        locate.disabled=false
        status.textContent=''
        selected=area
        travel.forEach((b,i)=>b.setAttribute('aria-pressed',String(pedestrian===(i===1))))
        const all=area===city, historic=all || area===oldTown, modernDistrict=all || area===corso
        districts.forEach((d,i)=>buttons[i].setAttribute('aria-pressed',String(d===area)))
        list.replaceChildren()
        list.scrollTop=0
        const width=area.width+120, depth=area.depth+120, scale=880/Math.max(width,depth)
        atlas.width=Math.round(width*scale)
        atlas.height=Math.round(depth*scale)
        map.draw(atlas,flight.pose,area,pedestrian)
        departures.clear()
        const districtVisits=[...(modernDistrict?corsoVisits:[]),...(all || area===west?westVisits:[]),...(all || area===north?northVisits:[]),...(all || area===east?eastVisits:[]),...(all || area===rende?rendeVisits:[])]
        const addedVisits=extensions.filter(e=>all || e.area===area).flatMap(e=>e.luoghi)
        if(pedestrian) {
          if(historic) for(const {at,name} of walkStops) depart('walk',name,()=>walkFrom(at))
          for(const {walk,name} of districtVisits) depart('walk',name,()=>land(walk))
          for (const {nome,x,z,walk} of addedVisits) depart('walk',nome,()=>{
            void land({x,z,heading:walk?.heading??flight.pose.heading,pitch:walk?.pitch??0})
          })
          return
        }
        if (historic) {
          for (const {t,name} of stops) depart('goto',name,()=>jump(t))
          for (const {pose,name} of visits) depart('goto',name,()=>jump(pose))
          action('goto','Panorama sulla città moderna',()=>jump(duration),'↗')
        }
        for (const {pose,name} of districtVisits) depart('goto',name,()=>jump(pose))
        for (const {nome,x,z,pose} of addedVisits) depart('goto',nome,()=>pose?jump(pose):flyOver(x,z))
      }
      atlas.onclick=e=>{
        kept=e.timeStamp-pressed>reading
        if (kept) return
        const {x,z,name}=map.pick(atlas,selected,pedestrian,e)
        destination++
        request++
        locate.disabled=false
        if (name) departures.get(name)!()
        else if (!contains(city,x,z)) status.textContent='Questo punto è fuori dall’area esplorabile.'
        else if (!pedestrian) flyOver(x,z)
        else void land({x,z,heading:flight.pose.heading,pitch:0})
      }
      districts.forEach((d,i)=>{ buttons[i].onclick=()=>display(d) })
      travel.forEach((b,i)=>b.onclick=()=>{pedestrian=i===1;display(selected)})
      display(selected)
    } else if (page==='help') {
      action('keys','Avvia il tutorial',()=>{
        if (samples) endMeasure()
        dialog.close()
        lesson.start()
      })
      body.insertAdjacentHTML('beforeend',touch.matches?touchHelp:help)
    } else {
      body.innerHTML=credits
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
  el('sun').onclick=()=>toggleHours()
  full.onclick=()=>fullscreen()
  el('stop-test').onclick=()=>{ input.clear(); endMeasure() }
  el('walk').onclick=changeMode
  el('home').onclick=home
  close.onclick=el('resume').onclick=()=>dialog.close()
  dialog.onclick=e=>{ if (e.target===dialog && !dialog.classList.contains('report')) dialog.close() }
  dialog.oncancel=e=>{ if (close.disabled) e.preventDefault() }
  dialog.onclose=()=>{
    if (dialog.open) return
    if (inPhotos) backFromPhotos()
    if (dialog.classList.contains('report')) el('content').replaceChildren()
    const focused=document.activeElement as HTMLElement|null
    focused?.blur()
  }
  document.addEventListener('pointerup',e=>{
    if ((e.target as Element).closest('button')) (document.activeElement as HTMLElement)?.blur()
  })
  window.addEventListener('keydown',e=>{
    if (rotate.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    if (dialog.open) {
      if (!dialog.classList.contains('report') && (e.code==='KeyP' || e.code==='KeyM' || e.key==='?')) dialog.close()
      return
    }
    if (e.code==='Escape' && !hours.hidden) { e.preventDefault(); toggleHours(false); return }
    if (e.code==='KeyO') toggleHours()
    if (e.code==='KeyP' || e.code==='Escape') { e.preventDefault(); open('pause') }
    if (e.key==='?') open('help')
    if (e.code==='KeyM') open('map')
    if (e.code==='KeyL' && !flight.walker) togglePins()
    if (e.code==='KeyR') home()
    if (e.code==='KeyT') changeMode()
    if (e.code==='KeyF') void fullscreen()
  })

  /** While the drone is seen from outside only the levers and one sentence are on show. */
  function introduce(active:boolean) {
    outside=active
    ui.classList.toggle('outside',active)
  }

  const pin = new THREE.Vector3()
  // What the labels must not run under: the small map and the card of the first commands.
  const panels=[el('mini'),el('coaching')]
  let taken:DOMRect[]=[]
  const measured=new ResizeObserver(()=>{ taken=panels.map(panel=>panel.getBoundingClientRect()).filter(r=>r.height>0) })
  for (const node of [ui,...panels]) measured.observe(node)
  function update(now:number,dt:number) {
    if (ui.hidden) return
    if (samples && flight.detour.turned) endMeasure()
    if (samples) {
      if (dt>0) {
        samples.push(dt*1000)
        const size=screen.width+' × '+screen.height
        sizes.set(size,(sizes.get(size)??0)+1)
      }
      if (flight.elapsed===null) {
        if (flight.completed) open('results')
        endMeasure()
      }
    }
    if (measuring!==!!samples || walking!==!!flight.walker) {
      measuring=!!samples
      walking=!!flight.walker
      ui.classList.toggle('measuring',measuring)
      ui.classList.toggle('walking',walking)
      text('mode',walking?'A piedi':measuring?'In prova':'Drone in volo')
      ui.querySelector('.brand use')!.setAttribute('href',walking?'#i-walk':'#i-drone')
      const button=el('walk'), goal=walking?'Passa in volo':'Passa a piedi'
      button.innerHTML=svg(walking?'drone':'walk')+'<span>'+(walking?'Vola':'A piedi')+'</span>'
      button.title=goal+' (T)'
      button.setAttribute('aria-label',goal)
      text('meter-title',walking?'Percorsi':'Quota')
      el('meter-icon').innerHTML='<use href="#i-'+(walking?'walk':'height')+'"/>'
      const stick=el('right-stick'), label=walking || measuring?'Guarda intorno':'Sali, scendi e gira'
      stick.querySelector('span')!.textContent=label
      stick.setAttribute('aria-label','Leva · '+label)
      stick.querySelector('use')!.setAttribute('href',walking || measuring?'#i-four':'#i-climb')
      el('resume').innerHTML=svg('play')+(walking?'Riprendi la passeggiata':'Riprendi il volo')
      el('route').hidden=!measuring
      lastMap=lastUpdate=-Infinity
    }
    // Screen readers speak a sentence that changes while it is on show.
    text('caption',outside?'Stai pilotando un drone sopra Cosenza':'')
    if (!rotate.open && !dialog.open && !outside) lesson.update(dt,!measuring,flight)
    const p=flight.pose
    if (!walking) {
      const horizonY=(1+Math.tan(p.pitch*rad)*camera.projectionMatrix.elements[5])*50
      reticle.hidden=horizonY<=0 || horizonY>=100
      if (!reticle.hidden) reticle.style.top=horizonY+'%'
    }
    if (labels) {
      const shown:[number,number,number][]=[]
      for (const {button,target,lift,distance,width,river} of marks) {
        if (walking) { button.hidden=true; continue }
        target.y=flight.floor(target.x,target.z)+lift
        pin.copy(target).project(camera)
        const x=(pin.x+1)*innerWidth/2, y=(1-pin.y)*innerHeight/2
        const d=camera.position.distanceTo(target), w=width*(innerWidth<740?.44:.51)
        button.hidden=pin.z>=1 || pin.z<=-1 || x<w+8 || x>innerWidth-w-8 || y<(innerWidth<620?180:142) ||
          y>innerHeight-(river?140:100) || d<(river?45:109) || d>1500 || (measuring && y<210 && Math.abs(x-innerWidth/2)<165+w) ||
          taken.some(r=>x-w<r.right+8 && x+w>r.left-8 && y>r.top && y-66<r.bottom) ||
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
    text('height',String(Math.round(flight.walker?.distance??(p.y-flight.floor(p.x,p.z)))))
    text('speed',String(Math.round(flight.speed*3.6)))
    text('notice',now<noticeUntil?notice:flight.warning)
    compass(p.heading)
    if (measuring && flight.elapsed!==null) {
      text('timer',elapsedTime(flight.elapsed)+' / '+elapsedTime(duration))
      el<HTMLProgressElement>('progress').value=flight.elapsed
    }
    if (now-lastMap<95) return
    lastMap=now
    text('location',locationName(p,walking))
    if (roomy.matches) {
      if (!asked) void addresses()
      text('address',book?.(p.x,p.z)??'')
    }
    map.draw(view,p,undefined,walking)
  }
  /** The new version opens where the player is now. */
  function offerUpdate(version:string) {
    const button=el('update')
    button.textContent='Nuova versione '+version+' · Aggiorna'
    button.hidden=false
    button.onclick=()=>updateTo(version,here())
  }
  /** The back gesture of the Android app. False when there is nothing to go back to, and the app leaves the screen. */
  function back() {
    if (ui.hidden || rotate.open || dialog.open && current==='pause') return false
    if (dialog.open) dialog.close()
    else if (!hours.hidden) toggleHours(false)
    else open('pause')
    return true
  }
  return { update, input, introduce, offerUpdate, back, say:notify, paused:()=>dialog.open }
}
