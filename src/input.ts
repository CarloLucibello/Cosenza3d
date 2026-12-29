import { type Flight, neutral } from './flight.ts'
import { clamp } from './geo.ts'
import { boosted, lever } from './leve.ts'

export function controls(canvas:HTMLCanvasElement, flight:Flight, blocked:()=>boolean) {
  const keys=new Set<string>()
  const autoLean=new URLSearchParams(location.search).get('inclina')!=='0'
  const codes='KeyW KeyS KeyA KeyD KeyQ KeyE ArrowLeft ArrowRight ArrowUp ArrowDown ShiftLeft ShiftRight Space KeyC'.split(' ')
  let drag:{id:number,x:number,y:number}|undefined
  window.addEventListener('keydown',e=>{
    if (e.altKey || e.ctrlKey || e.metaKey || blocked() || !codes.includes(e.code)) return
    if (e.code==='Space' && e.target instanceof HTMLButtonElement) return
    if (e.code.startsWith('Arrow') && e.target instanceof HTMLInputElement) return
    e.preventDefault()
    keys.add(e.code)
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))

  const levers=[...document.querySelectorAll<HTMLElement>('.stick')].map(ring=>({
    ring,knob:ring.querySelector('.knob') as HTMLElement,x:0,y:0,centerX:0,centerY:0,boost:false
  }))
  type Lever=typeof levers[number]
  const [left,right]=levers
  function release(l:Lever) {
    l.x=l.y=0
    l.boost=false
    l.ring.style.transform=l.knob.style.transform=''
    delete l.ring.dataset.active
    delete l.ring.dataset.boost
  }
  function move(l:Lever,e:PointerEvent) {
    const travel=l.ring.offsetWidth/2
    const x=(e.clientX-l.centerX)/travel, y=(e.clientY-l.centerY)/travel, distance=Math.hypot(x,y)
    Object.assign(l,lever(x,y,l===right))
    const shown=travel/Math.max(1,distance)
    l.knob.style.transform='translate('+x*shown+'px,'+y*shown+'px)'
    if (l===left) {
      l.boost=boosted(distance,l.boost)
      l.ring.toggleAttribute('data-boost',l.boost)
    }
  }
  // The centre goes under the thumb, with some room to pull back at the edge of the screen.
  function grab(l:Lever,e:PointerEvent) {
    const margin=36, rest=l.ring.getBoundingClientRect()
    l.centerX=clamp(e.clientX,margin,innerWidth-margin)
    l.centerY=clamp(e.clientY,margin,innerHeight-margin)
    l.ring.style.transform='translate('+(l.centerX-rest.x-rest.width/2)+'px,'+(l.centerY-rest.y-rest.height/2)+'px)'
    l.ring.dataset.active=String(e.pointerId)
    l.ring.setPointerCapture(e.pointerId)
    move(l,e)
  }
  // The lower corners of the scene belong to the levers, the rest to the gaze.
  function leverAt(e:PointerEvent) {
    if (e.pointerType!=='touch' || innerHeight-e.clientY>Math.min(260,innerHeight*.55)) return
    const side=Math.min(260,innerWidth*.28)
    const l=e.clientX<side?left:e.clientX>innerWidth-side?right:undefined
    return l && l.ring.offsetWidth && !l.ring.dataset.active?l:undefined
  }
  function clear() {
    keys.clear()
    drag=undefined
    levers.forEach(release)
  }
  window.addEventListener('blur',clear)
  for (const l of levers) {
    const {ring}=l, mine=(e:PointerEvent)=>ring.dataset.active===String(e.pointerId)
    ring.onpointerdown=e=>{ if (!ring.dataset.active && !blocked()) grab(l,e) }
    ring.onpointermove=e=>{ if (mine(e)) move(l,e) }
    ring.onlostpointercapture=ring.onpointercancel=ring.onpointerup=e=>{ if (mine(e)) release(l) }
  }
  // Without this a quick swipe starts a native fling, and the browser swallows the next tap.
  for (const target of [canvas,...levers.map(l=>l.ring)]) target.addEventListener('touchstart',e=>{ if (e.cancelable) e.preventDefault() },{passive:false})
  canvas.onpointerdown=e=>{
    if (blocked() || e.button!==0) return
    const l=leverAt(e)
    if (l) { grab(l,e); return }
    if (drag) return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}
  }
  canvas.onpointermove=e=>{
    if (blocked() || !drag || drag.id!==e.pointerId) return
    const scale=e.pointerType==='touch'?.21:.145
    flight.look((e.clientX-drag.x)*scale,(drag.y-e.clientY)*scale)
    drag.x=e.clientX
    drag.y=e.clientY
  }
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
    if (drag?.id===e.pointerId) drag=undefined
  }
  canvas.addEventListener('wheel',e=>{
    if (blocked() || e.ctrlKey) return
    e.preventDefault()
    flight.look(0,-e.deltaY*.052)
  },{passive:false})

  const has=(...k:string[])=>Number(k.some(key=>keys.has(key)))
  return { clear, read:()=> blocked() ? neutral() : ({
    forward:has('KeyW')-has('KeyS')-left.y,
    right:has('KeyD')-has('KeyA')+left.x,
    climb:flight.walker?0:has('KeyE','Space')-has('KeyQ','KeyC')-right.y,
    turn:has('ArrowRight')-has('ArrowLeft')+right.x,
    tilt:has('ArrowUp')-has('ArrowDown')-(flight.walker?right.y:0),
    boost:left.boost || !!has('ShiftLeft','ShiftRight'),
    lean:autoLean && right.y!==0
  }) }
}
