import { type Flight, neutral } from './flight.ts'
import { gameQuery } from './partita.ts'
import { boosted, lever } from './leve.ts'
import { clamp } from './numeri.ts'

export function controls(canvas:HTMLCanvasElement, flight:Flight, blocked:()=>boolean) {
  const keys=new Set<string>()
  const autoLean=gameQuery.get('inclina')!=='0'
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
    ring,knob:ring.querySelector('.knob') as HTMLElement,x:0,y:0,boost:false
  }))
  type Lever=typeof levers[number]
  const [left,right]=levers
  function release(l:Lever) {
    l.x=l.y=0
    l.boost=false
    l.knob.style.transform=''
    delete l.ring.dataset.active
    delete l.ring.dataset.boost
  }
  function move(l:Lever,e:PointerEvent) {
    const rect=l.ring.getBoundingClientRect(), travel=rect.width/2
    const x=(e.clientX-rect.x)/travel-1, y=(e.clientY-rect.y)/travel-1, distance=Math.hypot(x,y)
    l.x=x
    l.y=y
    // The knob stays inside the ring, even with the thumb beyond it.
    const shown=rect.width*.3/Math.max(1,distance)
    l.knob.style.transform='translate('+x*shown+'px,'+y*shown+'px)'
    if (l===left) {
      l.boost=boosted(distance,l.boost)
      l.ring.toggleAttribute('data-boost',l.boost)
    }
  }
  function grab(l:Lever,e:PointerEvent) {
    l.ring.dataset.active=String(e.pointerId)
    l.ring.setPointerCapture(e.pointerId)
    move(l,e)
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
    if (drag || blocked() || e.button!==0) return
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
  return { clear, read:()=>{
    if (blocked()) return neutral()
    // On foot and during the performance test the right lever looks around.
    const looking=!!flight.walker || flight.guided
    const move=lever(left.x+has('KeyD')-has('KeyA'),left.y+has('KeyS')-has('KeyW'))
    const aim=lever(right.x+has('ArrowRight')-has('ArrowLeft'),right.y+has('ArrowDown')-has('ArrowUp'),true)
    const altitude=looking?0:-aim.y
    return {
      forward:-move.y,
      right:move.x,
      climb:flight.walker?0:clamp(has('KeyE','Space')-has('KeyQ','KeyC')+altitude,-1,1),
      turn:aim.x,
      tilt:looking?-aim.y:0,
      boost:left.boost || !!has('ShiftLeft','ShiftRight'),
      lean:autoLean && altitude!==0,
      hold:!!drag
    }
  } }
}
