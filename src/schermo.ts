import { inApp } from './app.ts'

type Choices={touch:boolean,busy:(at:Element)=>boolean,refused:()=>void,changed:()=>void}

/** A button to enter and leave fullscreen. On a touch screen the first touch elsewhere enters it too, unless `busy`. */
export function fullscreenButton(button:HTMLButtonElement,{touch,busy,refused,changed}:Choices) {
  // This media query also matches when the site has already asked for fullscreen, and then the button is needed to leave it.
  const installed=!document.fullscreenElement && matchMedia('(display-mode: fullscreen)').matches
  button.hidden=inApp || !document.fullscreenEnabled || touch && installed
  function firstTouch(e:TouchEvent) {
    const at=e.target as Element
    if (!e.touches.length && !button.contains(at) && !busy(at)) void change('auto')
  }
  function wait() {
    if (touch && !button.hidden && !document.fullscreenElement) document.addEventListener('touchend',firstTouch)
  }
  wait()
  // Coming back from another page the browser may show this one as it was, but no longer fullscreen.
  let left=false
  window.addEventListener('pagehide',()=>{ left=!!document.fullscreenElement })
  window.addEventListener('pageshow',e=>{ if (e.persisted && left) wait() })
  async function change(mode:'auto'|'toggle'='toggle') {
    document.removeEventListener('touchend',firstTouch)
    if (button.hidden) return
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen({navigationUI:'hide'})
      else if (mode==='toggle') await document.exitFullscreen()
    } catch {
      if (mode==='toggle') refused()
    }
  }
  function show() {
    const active=!!document.fullscreenElement, label=active?'Esci dallo schermo intero':'Schermo intero'
    button.querySelector('use')!.setAttribute('href',active?'#i-small':'#i-full')
    button.setAttribute('aria-label',label)
    button.title=label+' (F)'
  }
  button.onclick=()=>void change()
  show()
  document.addEventListener('fullscreenchange',()=>{
    show()
    changed()
  })
  return ()=>void change()
}
