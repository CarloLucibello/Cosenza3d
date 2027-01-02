import './mappa3d.css'
import { Vector3, type PerspectiveCamera } from 'three'
import { city, contains, extensions } from './areas.ts'
import { departure, insideArea, type Flight, type Pose } from './flight.ts'
import { clamp, rad, smooth, type Ground } from './geo.ts'
import { mapGuide, mapTutorial, type Gesture } from './guidaMappa.ts'
import { el } from './hud.ts'
import { openAddresses } from './indirizzi.ts'
import { corsoVisits, eastVisits, locationName, northVisits, rendeVisits, stops, visits, westVisits } from './map.ts'
import { currentMap, gameQuery, openPhotos } from './partita.ts'
import { fullscreenButton } from './schermo.ts'
import { readCamera } from './site/links.ts'
import { beyond, facing, focus, highest, journey, lift, nearest, orbit, pan, resting, retract, sees, shallowest, start, touched, within, wrap, zoom, type Pixel, type Spot } from './vistaMappa.ts'

type Target = {x:number,z:number,name?:string,pose?:Pose}
type Place = Target & {name:string,short?:string}
/** What the history of the browser keeps: the view, and for one from nearby the place it was opened for. */
type View = {pose:Pose,place?:Target & {pose:Pose}}
type Turn = {from:Pose,at:Spot,yaw:number,tilt:number}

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

const surroundings=({x,z}:Target,floor:Ground)=>facing({x,y:floor(x,z),z},400)

export function mapOpening(floor:Ground) {
  const saved=(history.state as Partial<View>|null)?.pose
  if (saved) return saved
  // The view that was left for the page of the photos.
  const camera=readCamera(gameQuery)
  if (camera) return within({...camera,pitch:clamp(camera.pitch,-90,35)},floor)
  const name=gameQuery.get('mappa3d')
  const place=name && groups.flatMap(([,items])=>items).find(item=>item.name===name)
  return place?surroundings(place,floor):start(floor)
}

/** Metres over the ground under which the view is that of a place, and over which it is that of the map again. */
const entering=100, leavingAt=350

