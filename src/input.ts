import { type Flight, neutral } from './flight.ts'

export function controls(canvas:HTMLCanvasElement, flight:Flight, blocked:()=>boolean) {
  const keys=new Set<string>()
  const pads=[{x:0,y:0},{x:0,y:0}]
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

  const sticks=[...document.querySelectorAll<HTMLElement>('.stick')]
  function clear() {
    keys.clear()
    drag=undefined
    sticks.forEach((s,i)=>{
      pads[i].x=pads[i].y=0
      ;(s.querySelector('.knob') as HTMLElement).style.transform=''
      delete s.dataset.active
    })
  }
  window.addEventListener('blur',clear)
  sticks.forEach((s,i)=>{
    const knob=s.querySelector('.knob') as HTMLElement
    function move(e:PointerEvent) {
      if (s.dataset.active!==String(e.pointerId)) return
      const rect=s.getBoundingClientRect(), r=rect.width*.31
      const x=e.clientX-rect.x-rect.width*.5, y=e.clientY-rect.y-rect.height*.5
      const m=Math.max(r,Math.hypot(x,y))
      pads[i].x=x/m
      pads[i].y=y/m
      knob.style.transform='translate('+x*r/m+'px,'+y*r/m+'px)'
    }
    s.onpointerdown=e=>{
      if (s.dataset.active || blocked()) return
      s.dataset.active=String(e.pointerId)
      s.setPointerCapture(e.pointerId)
      move(e)
    }
    s.onpointermove=move
    s.onlostpointercapture=s.onpointercancel=s.onpointerup=e=>{
      if (s.dataset.active===String(e.pointerId)) {
        delete s.dataset.active
        pads[i].x=pads[i].y=0
        knob.style.transform=''
      }
    }
  })
  // Without this a quick swipe starts a native fling, and the browser swallows the next tap.
  for (const target of [canvas,...sticks]) target.addEventListener('touchstart',e=>{ if (e.cancelable) e.preventDefault() },{passive:false})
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
  return { clear, read:()=> blocked() ? neutral() : ({
    forward:has('KeyW')-has('KeyS')-pads[0].y,
    right:has('KeyD')-has('KeyA')+pads[0].x,
    climb:flight.walker?0:has('KeyE','Space')-has('KeyQ','KeyC')-pads[1].y,
    turn:has('ArrowRight')-has('ArrowLeft')+pads[1].x,
    tilt:has('ArrowUp')-has('ArrowDown')-(flight.walker?pads[1].y:0),
    boost:!!has('ShiftLeft','ShiftRight')
  }) }
}
