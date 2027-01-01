import './mappa3d.css'
import { Vector3, type PerspectiveCamera } from 'three'
import { city, contains, extensions } from './areas.ts'
import { departure, type Flight, type Pose } from './flight.ts'
import { clamp } from './geo.ts'
import { el } from './hud.ts'
import { openAddresses } from './indirizzi.ts'
import { corsoVisits, eastVisits, northVisits, rendeVisits, stops, visits, westVisits } from './map.ts'
import { closest, closeUp, farthest, initial, move, overview, pointAt, type Pixel } from './vistaMappa.ts'

type Target = {x:number,z:number,name?:string,pose?:Pose}
type Place = Target & {name:string,short?:string}
type Detail = Target & {pose:Pose}

const historic:Place[]=[
  {...stops[0],pose:departure},
  {...stops[1],pose:{x:82,y:260,z:28,heading:138,pitch:1}},
  {...stops[2],short:'Castello',pose:{x:-18,y:416,z:436,heading:326,pitch:-16}},
  ...visits,
]
const bridge={name:'Ponte di Calatrava',x:100,z:-987,pose:{x:20,y:266,z:-1130,heading:150,pitch:2}}
const views=new Map<string,Pose>([
  ['Campus UniCal',{x:-2830,y:267,z:-7315,heading:352,pitch:-15}],
  ['Donnici Superiore',{x:4008,y:609,z:4636,heading:200,pitch:-29}],
])
const groups:[string,Place[]][]=[
  ['Centro storico',historic],
  ['Città nuova',[...corsoVisits,bridge]],
  ['Cosenza ovest',westVisits],['Cosenza nord',northVisits],['Casali e cimitero',eastVisits],['Rende',rendeVisits],
  ...extensions.map(({nome,luoghi}):[string,Place[]]=>[nome,luoghi.map(({nome:name,x,z})=>({name,x,z,pose:views.get(name)}))]),
]

