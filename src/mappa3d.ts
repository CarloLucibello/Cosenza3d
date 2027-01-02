import './mappa3d.css'
import { Vector3, type PerspectiveCamera } from 'three'
import { city, contains, extensions } from './areas.ts'
import { departure, insideArea, type Flight, type Pose } from './flight.ts'
import { clamp, rad, smooth, type Ground } from './geo.ts'
import { el } from './hud.ts'
import { openAddresses } from './indirizzi.ts'
import { corsoVisits, eastVisits, locationName, northVisits, rendeVisits, stops, visits, westVisits } from './map.ts'
import { facing, focus, highest, journey, lift, nearest, orbit, pan, resting, retract, sees, shallowest, start, touched, within, wrap, zoom, type Pixel, type Spot } from './vistaMappa.ts'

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

export function map3d(flight:Flight,camera:PerspectiveCamera,locate:(file:string)=>string) {
  const ui=el('map3d'), surface=el('map-surface'), back=el('map-back'), dial=el('map-turn'), needle=el('map-needle'), hint=el('map-hint'), title=el('map-name')
  const list=el('map-list'), places=el<HTMLDialogElement>('map-places')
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
  let goal:Pose={...flight.pose}, held:Spot|undefined, turn:Turn|undefined, trip:{at:(s:number)=>Pose,seconds:number,time:number}|undefined
  let glide:Pixel|undefined, dirty=true, moving=true
  let place:View['place'], changed=-Infinity, returning=false, returnTo:Pose|undefined
  let previous:HTMLElement=list

  function halt() {
    trip=turn=glide=held=undefined
    goal={...flight.pose}
  }
  function grab(pixel:Pixel) {
    halt()
    // Far away along a street, or in the sky, there is nothing to hold.
    held=touched(goal,frame(),pixel,top,Math.max(120,6*height(goal)))
  }
  function slide(from:Pixel,to:Pixel) {
    const next=pan(goal,frame(),from,to,held!)
    // Low over the ground the camera follows its slopes, from high up it keeps its altitude.
    next.y+=clamp((300-height(goal))/250)*(floor(next.x,next.z)-floor(goal.x,goal.z))
    goal=within(next,floor)
  }
  function scale(factor:number) {
    goal=within(zoom(goal,held!,factor),floor)
  }
  /** The camera goes around what is in the middle of the view. In a street it turns where it is. */
  function pivot() {
    grab(middle())
    const at=height(goal)<15?goal:held!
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
    advise()
  }

  let latest=-Infinity, where:Pixel|undefined
  /** Whether a command of the wheel, a button or a key goes on with the one before. */
  function goesOn(at?:Pixel) {
    const now=performance.now(), same=now-latest<400 && (!at || !where || Math.hypot(at.x-where.x,at.y-where.y)<3)
    latest=now
    where=at
    return same
  }
  function zoomAt(factor:number,at=middle()) {
    if (!goesOn(at) || !held) grab(at)
    scale(factor)
    advise()
  }

  function travel(to:Pose) {
    halt()
    trip={...journey(goal,to,floor),time:0}
  }
  function north() {
    const at=pivot(), from=goal, yaw=-wrap(from.heading), tilt=Math.abs(yaw)<1?resting-from.pitch:0
    trip={at:s=>retract(orbit(from,at,s*yaw,s*tilt),at,clear),seconds:.5+Math.abs(yaw)/200,time:0}
  }

  function show(view:View['place']) {
    place=view
    returning=false
    changed=performance.now()
    el('map-overview').hidden=!!place
    el('map-detail').hidden=!place
    if (place) {
      name(place.name??locationName(place.pose))
      back.focus({preventScroll:true})
    }
    dirty=true
  }
  function name(text:string) {
    if (title.textContent===text) return
    title.textContent=text
    dirty=true
  }
  /** The name of the place as long as it is near and ahead, then the address of what is in view. */
  function label(view:Spot) {
    const here=place!, {pose}=here, eye=flight.pose
    const away=Math.hypot(here.x-eye.x,here.z-eye.z), aside=wrap(Math.atan2(here.x-eye.x,eye.z-here.z)/rad-eye.heading)
    const there=away<Math.max(60,3*height(eye),1.3*Math.hypot(here.x-pose.x,here.z-pose.z)) && (away<30 || Math.abs(aside)<60)
    if (there && here.name) return name(here.name)
    const at=there?here:view
    void openAddresses(locate).then(book=>{
      if (place!==here || moving) return
      const address=book(at.x,at.z)
      name(address?'Vicino a '+address:locationName({...eye,...at}))
    }).catch(()=>{})
  }

  /** The view of a point from as near as half of the way, and not through a house. */
  function approach({x,z}:Target,at?:Spot):Pose {
    const spot=at ?? {x,y:top(x,z),z}, {heading,pitch}=flight.pose
    const away=at?clamp(Math.hypot(at.x-flight.pose.x,at.y-flight.pose.y,at.z-flight.pose.z)/2,12,70):110
    const views=[Math.max(at?-35:-40,at?pitch:-90),-45,-55,-65,-75].map(p=>facing(spot,away,heading,p))
    return views.find(eye=>sees(eye,spot,top)) ?? views.at(-1)!
  }
  function see(target:Target,from:HTMLElement,at?:Spot) {
    previous=from
    const pose=target.pose??approach(target,at), view:View={pose,place:{...target,pose}}
    if (place) history.replaceState(view,'')
    else {
      history.replaceState({pose:trip?trip.at(1):goal},'')
      history.pushState(view,'')
    }
    show(view.place)
    travel(pose)
  }
  window.addEventListener('popstate',({state})=>{
    if (location.pathname!==address) return
    const view=state as View|null, pose=!view?.place && returnTo || view?.pose || start(floor)
    returnTo=undefined
    show(view?.place)
    travel(pose)
    if (!place && !ui.hidden) previous.focus({preventScroll:true})
  })
  function goBack() {
    if (places.open) places.close()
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
    if (!hasty(e)) return
    e.preventDefault()
    e.stopPropagation()
  },true)
  back.onclick=goBack
  list.onclick=()=>places.showModal()
  el('map-close').onclick=()=>places.close()
  places.onclick=e=>{ if (e.target===places) places.close() }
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
      pin.onclick=()=>see(item,pin)
      choice.onclick=()=>{
        places.close()
        // The way back leads to the map of the surroundings.
        returnTo=facing({x:item.x,y:floor(item.x,item.z),z:item.z},400)
        see(item,list)
      }
    }
    places.append(section)
  }

  const point=new Vector3()
  function pinUp() {
    const taken=[...ui.querySelectorAll('[data-solid]')].map(node=>node.getBoundingClientRect())
    const eye=flight.pose, at=focus(eye,floor), far=600+5*height(eye), away=({x,z}:Place)=>Math.hypot(x-at.x,z-at.z)
    // Where names crowd, the nearest to the middle of the view goes first.
    const labels=pins.map(({pin,place})=>({pin,place,away:away(place),w:pin.offsetWidth,h:pin.offsetHeight+18})).sort((a,b)=>a.away-b.away)
    for (const label of labels) {
      const {pin,w,h}=label, {name,x,z}=label.place, y=floor(x,z)+6
      point.set(x,y,z).project(camera)
      const left=Math.round((point.x+1)*innerWidth/2-w/2), up=Math.round((1-point.y)*innerHeight/2-h)
      const box=new DOMRect(left,up,w,h)
      const hide=label.away>far || place && name===title.textContent || Math.abs(point.z)>1 || left<8 || box.right>innerWidth-8 || up<8 || box.bottom>innerHeight-8 ||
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
    const eye=flight.pose, view=touched(eye,frame(),middle(),top,Math.max(120,6*height(eye)))
    closer.disabled=Math.hypot(view.x-eye.x,view.y-eye.y,view.z-eye.z)<nearest+.5
    farther.disabled=eye.y>highest-1
    if (location.pathname!==address || returning) return
    history.replaceState({pose:{...eye},place} satisfies View,'')
    if (!place) return
    if (height(eye)<350) label(view)
    else {
      // From so high it is the map again.
      returnTo={...eye}
      goBack()
    }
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
    const eye=flight.pose, to=lift(goal,clear(goal.x,goal.z),held), high=height(to)
    const gap=Math.hypot(to.x-eye.x,to.y-eye.y,to.z-eye.z), turned=Math.max(Math.abs(to.heading-eye.heading),Math.abs(to.pitch-eye.pitch))
    if (gap>1e-6 || turned>1e-6) {
      const k=still.matches || gap<.0003*high+.002 && turned<.02?1:1-Math.exp(-now/(pointers.size?.03:.09))
      const mix=(a:number,b:number)=>k===1?b:a+k*(b-a)
      flight.pose={x:mix(eye.x,to.x),y:mix(eye.y,to.y),z:mix(eye.z,to.z),heading:mix(eye.heading,to.heading),pitch:mix(eye.pitch,to.pitch)}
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
  surface.oncontextmenu=e=>e.preventDefault()
  // A tap then sends no mouse events, and :focus-visible takes it for the keyboard.
  ui.addEventListener('pointerdown',()=>ui.classList.add('pointer'),true)
  window.addEventListener('keydown',()=>ui.classList.remove('pointer'),true)
  surface.onpointerdown=e=>{
    if (e.button===1 || pointers.size>=2) return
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
      if (!held) grab(before)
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
    advise()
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
    if (contains(city,spot.x,spot.z)) see({x:spot.x,z:spot.z},list,spot)
    else say('Fuori dall’area esplorabile',2500)
  }
  surface.onwheel=e=>{
    e.preventDefault()
    // The pinch of a trackpad comes as a wheel with Ctrl and small steps.
    zoomAt(Math.exp(clamp(e.deltaY*(e.deltaMode?.04:e.ctrlKey?.01:.002),-.45,.45)),{x:e.clientX,y:e.clientY})
  }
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
    advise()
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
    if (ui.hidden || places.open || e.altKey || e.ctrlKey || e.metaKey) return
    const x=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
    const y=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')
    if (x || y) {
      if (e.shiftKey) step(x,y)
      else {
        const at=middle()
        grab(at)
        slide(at,{x:at.x-x*65,y:at.y-y*65})
        advise()
      }
    } else if (e.key==='+' || e.key==='=') zoomAt(1/1.6)
    else if (e.key==='-') zoomAt(1.6)
    else if (e.key==='Escape' && place && !e.repeat) goBack()
    else if (e.key==='Home' && !place) reset()
    else return
    e.preventDefault()
  })

  const touch=matchMedia('(pointer:coarse)').matches
  /** After the first move the hint says how to turn, and then it goes. */
  function advise() {
    if (turn || place) hint.hidden=true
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
    timeout=window.setTimeout(()=>{ el('map-status').textContent='' },ms)
  }

  const saved=history.state as Partial<View>|null
  goal=saved?.pose??start(floor)
  flight.pose={...goal}
  show(saved?.place)
  return {update,input:{clear:clearPointers},back:goBack,say,paused:()=>places.open,seen:()=>focus(flight.pose,floor)}
}
