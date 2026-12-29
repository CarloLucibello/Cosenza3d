import test from 'node:test'
import assert from 'node:assert/strict'
import { Flight, duration, neutral, tourPose } from '../src/flight.ts'
import { city } from '../src/areas.ts'
import { rotationHelp } from '../src/rotazione.ts'
import { walkAt } from '../src/walk/route.ts'

const still=neutral()
function tour(at=20,route='centro',solids=[]) {
  const flight=new Flight(()=>200,solids,city)
  flight.airspace.footway=()=>200
  flight.reset(at,route)
  flight.elapsed=at
  return flight
}
function run(flight,seconds,input=still,dt=.05) {
  let jump=0
  for (let t=0;t<seconds-1e-9;t+=dt) {
    const {x,y,z}=flight.pose
    flight.step(dt,input)
    jump=Math.max(jump,Math.hypot(flight.pose.x-x,flight.pose.y-y,flight.pose.z-z)/dt)
  }
  return jump
}
const place=({x,y,z})=>[x,y,z]
const close=(a,b,most,message)=>assert.ok(Math.abs(a-b)<most,`${message}: ${a} e ${b}`)

test('Guardarsi intorno non ferma il volo guidato, e dopo qualche secondo la vista torna sul percorso',()=>{
  const flight=tour()
  flight.look(70,20)
  run(flight,2)
  assert.deepEqual(place(flight.pose),place(tourPose(flight.elapsed)))
  close(flight.pose.heading,tourPose(flight.elapsed).heading+70,1e-6,'Direzione scelta')
  close(flight.pose.pitch,tourPose(flight.elapsed).pitch+20,1e-6,'Inclinazione scelta')
  run(flight,10)
  assert.deepEqual(flight.pose,tourPose(flight.elapsed))
  // Turning with the keys or the right lever is looking around too, and a finger on the screen keeps the view.
  run(flight,1,{...still,turn:-1,tilt:1})
  assert.ok(flight.guided)
  const away=flight.pose.heading-tourPose(flight.elapsed).heading
  close(away,-78,1e-6,'Rotazione da tastiera')
  run(flight,8,{...still,hold:true})
  close(flight.pose.heading-tourPose(flight.elapsed).heading,away,1e-6,'Vista tenuta ferma')
  // The view comes back from the nearest side, and does not keep the degrees beyond the limit.
  flight.look(-250,0)
  flight.look(0,-300)
  run(flight,.05)
  assert.equal(flight.pose.pitch,-88)
  flight.look(0,30)
  run(flight,.05)
  assert.ok(flight.pose.pitch>-60)
  close(flight.pose.heading-tourPose(flight.elapsed).heading,32,1e-6,'Lato più vicino')
})

test('Il volo guidato riprende da dove era stato interrotto',()=>{
  const flight=tour()
  run(flight,1)
  const at=flight.elapsed
  run(flight,1.5,{...still,forward:-1,right:1})
  assert.ok(!flight.guided && flight.resumable)
  close(flight.paused,at,1e-9,'Secondo dell’interruzione')
  run(flight,1)
  const here={...flight.pose}, away=Math.hypot(here.x-tourPose(at).x,here.z-tourPose(at).z)
  assert.ok(away>15 && away<60)
  flight.resume()
  assert.deepEqual(flight.pose,here,'Riparte da dove si trova il drone')
  assert.ok(run(flight,6)<45,'Torna sul percorso senza salti')
  assert.deepEqual(flight.pose,tourPose(flight.elapsed))
  close(flight.elapsed,at+6,1e-6,'Il tempo continua')

  // From afar, or with a roof in between, it jumps back.
  flight.interrupt()
  const left=flight.paused
  Object.assign(flight.pose,{x:flight.pose.x+200})
  assert.ok(flight.resumable)
  flight.resume()
  assert.deepEqual(flight.pose,tourPose(left))
  flight.interrupt()
  flight.pose.x+=301
  assert.ok(!flight.resumable,'Lontano dal percorso si riparte dall’inizio')

  const {x,z}=tourPose(20), ring=[[x+20,z-40],[x+30,z-40],[x+30,z+40],[x+20,z+40]]
  const walled=tour(20,'centro',[{ring,top:320}])
  walled.interrupt()
  walled.pose.x+=50
  walled.resume()
  assert.deepEqual(walled.pose,tourPose(20))
  walled.interrupt()
  walled.reset(tourPose(50))
  assert.ok(!walled.resumable,'Una nuova partenza dimentica il giro')
  const end=tour(duration-1)
  run(end,2)
  assert.ok(end.paused===null && !end.resumable,'Un giro finito non riprende')
})

test('Durante la passeggiata guidata ci si guarda intorno, e chi si muove prende i comandi',()=>{
  const person=tour()
  assert.ok(person.land(walkAt(200)))
  const {walker}=person
  walker.guided=200
  person.look(90,0)
  run(person,1,{...still,turn:1})
  assert.ok(person.guided && walker.guided>205)
  close(person.pose.heading,walkAt(walker.guided).heading+177,1e-6,'Direzione scelta')
  run(person,12)
  assert.equal(person.pose.heading,walkAt(walker.guided).heading)
  const at=walker.guided
  run(person,.2,{...still,forward:1})
  assert.ok(!person.guided && person.resumable)
  assert.equal(walker.paused,at)
  person.look(40,0)
  const {heading}=person.pose
  walker.follow(at,person.pose)
  run(person,.05)
  assert.ok(person.guided && Math.abs(person.pose.heading-heading)<5,'La vista gira con dolcezza verso il percorso')
})

test('Il suggerimento sulla rotazione cambia con il telefono',()=>{
  const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)'
  assert.match(rotationHelp({userAgent:iphone,width:393,height:852}),/angolo in alto a destra/)
  assert.match(rotationHelp({userAgent:iphone,width:375,height:667}),/bordo in basso/)
  assert.match(rotationHelp({userAgent:'Mozilla/5.0 (Linux; Android 10; K)',width:412,height:915}),/Rotazione automatica.*Verticale/)
  assert.match(rotationHelp({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',width:820,height:1180}),/Attiva la rotazione automatica/)
})