export function map3d(flight:Flight,camera:PerspectiveCamera,locate:(file:string)=>string) {
  const ui=el('map3d'), surface=el('map-surface'), back=el('map-back')
  const list=el('map-list'), places=el<HTMLDialogElement>('map-places')
  const closer=el<HTMLButtonElement>('map-in'), farther=el<HTMLButtonElement>('map-out')
  const pointers=new Map<number,Pixel>()
  let centre=initial, detail:Detail|undefined, zoom=1, dirty=true, changed=-Infinity, returning=false
  let previous:HTMLElement=list

  function frame() { return {width:innerWidth,height:innerHeight,fov:camera.fov} }
  function refresh() {
    const portrait=innerWidth<innerHeight
    camera.fov=detail?(portrait?80:59)/zoom:portrait?59:48
    camera.updateProjectionMatrix()
    if (!detail) flight.reset(overview(centre,flight.floor))
    closer.disabled=detail?zoom>=2.5:centre.distance<=closest
    farther.disabled=detail?zoom<=1:centre.distance>=farthest
    dirty=true
  }
  function clear() { pointers.clear() }
  function show(view?:Detail) {
    clear()
    detail=view
    zoom=1
    returning=false
    changed=performance.now()
    el('map-overview').hidden=!!view
    el('map-detail').hidden=!view
    el('map-name').textContent=view?.name??'Vista da vicino'
    surface.classList.toggle('detail',!!view)
    if (view) {
      flight.reset(view.pose,'centro',0)
      if (!view.name) void openAddresses(locate).then(book=>{
        const address=book(view.x,view.z)
        if (detail===view && address) el('map-name').textContent='Vicino a '+address
      }).catch(()=>{})
      back.focus({preventScroll:true})
    }
    refresh()
  }
  function see(place:Target,from:HTMLElement) {
    previous=from
    const view={...place,pose:place.pose??closeUp(place,flight,!!place.name)}
    history.pushState({detail:view,centre},'')
    show(view)
  }
  window.addEventListener('popstate',event=>{
    show(event.state?.detail)
    if (!detail && !ui.hidden) previous.focus({preventScroll:true})
  })
  function goBack() {
    if (places.open) places.close()
    else if (!detail) return false
    else if (!returning) {
      returning=true
      history.back()
    }
    return true
  }
  // The second tap of a double tap falls on what has just appeared under the finger.
  const hasty=(e:Event)=>e.timeStamp-changed<400
  ui.addEventListener('click',e=>{
    if (!hasty(e)) return
    e.preventDefault()
    e.stopPropagation()
  },true)
  back.onclick=goBack
  list.onclick=()=>places.showModal()
  el('map-close').onclick=()=>places.close()
  places.onclick=e=>{ if (e.target===places) places.close() }
  function reset() { centre=initial; refresh() }
  el('map-centre').onclick=reset

  const pins:{pin:HTMLButtonElement,place:Place}[]=[]
  for (const [area,items] of groups) {
    const section=document.createElement('section'), title=document.createElement('h3')
    title.textContent=area
    section.append(title)
    for (const item of items) {
      const pin=document.createElement('button'), choice=document.createElement('button')
      choice.textContent=item.name
      pin.textContent=item.short??item.name
      pins.push({pin,place:item})
      surface.append(pin)
      section.append(choice)
      pin.onclick=()=>see(item,pin)
      choice.onclick=()=>{
        places.close()
        centre={x:item.x,z:item.z,distance:520}
        see(item,list)
      }
    }
    places.append(section)
  }

  const point=new Vector3()
  function update() {
    if (!dirty || detail || ui.hidden) return
    dirty=false
    const taken=[list,el('map-centre'),el('map-zoom'),el('map-hint'),el('map-home'),el('map-credits')]
      .map(node=>node.getBoundingClientRect())
    // Give the place picked from the list first use of its room on a crowded map.
    const labels=pins.map(({pin,place})=>({pin,place,w:pin.offsetWidth,h:pin.offsetHeight+18}))
    const first=labels.findIndex(({place})=>place.x===centre.x && place.z===centre.z)
    if (first>0) labels.unshift(...labels.splice(first,1))
    for (const {pin,place,w,h} of labels) {
      const {x,z}=place
      point.set(x,flight.floor(x,z)+6,z).project(camera)
      const left=Math.round((point.x+1)*innerWidth/2-w/2), top=Math.round((1-point.y)*innerHeight/2-h)
      const box=new DOMRect(left,top,w,h)
      const hide=Math.abs(point.z)>1 || left<8 || box.right>innerWidth-8 || top<8 || box.bottom>innerHeight-8 ||
        taken.some(r=>left<r.right+8 && box.right>r.left-8 && top<r.bottom+8 && box.bottom>r.top-8)
      pin.style.visibility=hide?'hidden':'visible'
      if (hide) continue
      pin.style.transform='translate('+left+'px,'+top+'px)'
      taken.push(box)
    }
  }
  document.fonts.ready.then(()=>{ dirty=true })

  function drag(from:Pixel,to:Pixel,factor=1) {
    el('map-hint').hidden=true
    if (detail) {
      flight.look((from.x-to.x)*.2/zoom,(to.y-from.y)*.2/zoom)
      zoom=clamp(zoom/factor,1,2.5)
    } else centre=move(centre,frame(),from,to,factor)
    refresh()
  }
  function scale(factor:number,at={x:innerWidth/2,y:innerHeight/2}) { drag(at,at,factor) }
  closer.onclick=()=>scale(1/1.5)
  farther.onclick=()=>scale(1.5)
  surface.onwheel=e=>{
    if (e.ctrlKey) return
    e.preventDefault()
    scale(Math.exp(clamp(e.deltaY*(e.deltaMode ? .04 : .002),-.45,.45)),e)
  }

  let tap:HTMLElement|null=null
  function gesture() {
    const [a,b]=pointers.values()
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,size:Math.max(20,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,size:1}
  }
  // Without this a quick swipe starts a native fling, and the browser swallows the next tap.
  surface.addEventListener('touchstart',e=>{ if (e.cancelable) e.preventDefault() },{passive:false})
  // A tap then sends no mouse events, and :focus-visible takes it for the keyboard.
  ui.addEventListener('pointerdown',()=>ui.classList.add('pointer'),true)
  window.addEventListener('keydown',()=>ui.classList.remove('pointer'),true)
  surface.onpointerdown=e=>{
    if (e.button!==0 || pointers.size>=2) return
    tap=pointers.size?null:e.target as HTMLElement
    surface.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  }
  surface.onpointermove=e=>{
    if (!pointers.has(e.pointerId)) return
    const from=gesture()
    if (tap && Math.hypot(e.clientX-from.x,e.clientY-from.y)<7) return
    tap=null
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    const to=gesture()
    drag(from,to,from.size/to.size)
  }
  surface.onlostpointercapture=surface.onpointercancel=e=>{ pointers.delete(e.pointerId); tap=null }
  surface.onpointerup=e=>{
    if (!pointers.delete(e.pointerId) || !tap || detail || hasty(e)) return
    if (tap instanceof HTMLButtonElement) tap.click()
    else {
      const point=pointAt(flight.pose,frame(),e,(x,z)=>Math.max(flight.floor(x,z),flight.obstacle(x,z)))
      if (contains(city,point.x,point.z)) see(point,list)
      else say('Fuori dall’area esplorabile',2500)
    }
    tap=null
  }
  window.addEventListener('blur',clear)
  window.addEventListener('resize',()=>{ clear(); refresh() })
  window.addEventListener('keydown',e=>{
    if (ui.hidden || places.open || e.altKey || e.ctrlKey || e.metaKey) return
    const x=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
    const y=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')
    if (x || y) {
      const at={x:innerWidth/2,y:innerHeight/2}
      drag(at,{x:at.x-x*65,y:at.y-y*65})
    } else if (e.key==='+' || e.key==='=') scale(1/1.5)
    else if (e.key==='-') scale(1.5)
    else if (e.key==='Escape' && detail && !e.repeat) goBack()
    else if (e.key==='Home' && !detail) reset()
    else return
    e.preventDefault()
  })

  let timeout=0
  function say(message:string,ms:number) {
    clearTimeout(timeout)
    el('map-status').textContent=message
    timeout=window.setTimeout(()=>{ el('map-status').textContent='' },ms)
  }

  centre=history.state?.centre??initial
  show(history.state?.detail)
  return {update,input:{clear},back:goBack,say,paused:()=>places.open,seen:()=>detail?.pose??centre}
}
