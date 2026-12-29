type Mode='volo'|'piedi'

const movement=[
  ['W','Avanti','S','Indietro'],
  ['A','A sinistra','D','A destra'],
  ['E','Sali','Q','Scendi'],
]
const mouseLook='Per guardarti intorno, tieni premuto il tasto sinistro del mouse e trascina sulla scena.'
const leftLever='Spingi la <b>leva sinistra</b> nella direzione in cui vuoi andare.'
const touchLook='Trascina un dito sul paesaggio per guardarti intorno.'
const steps=[
  {
    title:'Muoviti',
    mouse:'Tieni premuto <kbd>W</kbd> per avanzare. Prova <kbd>S</kbd> per indietreggiare e <kbd>A</kbd> o <kbd>D</kbd> per spostarti di lato.',
    touch:'Spingi la leva sinistra in avanti, poi prova a spostarla di lato. Lasciala per fermarti.',
  },
  {
    title:'Guardati intorno',
    mouse:'Tieni premuto il tasto sinistro del mouse e trascina sulla scena. Puoi usare anche le frecce della tastiera.',
    touch:touchLook,
  },
  {
    title:'Sali e scendi',
    mouse:'Tieni premuto <kbd>E</kbd> per prendere quota, poi <kbd>Q</kbd> per scendere.',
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
  let mode:Mode|undefined, overview=false, step:number|null=null, remaining=0

  const count=()=>mode==='piedi'?2:3
  function show() {
    card.hidden=!overview && step===null
    shortcut.hidden=remaining<=0
    next.hidden=step===null
    close.setAttribute('aria-label',step===null?'Chiudi istruzioni':'Chiudi tutorial')
    if (step!==null) {
      const lesson=steps[step]
      title.textContent=(step+1)+'/'+count()+' · '+lesson.title
      body.innerHTML='<p>'+(touch.matches?lesson.touch:lesson.mouse)+'</p>'
      next.textContent=step===count()-1?'Fine':'Avanti'
    } else if (overview) {
      title.textContent=mode==='piedi'?'Primi comandi a piedi':'Primi comandi in volo'
      if (touch.matches) {
        const rightLever=mode==='piedi'?'Muovi la <b>leva destra</b> per guardarti intorno.':
          'Spingi la <b>leva destra</b> di lato per girare, in alto per salire e in basso per scendere.'
        body.innerHTML='<p>'+leftLever+'</p><p>'+rightLever+'</p>'
      } else {
        const keys=mode==='piedi'?movement.slice(0,2):movement
        body.innerHTML=keys.map(([a,first,b,second])=>
          '<p class="tip-pair"><span><kbd>'+a+'</kbd> '+first+'</span><span><kbd>'+b+'</kbd> '+second+'</span></p>',
        ).join('')+'<p>'+mouseLook+'</p>'
      }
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

  function update(dt:number,available:boolean) {
    if (!available) return
    enter()
    if (remaining<=0 || shortcut.matches(':focus-visible')) return
    remaining-=dt
    if (remaining<=0) shortcut.hidden=true
  }
  return { start,update }
}