export function map3d(flight:Flight,camera:PerspectiveCamera,locate:(file:string)=>string,
  territory:{readyAt:(x:number,z:number,radius:number)=>boolean, prepareAt:(x:number,z:number,radius:number)=>Promise<void>}) {
  const ui=el('map3d'), surface=el('map-surface'), back=el('map-back'), dial=el('map-turn'), needle=el('map-needle'), hint=el('map-hint'), title=el('map-name')
  const list=el('map-list'), places=el<HTMLDialogElement>('map-places'), guide=el<HTMLDialogElement>('map-guide')
  const touch=matchMedia('(pointer:coarse)').matches
  const closer=el<HTMLButtonElement>('map-in'), farther=el<HTMLButtonElement>('map-out')
  const still=matchMedia('(prefers-reduced-motion: reduce)'), address=location.pathname
  // Outside the city the ground is as high as at its nearest point.
  const floor:Ground=(x,z)=>flight.floor(...insideArea(city,x,z))
  const top:Ground=(x,z)=>Math.max(floor(x,z),flight.obstacle(x,z))
  /** Lowest altitude of the camera, as for the drone. */
  const clear:Ground=(x,z)=>Math.max(floor(x,z)+2.5,flight.obstacle(x,z)+1.5)
  const height=(eye:Pose)=>eye.y-floor(eye.x,eye.z)
  const frame=()=>({width:innerWidth,height:innerHeight,fov:camera.fov})
  const middle=()=>({x:innerWidth/2,y:innerHeight/2})

  // The commands move `goal`. The camera follows it, and passes over what is in the way.
  let goal:Pose={...flight.pose}, held:(Spot & {sky?:boolean})|undefined, turn:Turn|undefined, trip:{at:(s:number)=>Pose,seconds:number,time:number}|undefined
  let glide:Pixel|undefined, dirty=true, moving=true
  let place:View['place'], changed=-Infinity, switched=-Infinity, returning=false, leaving=false, returnTo:Pose|undefined
  let previous:HTMLElement=list
  let destination=0

  function lifted() {
    let y=clear(goal.x,goal.z)
    // On a journey it starts to rise before the house.
    if (trip) for (const later of [.05,.1,.15]) {
      const next=trip.at(smooth(trip.time/trip.seconds+later)), least=clear(next.x,next.z)
      if (next.y<least) y=Math.max(y,least)
    }
    return lift(goal,y)
  }
  function halt() {
    destination++
    flight.pose.heading=wrap(flight.pose.heading)
    trip=turn=glide=held=undefined
    goal={...flight.pose}
  }
  function grab(pixel:Pixel) {
    halt()
    hold(goal,pixel)
  }
  function hold(eye:Pose,pixel:Pixel) {
    // Far away along a street, or in the sky, there is nothing to hold.
    held=touched(eye,frame(),pixel,top,Math.max(120,6*height(eye)))
    // Towards the sky one goes ahead, not up.
    if (held.sky && held.y>eye.y) held={x:eye.x+(held.x-eye.x)/3,y:eye.y,z:eye.z+(held.z-eye.z)/3,sky:true}
  }
  /** To slide, a camera that is passing over a house goes on from there, and comes down on the other side. */
  function grabToSlide(pixel:Pixel) {
    const {y,pitch}=goal, over=!trip && lifted()!==goal
    grab(pixel)
    if (over) goal={...goal,y,pitch}
  }
  function slide(from:Pixel,to:Pixel) {
    // Over a roof what is held may be very close, and the way across it very long.
    const eye=lifted(), {x,z}=pan(eye,frame(),from,to,held!,eye===goal?undefined:20)
    // Low over the ground the camera follows its slopes, from high up it keeps its altitude.
    const y=goal.y+clamp((300-height(goal))/250)*(floor(x,z)-floor(goal.x,goal.z))
    goal=within({...goal,x,y,z},floor)
  }
  function scale(factor:number) {
    goal=within(zoom(goal,held!,factor),floor)
  }
  /** The camera goes around what is in the middle of the view. In a street, or if that is the sky, it turns where it is. */
  function pivot() {
    grab(middle())
    const at=height(goal)<15 || held!.sky?goal:held!
    held=undefined
    return at
  }
  function startTurn() {
    const at=pivot()
    turn={from:goal,at,yaw:0,tilt:0}
  }
  /** The view turns to the side of the drag, and up towards the horizon. */
  function turnBy(x:number,y:number) {
    const {from,at}=turn!
    turn!.yaw+=x*.25
    const away=Math.hypot(from.x-at.x,from.y-at.y,from.z-at.z)
    turn!.tilt=clamp(turn!.tilt-y*.2,-90-from.pitch,Math.max(0,shallowest(away)-from.pitch))
    goal=within(retract(orbit(from,at,turn!.yaw,turn!.tilt),at,clear),floor)
  }
  /** Thirty degrees to a side, or fifteen up or down. */
  function step(x:number,y:number) {
    if (!goesOn() || !turn) startTurn()
    turnBy(x*120,y*75)
    advise('turn')
  }

  let latest=-Infinity, where:Pixel|undefined, outwards=false
  /** Whether a command of the wheel, a button or a key goes on with the one before. */
  function goesOn(at?:Pixel) {
    const now=performance.now(), same=now-latest<400 && (!at || !where || Math.hypot(at.x-where.x,at.y-where.y)<3)
    latest=now
    where=at
    return same
  }
  function zoomAt(factor:number,at=middle()) {
    const away=factor>1
    if (!goesOn(at) || !held || away!==outwards) {
      grab(at)
      // Away from a wall close by, the first steps are not too short.
      if (away) held=beyond(goal,held!,40)
    }
    outwards=away
    scale(factor)
    advise('zoom')
  }

  function travel(to:Pose) {
    halt()
    flight.airspace.approach?.(to.x,to.z)
    trip={...journey(goal,to,floor),time:0}
  }
  function north() {
    const at=pivot(), from=goal, yaw=-from.heading, tilt=Math.abs(yaw)<1?(at===from?0:resting)-from.pitch:0
    trip={at:s=>within(retract(orbit(from,at,s*yaw,s*tilt),at,clear),floor),seconds:.5+Math.abs(yaw)/200,time:0}
  }

  /** From high up the view is that of the map, from nearby that of a place. Without `tapped` it changes because of where the camera has got to. */
  function show(view:View['place'],tapped=true) {
    place=view
    returning=false
    if (tapped) changed=performance.now()
    else switched=performance.now()
    el('map-overview').hidden=!!place
    el('map-detail').hidden=!place
    if (place) {
      name(place.name??locationName(place.pose))
      if (tapped) back.focus({preventScroll:true})
    }
    dirty=true
  }
  function name(text:string) {
    if (title.textContent===text) return
    title.textContent=text
    dirty=true
  }
  /** What is in the middle of the view. */
  const ahead=(eye=flight.pose)=>touched(eye,frame(),middle(),top,Math.max(30,3*height(eye)))
  /** The place that was chosen by name, as long as it is near and ahead. */
  function named(eye=flight.pose) {
    if (!place?.name) return
    const {x,z,pose}=place, away=Math.hypot(x-eye.x,z-eye.z), aside=wrap(Math.atan2(x-eye.x,eye.z-z)/rad-eye.heading)
    return away<Math.max(60,3*height(eye),1.3*Math.hypot(x-pose.x,z-pose.z)) && (away<30 || Math.abs(aside)<60)?place:undefined
  }
  /** The name of the place, or the address of what is in view. */
  function label(view:Spot) {
    const here=place!, eye=flight.pose, known=named()?.name
    if (known) return name(known)
    void openAddresses(locate).then(book=>{
      if (place!==here || moving) return
      const address=book(view.x,view.z)
      name(address?'Vicino a '+address:locationName({...eye,...view}))
    }).catch(()=>{})
  }

  /** The view of a point from half of the way or nearer, and not through a house. In a street, a tap on the ground leads there. */
  function approach({x,z}:Target,at?:Spot):Pose {
    const spot=at ?? {x,y:top(x,z),z}, eye=flight.pose, {heading,pitch}=eye
    if (at && height(eye)<15 && top(x,z)<floor(x,z)+2) {
      // Two metres short of it, because there may be a wall behind.
      const short=Math.min(1,2/Math.hypot(x-eye.x,z-eye.z)), u=x+short*(eye.x-x), v=z+short*(eye.z-z)
      return within({...eye,x:u,y:top(u,v)+clamp(height(eye),2.5,4),z:v,pitch:Math.max(pitch,-12)},floor)
    }
    const far=at?Math.hypot(x-eye.x,at.y-eye.y,z-eye.z):0, away=at?Math.min(far,clamp(far/2,nearest,70)):110
    const views=[Math.max(at?-35:-40,at?pitch:-90),-45,-55,-65,-75].map(p=>within(facing(spot,away,heading,p),floor))
    return views.find(eye=>sees(eye,spot,top)) ?? views.at(-1)!
  }
  async function see(target:Target,from:HTMLElement) {
    const {x,z}=target
    if (!territory.readyAt(x,z,110)) {
      halt()
      const request=destination
      say('Caricamento della zona…',4000)
      try { await territory.prepareAt(x,z,110) }
      catch {
        if (request===destination) say('Zona non disponibile · Riprova',3500)
        return
      }
      if (request!==destination) return
      say('',0)
    }
    previous=from
    const pose=target.pose??approach(target), view:View={pose,place:{...target,pose}}
    if (place) history.replaceState(view,'')
    else {
      // On the way down the last view of the map is the one to go back to.
      const from=trip?trip.at(1):goal
      if (height(from)>=entering) history.replaceState({pose:from},'')
      history.pushState(view,'')
    }
    show(view.place)
    travel(pose)
    advise()
  }
  window.addEventListener('popstate',({state})=>{
    if (location.pathname!==address) return
    const view=state as View|null, pose=!view?.place && returnTo || view?.pose || start(floor), stay=leaving && !view?.place
    returnTo=undefined
    leaving=false
    dialogs.forEach(dialog=>dialog.close())
    show(view?.place,!stay)
    if (stay) { moving=true; return }
    travel(pose)
    if (!place && !ui.hidden) previous.focus({preventScroll:true})
  })
  const dialogs=[places,guide], covered=()=>dialogs.some(dialog=>dialog.open)
  function goBack() {
    if (covered()) dialogs.forEach(dialog=>dialog.close())
    else if (!place) return false
    else if (!returning) {
      returning=true
      history.back()
    }
    return true
  }
  // The second tap of a double tap falls on what has just appeared under the finger.
  const hasty=(e:Event)=>e.timeStamp-changed<400
  ui.addEventListener('click',e=>{
    // The way back and the home page take each other's place also when the camera comes near or goes far by itself.
    if (!hasty(e) && !(e.timeStamp-switched<600 && (e.target as Element).closest('#map-home,#map-back'))) return
    e.preventDefault()
    e.stopPropagation()
  },true)
  back.onclick=goBack
  list.onclick=()=>places.showModal()
  const full=el<HTMLButtonElement>('map-full'), fullscreen=fullscreenButton(full,{
    touch,
    // Not on the way to another page.
    busy:at=>ui.hidden || covered() || !!at.closest('a,#map-photo'),
    refused:()=>say('Schermo intero non disponibile',3000),
    changed:()=>{ dirty=true },
  })
  guide.querySelector('ul')!.innerHTML=mapGuide(touch,!full.hidden)
  const explain=()=>guide.showModal()
  const lesson=mapTutorial(touch,(open,alone)=>{
    hint.hidden=dirty=true
    // A tap meant for the card before must not skip this one, or fall on the map.
    if (alone) changed=performance.now()
    if (ui.classList.toggle('learning',open)) return
    say('Per rivedere i comandi '+(touch?'tocca':'premi')+' «?»',4000)
  })
  el('map-lesson-start').onclick=()=>{ guide.close(); lesson.start() }
  el('map-help').onclick=explain
  for (const dialog of dialogs) {
    dialog.querySelector<HTMLButtonElement>('.map-close')!.onclick=()=>dialog.close()
    dialog.onclick=e=>{ if (e.target===dialog) dialog.close() }
  }
  const reset=()=>travel(start(floor))
  el('map-centre').onclick=reset

  const pins:{pin:HTMLButtonElement,place:Place}[]=[]
  for (const [area,items] of groups) {
    const section=document.createElement('section'), heading=document.createElement('h3')
    heading.textContent=area
    section.append(heading)
    for (const item of items) {
      const pin=document.createElement('button'), choice=document.createElement('button')
      choice.textContent=item.name
      pin.textContent=item.short??item.name
      pins.push({pin,place:item})
      surface.append(pin)
      section.append(choice)
      pin.onclick=()=>{
        lesson.tried('go')
        see(item,pin)
      }
      choice.onclick=()=>{
        places.close()
        // The way back leads to the map of the surroundings.
        returnTo=surroundings(item,floor)
        see(item,list)
      }
    }
    places.append(section)
  }

  const point=new Vector3()
  let labelled=true
  function showLabels(show:boolean) {
    labelled=show
    el('map-labels').setAttribute('aria-pressed',String(show))
    for (const {pin} of pins) pin.hidden=!show
    dirty=true
  }
  /** The address with the names as they are now, for who reloads the page. */
  function here() {
    const url=new URL(location.href)
    if (labelled===(url.searchParams.get('etichette')!=='0')) return url
    if (labelled) url.searchParams.delete('etichette')
    else url.searchParams.set('etichette','0')
    return url
  }
  function toggleLabels() {
    showLabels(!labelled)
    history.replaceState(history.state,'',here())
  }
  el('map-labels').onclick=toggleLabels
  showLabels(gameQuery.get('etichette')!=='0')

  el('map-photo').onclick=()=>{
    if (returning) return
    // Where the camera is going, if it is still on its way.
    const pose=trip?trip.at(1):{...goal}, {x,z}=named(pose)??ahead(pose), [u,v]=insideArea(city,x,z)
    history.replaceState({pose,place} satisfies View,'')
    openPhotos(currentMap(pose,labelled),{...pose,x:u,z:v})
  }

  function pinUp() {
    if (!labelled) return
    const taken=[...ui.querySelectorAll('[data-solid]')].map(node=>node.getBoundingClientRect())
    const eye=flight.pose, at=focus(eye,floor), most=600+5*height(eye), away=({x,z}:Place)=>Math.hypot(x-at.x,z-at.z)
    // Where names crowd, the nearest to the middle of the view goes first.
    const labels=pins.map(({pin,place})=>({pin,place,away:away(place),w:pin.offsetWidth,h:pin.offsetHeight+18})).sort((a,b)=>a.away-b.away)
    for (const label of labels) {
      const {pin,w,h}=label, {name,x,z}=label.place, y=floor(x,z)+6
      point.set(x,y,z).project(camera)
      const left=Math.round((point.x+1)*innerWidth/2-w/2), up=Math.round((1-point.y)*innerHeight/2-h)
      const box=new DOMRect(left,up,w,h)
      const hide=label.away>most || place && name===title.textContent || Math.abs(point.z)>1 || left<8 || box.right>innerWidth-8 || up<8 || box.bottom>innerHeight-8 ||
        taken.some(r=>left<r.right+8 && box.right>r.left-8 && up<r.bottom+8 && box.bottom>r.top-8) ||
        // From the street a name shows only on what is in view.
        height(eye)<60 && !sees(eye,{x,y,z},top,40)
      pin.style.visibility=hide?'hidden':'visible'
      if (hide) continue
      pin.style.transform='translate('+left+'px,'+up+'px)'
      taken.push(box)
    }
  }
  document.fonts.ready.then(()=>{ dirty=true })

  /** When the camera stops: what the buttons can still do, the name of what is in view, and the view to find again after a reload. */
  function settle() {
    const eye=flight.pose, high=height(eye), view=ahead()
    closer.disabled=Math.hypot(view.x-eye.x,view.y-eye.y,view.z-eye.z)<nearest+.5
    farther.disabled=eye.y>highest-1
    lesson.rest()
    if (location.pathname!==address || returning) return
    if (place && high>leavingAt) {
      // From so high it is the map again.
      leaving=true
      return void goBack()
    }
    const pose={...eye}
    if (!place && high<entering) {
      previous=list
      // The way back must lead to the map, also for who came down in small steps or started from here.
      const last=(history.state as View|null)?.pose, at=focus(eye,floor)
      if (!last || height(last)<200) history.replaceState({pose:within(facing({...at,y:floor(at.x,at.z)},350,eye.heading),floor)},'')
      const view:View={pose,place:{x:eye.x,z:eye.z,pose}}
      history.pushState(view,'')
      show(view.place,false)
    } else history.replaceState({pose,place} satisfies View,'',here())
    if (place) label(view)
  }

  function update(_now:number,dt:number) {
    if (ui.hidden) return
    if (dirty) {
      dirty=false
      const {heading,pitch}=flight.pose
      needle.style.transform='rotateX('+(90+Math.min(pitch,0))*.65+'deg) rotate('+-heading+'deg)'
      pinUp()
    }
    const now=Math.min(dt,.1)
    if (trip) {
      trip.time+=still.matches?Infinity:now
      const s=Math.min(1,trip.time/trip.seconds)
      goal=trip.at(smooth(s))
      if (s===1) trip=undefined
    } else if (glide && now) {
      const from=middle()
      slide(from,{x:from.x+glide.x*now,y:from.y+glide.y*now})
      const left=Math.exp(-now/.3)
      glide=Math.hypot(glide.x,glide.y)<30?undefined:{x:glide.x*left,y:glide.y*left}
    }
    const eye=flight.pose, to=lifted(), high=height(to)
    const gap=Math.hypot(to.x-eye.x,to.y-eye.y,to.z-eye.z), turned=Math.max(Math.abs(to.heading-eye.heading),Math.abs(to.pitch-eye.pitch))
    if (gap>1e-6 || turned>1e-6) {
      const there=still.matches || gap<.0003*high+.002 && turned<.02, lag=pointers.size?.03:.09
      const k=there?1:1-Math.exp(-now/lag), mix=(a:number,b:number,share=k)=>there?b:a+share*(b-a)
      // It rises quickly over a house, and comes down gently after it.
      const rise=to!==goal && to.y>eye.y?1-Math.exp(-now/.03):held && turned && to.y<eye.y && mode==='pan'?1-Math.exp(-now/.16):k
      const x=mix(eye.x,to.x), z=mix(eye.z,to.z)
      if (flight.airspace.available?.(x,z)===false) {
        flight.airspace.approach?.(x,z)
        return
      }
      flight.pose={x,y:Math.max(clear(x,z),mix(eye.y,to.y,rise)),z,heading:mix(eye.heading,to.heading),pitch:mix(eye.pitch,to.pitch,rise)}
      if (now) flight.speed=k*gap/now
      dirty=moving=true
      ui.dataset.moving='true'
    } else if (moving && !trip && !glide && !pointers.size) {
      moving=false
      delete ui.dataset.moving
      flight.speed=0
      settle()
    }
  }

  // One finger or the left button moves, two fingers together or the right button turn, two fingers apart zoom.
  const pointers=new Map<number,Pixel>()
  let origin:Pixel[]=[], mode:'pan'|'turn'|'pinch'|undefined, before:ReturnType<typeof gesture>, twisting=false
  let trail:(Pixel & {time:number})[]=[], tap:HTMLElement|null=null, secondary=false
  function gesture([a,b]:Pixel[]) {
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,size:Math.max(20,Math.hypot(a.x-b.x,a.y-b.y)),angle:Math.atan2(b.y-a.y,b.x-a.x)/rad}:{...a,size:1,angle:0}
  }
  function intent(now:Pixel[]) {
    const [a,b]=now.map((p,i)=>({x:p.x-origin[i].x,y:p.y-origin[i].y})), m=Math.hypot(a.x,a.y)
    if (!b) return m<7?undefined:secondary?'turn':'pan'
    const n=Math.hypot(b.x,b.y), least=Math.min(m,n), most=Math.max(m,n)
    // The fingers report one at a time: wait for the second before deciding.
    if (most<8 || least<4 && most<24) return
    return least>.4*most && a.x*b.x+a.y*b.y>.75*m*n?'turn':'pinch'
  }
  function begin() {
    origin=[...pointers.values()]
    mode=undefined
    trail=[]
  }
  function clearPointers() {
    pointers.clear()
    begin()
    tap=null
  }
  // Without this a quick swipe starts a native fling, and the browser swallows the next tap.
  surface.addEventListener('touchstart',e=>{ if (e.cancelable) e.preventDefault() },{passive:false})
  // On Windows the menu opens where the right button goes up, which may be over a button.
  ui.oncontextmenu=e=>{ if (!(e.target as Element).closest('a')) e.preventDefault() }
  // A tap then sends no mouse events, and :focus-visible takes it for the keyboard.
  ui.addEventListener('pointerdown',()=>ui.classList.add('pointer'),true)
  window.addEventListener('keydown',()=>ui.classList.remove('pointer'),true)
  surface.onpointerdown=e=>{
    if (e.button!==0 && e.button!==2 || pointers.size>=2) return
    secondary=e.button===2 || e.ctrlKey || e.shiftKey
    tap=pointers.size || secondary?null:e.target as HTMLElement
    surface.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    glide=undefined
    begin()
  }
  surface.onpointermove=e=>{
    if (!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    const now=[...pointers.values()], to=gesture(now)
    if (!mode) {
      mode=intent(now)
      if (!mode) return
      tap=null
      twisting=false
      before=gesture(origin)
      held=turn=undefined
    }
    // Another command, such as the wheel, may have come in between.
    if (mode==='turn') {
      if (!turn) startTurn()
      turnBy(to.x-before.x,to.y-before.y)
    } else {
      if (!held) (mode==='pan'?grabToSlide:grab)(before)
      slide(before,to)
      if (mode==='pinch') {
        scale(before.size/to.size)
        if (!twisting && Math.abs(wrap(to.angle-gesture(origin).angle))>12) {
          twisting=true
          before.angle=to.angle
        }
        if (twisting) goal=within(orbit(goal,held!,-wrap(to.angle-before.angle),0),floor)
      }
    }
    before=to
    trail=[...trail.filter(({time})=>e.timeStamp-time<90),{x:to.x,y:to.y,time:e.timeStamp}]
    advise(mode==='pan'?'move':mode==='pinch'?'zoom':'turn')
  }
  surface.onlostpointercapture=surface.onpointercancel=e=>{ if (pointers.delete(e.pointerId)) { begin(); tap=null } }
  surface.onpointerup=e=>{
    if (!pointers.delete(e.pointerId)) return
    const first=trail[0], last=trail.at(-1)
    if (mode==='pan' && last && !still.matches && e.timeStamp-last.time<50) {
      const seconds=Math.max(.016,(last.time-first.time)/1000), x=(last.x-first.x)/seconds, y=(last.y-first.y)/seconds
      if (Math.hypot(x,y)>250) glide={x,y}
    }
    begin()
    const target=tap
    tap=null
    if (!target || hasty(e)) return
    if (target instanceof HTMLButtonElement) return target.click()
    const spot=touched(flight.pose,frame(),{x:e.clientX,y:e.clientY},top)
    if (spot.sky) return
    if (!contains(city,spot.x,spot.z)) return say('Fuori dall’area esplorabile',2500)
    const pose=approach(spot,spot), eye=flight.pose
    if (Math.hypot(pose.x-eye.x,pose.y-eye.y,pose.z-eye.z)<1 && Math.abs(pose.pitch-eye.pitch)<3) say('Più vicino di così non si può',2000)
    else {
      lesson.tried('go')
      see({x:spot.x,z:spot.z,pose},list)
    }
  }
  surface.onwheel=e=>{
    e.preventDefault()
    // The pinch of a trackpad comes as a wheel with Ctrl and small steps.
    zoomAt(Math.exp(clamp(e.deltaY*(e.deltaMode?.04:e.ctrlKey?.01:.002),-.45,.45)),{x:e.clientX,y:e.clientY})
  }
  // Safari on the Mac has events of its own for the pinch of a trackpad. On touch screens they come with the fingers, which already zoom.
  let pinched=1
  for (const type of ['gesturestart','gesturechange']) surface.addEventListener(type,event=>{
    const e=event as MouseEvent & {scale:number}
    e.preventDefault()
    if (type==='gesturechange' && !pointers.size) zoomAt(pinched/e.scale,{x:e.clientX,y:e.clientY})
    pinched=e.scale
  })
  closer.onclick=()=>zoomAt(1/1.6)
  farther.onclick=()=>zoomAt(1.6)

  // The same turn with one finger, for who has no right button or no second hand free.
  let grip:Pixel|undefined, swung=false
  dial.onpointerdown=e=>{
    if (e.button!==0) return
    dial.setPointerCapture(e.pointerId)
    grip={x:e.clientX,y:e.clientY}
    swung=false
  }
  dial.onpointermove=e=>{
    if (!grip || !swung && Math.hypot(e.clientX-grip.x,e.clientY-grip.y)<5) return
    if (!swung || !turn) startTurn()
    swung=true
    turnBy(e.clientX-grip.x,e.clientY-grip.y)
    grip={x:e.clientX,y:e.clientY}
    advise('turn')
  }
  dial.onlostpointercapture=()=>{ grip=undefined }
  dial.onclick=e=>{
    if (swung) return void (swung=false)
    const box=dial.getBoundingClientRect(), x=e.clientX-box.x-box.width/2, y=e.clientY-box.y-box.height/2
    if (!e.detail || Math.hypot(x,y)<17) return north()
    step(Math.abs(x)>Math.abs(y)?Math.sign(x):0,Math.abs(x)>Math.abs(y)?0:Math.sign(y))
  }

  window.addEventListener('blur',clearPointers)
  window.addEventListener('resize',()=>{ clearPointers(); dirty=true })
  window.addEventListener('keydown',e=>{
    if (ui.hidden || covered() || e.altKey || e.ctrlKey || e.metaKey) return
    const x=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
    const y=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')
    if (x || y) {
      if (e.shiftKey) step(x,y)
      else {
        const at=middle()
        if (goesOn() && held) hold(lifted(),at)
        else grabToSlide(at)
        slide(at,{x:at.x-x*65,y:at.y-y*65})
        advise('move')
      }
    } else if (e.key==='+' || e.key==='=') zoomAt(1/1.6)
    else if (e.key==='-') zoomAt(1.6)
    else if (e.key==='Escape' && place && !e.repeat) goBack()
    else if (e.key==='Escape' && lesson.open()) lesson.close()
    else if (e.key==='?') explain()
    else if (e.key==='l' || e.key==='L') { if (!e.repeat) toggleLabels() }
    else if (e.key==='f' || e.key==='F') { if (!e.repeat) fullscreen() }
    else if (e.key==='Home') {
      if (place) {
        returnTo=start(floor)
        goBack()
      } else reset()
    }
    else return
    e.preventDefault()
  })

  /** After the first move the hint says how to turn, and then it goes. */
  function advise(gesture?:Gesture) {
    if (gesture) lesson.tried(gesture)
    if (turn) hint.hidden=true
    else if (!hint.dataset.turn) {
      hint.dataset.turn='true'
      hint.textContent=touch?'Con due dita insieme giri e inclini la vista':'Con il tasto destro giri e inclini la vista'
      setTimeout(()=>{ hint.hidden=dirty=true },12000)
    }
  }

  let timeout=0
  function say(message:string,ms:number) {
    clearTimeout(timeout)
    el('map-status').textContent=message
    hint.style.visibility='hidden'
    timeout=window.setTimeout(()=>{
      el('map-status').textContent=''
      hint.style.visibility=''
    },ms)
  }

  const saved=history.state as Partial<View>|null
  goal=mapOpening(floor)
  flight.pose={...goal}
  show(saved?.place)
  if (!saved && !readCamera(gameQuery) && !gameQuery.has('check')) lesson.first()
  return {update,input:{clear:clearPointers},back:goBack,say,paused:covered,seen:()=>focus(flight.pose,floor)}
}
