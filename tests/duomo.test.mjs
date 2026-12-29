import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Raycaster, Scene, Vector3 } from 'three'
import { centerTile } from '../src/areas.ts'
import { landscape } from '../src/geo.ts'
import { neutral } from '../src/flight.ts'
import { columns, exposed, stairs, stairTop, treadTop } from '../src/duomo/piazza.ts'
import { front, portalY, squareLocal, squareWorld, yaw } from '../src/duomo/plan.ts'
import { addDuomo } from '../src/duomo.ts'
import { Walker, eyeHeight } from '../src/walk/motion.ts'
import { walkingSurface } from '../src/walk/surface.ts'

const raw=name=>readFileSync(new URL('../public/data/'+name,import.meta.url))
const dem=name=>{
  const buf=raw(name+'.bin')
  return new Int16Array(buf.buffer,buf.byteOffset,buf.byteLength/2)
}
const network=JSON.parse(raw('network.json'))
const terrain=landscape(dem('terrain'),dem('valley'),network.rivers,dem('collegamento'),dem('nord'),dem('est'),dem('rende'))
const scene=new Scene()
const obstacles=addDuomo(scene,terrain.ground)
const surface=walkingSurface({area:centerTile,ground:terrain.ground,floor:terrain.floor,buildings:obstacles,
  barriers:[],bridges:[],furniture:[],trees:[]})
scene.updateMatrixWorld(true)
const heading=(180-(yaw-front.turn)*180/Math.PI+360)%360
const ray=new Raycaster()
const rendered=(x,z)=>{
  ray.set(new Vector3(x,260,z),new Vector3(0,-1,0))
  return ray.intersectObjects(scene.children,true).find(hit=>hit.object.parent?.name==='Duomo di Cosenza')?.point.y
}

test('Le dodici alzate sotto la facciata sono visibili e percorribili',()=>{
  const {start,end,count}=stairs, going=(end-start)/count
  for(const a of [-9,-4,0,4,8]) for(let k=1;k<count;k++) {
    const [x,z]=squareWorld(a,start+going*(k-.5)), top=stairTop(a,k)
    assert.ok(Math.abs(surface(x,z)-top)<.02,`a piedi, gradino ${k}, a=${a}: ${surface(x,z)} contro ${top}`)
    assert.ok(Math.abs(rendered(x,z)-top)<.02,`pedata ${k}, a=${a}`)
    assert.ok(terrain.ground(x,z)<top-.1,`terreno sopra la pedata ${k}, a=${a}`)
  }
})

test('I sette gradini verso Corso Telesio emergono dal terreno e si percorrono',()=>{
  let treads=0
  for(let i=1;i<columns.length-2;i++) for(let k=0;k<columns[i].edges.length-1;k++) {
    const [m,n]=[columns[i],columns[i+1]]
    if(!exposed(m,k) || !exposed(n,k)) continue
    const corners=[m.edges[k],n.edges[k],n.edges[k+1],m.edges[k+1]]
    const [x,z]=squareWorld(...[0,1].map(j=>corners.reduce((s,q)=>s+q[j]/4,0))), top=(treadTop(m,k)+treadTop(n,k))/2
    assert.ok(Math.abs(rendered(x,z)-top)<.03,`sezione ${i}, pedata ${k}: ${rendered(x,z)} contro ${top}`)
    if(terrain.ground(x,z)>top) continue
    assert.ok(Math.abs(surface(x,z)-top)<.03,`sezione ${i}, pedata ${k} a piedi`)
    treads++
  }
  assert.ok(treads>60,treads+' pedate')
})

test('Il piano fra le due scalinate segue il rilievo a 1 m',()=>{
  // Heights of the original LiDAR sheets on the axis of the facade, on both sides of the steps.
  for(const [a,d,y] of [[0,12,249.65],[0,16,249.5],[0,20,249.25],[0,24,249.06],[-6,14,249.61],[4,14,249.52],[0,33,247.69],[-2,35,247.45],[-12,13,249.55]]) {
    const [x,z]=squareWorld(a,d)
    assert.ok(Math.abs(terrain.ground(x,z)-y)<.13,`a=${a}, d=${d}: ${terrain.ground(x,z).toFixed(2)} contro ${y}`)
  }
})

test('Da Corso Telesio si salgono entrambe le scalinate fino ai portali',()=>{
  for(const a of [-3.4,-.5,1.2]) {
    const [x,z]=squareWorld(a,35.5), floor=surface(x,z), person={x,y:floor+eyeHeight,z,heading,pitch:0}
    assert.ok(Number.isFinite(floor))
    const walker=new Walker(surface)
    for(let i=0;i<1600 && squareLocal(person.x,person.z)[1]>.6;i++) walker.step(.02,{...neutral(),forward:1},person)
    const [,d]=squareLocal(person.x,person.z)
    assert.ok(d<.8,`salita interrotta in a=${a} a d=${d.toFixed(2)}`)
    assert.ok(Math.abs(person.y-eyeHeight-portalY)<.05,`quota soglia in a=${a}: ${(person.y-eyeHeight).toFixed(2)} m`)
  }
})
