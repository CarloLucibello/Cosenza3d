import type { Flight } from './flight.ts'

type Mode='volo'|'piedi'

const keys=(names:string)=>[...names].map(k=>'<kbd>'+k+'</kbd>').join('')
const move='<p><span class="keys cross">'+keys('WASD')+'</span>Muoviti</p>'
const arrows='<span class="keys cross">'+keys('↑←↓→')+'</span>'
const look='<p><span class="keys"><svg aria-hidden="true"><use href="#i-mouse"/></svg></span>Trascina per guardare</p>'
const touchLook='Trascina un dito sul paesaggio per guardarti intorno.'
const steps=[
  {
    title:'Muoviti',
    mouse:'Tieni premuto <kbd>W</kbd> per avanzare. Prova <kbd>S</kbd> per indietreggiare e <kbd>A</kbd> o <kbd>D</kbd> per spostarti di lato.',
    touch:'Spingi la leva sinistra in avanti, poi prova a spostarla di lato. Lasciala per fermarti.',
  },
  {
    title:'Guardati intorno',
    mouse:'Gira con <kbd>←</kbd> e <kbd>→</kbd>. Per inclinare la vista, trascina sulla scena o usa la rotella.',
    walking:'Usa <kbd>←</kbd> e <kbd>→</kbd> per girare, <kbd>↑</kbd> e <kbd>↓</kbd> per guardare in alto e in basso. Puoi anche trascinare sulla scena.',
    touch:touchLook,
  },
  {
    title:'Sali e scendi',
    mouse:'Tieni premuto <kbd>↑</kbd> per prendere quota, poi <kbd>↓</kbd> per scendere. Puoi salire o scendere anche mentre giri.',
    touch:'Spingi la leva destra in alto per prendere quota, poi in basso per scendere. Di lato, la stessa leva fa girare il drone.',
  },
]

export function tutorial(walking:()=>boolean,touch:MediaQueryList) {
  const card=document.getElementById('control-tip')!
  const title=document.getElementById('tip-title')!
  const body=document.getElementById('tip-body')!
  const close=document.getElementById('tip-close') as HTMLButtonElement
  const shortcut=document.getElementById('tutorial-start') as HTMLButtonElement
  const next=document.getElementById('tutorial-next') as HTMLButtonElement
  const seen=new Set<Mode>()
  const levers=document.querySelectorAll('.stick')
  let mode:Mode|undefined, overview=false, step:number|null=null, remaining=0
  // Seconds of each command that the player still has to try, moving and then turning or climbing.
  let untried=[0,0], heading=0, pitch=0, height=0

  const count=()=>mode==='piedi'?2:3
  function show() {
    card.hidden=!overview && step===null
    shortcut.hidden=remaining<=0
    next.hidden=step===null
    body.className=overview && !touch.matches?'diagram':''
    levers.forEach((lever,i)=>lever.classList.toggle('demo',overview && untried[i]>0))
    close.setAttribute('aria-label',step===null?'Chiudi istruzioni':'Chiudi tutorial')
    if (step!==null) {
      const lesson=steps[step]
      title.textContent=(step+1)+'/'+count()+' · '+lesson.title
      body.innerHTML='<p>'+(touch.matches?lesson.touch:mode==='piedi' && lesson.walking?lesson.walking:lesson.mouse)+'</p>'
      next.textContent=step===count()-1?'Fine':'Avanti'
    } else if (overview) {
      title.textContent=mode==='piedi'?'Ora sei a piedi':'Sei ai comandi del drone'
      body.innerHTML=touch.matches?
        '<p><b>Leva sinistra</b> per muoverti.</p><p><b>Leva destra</b> per '+(mode==='piedi'?'guardarti intorno':'salire, scendere e girare')+'.</p>':
        move+'<p>'+arrows+(mode==='piedi'?'Guardati intorno':'Sali, scendi e gira')+'</p>'+look
    }
  }
  function enter() {
    const current=walking()?'piedi':'volo'
    if (current===mode) return
    mode=current
    step=null
    const key='cosenza3d-primi-comandi-'+mode
    overview=!seen.has(mode)
    if (overview) {
      seen.add(mode)
      try {
        overview=localStorage.getItem(key)===null
        if (overview) localStorage.setItem(key,'1')
      } catch {}
    }
    remaining=overview?12:0
    untried=overview?[2,1]:[0,0]
    show()
  }
  function start() {
    enter()
    overview=false
    remaining=0
    step=0
    show()
  }
  function dismiss() {
    overview=false
    step=null
    show()
  }
  shortcut.onclick=start
  close.onclick=dismiss
  next.onclick=()=>{
    if (step===null) return
    if (step===count()-1) dismiss()
    else { step++; show() }
  }
  touch.addEventListener('change',show)

  /** The first card leaves by itself once both hands know what they do. */
  function practise(dt:number,{pose,speed}:Flight) {
    const moved=speed>3, turned=Math.abs(pose.heading-heading)+Math.abs(pose.pitch-pitch)>.02 || Math.abs(pose.y-height)>.02 && !walking()
    heading=pose.heading
    pitch=pose.pitch
    height=pose.y
    if (!overview) return
    const before=untried.map(s=>s>0)
    if (moved) untried[0]-=dt
    if (turned) untried[1]-=dt
    if (untried.every(s=>s<=0)) dismiss()
    else if (untried.some((s,i)=>s>0!==before[i])) show()
  }

  function update(dt:number,available:boolean,flight:Flight) {
    if (!available) return
    enter()
    practise(dt,flight)
    if (remaining<=0 || shortcut.matches(':focus-visible')) return
    remaining-=dt
    if (remaining<=0) shortcut.hidden=true
  }
  return { start,update }
}
