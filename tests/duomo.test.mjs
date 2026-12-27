import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Raycaster, Scene, Vector3 } from 'three'
import { centerTile } from '../src/areas.ts'
import { landscape } from '../src/geo.ts'
import { neutral } from '../src/flight.ts'
import { front, origin, toWorld, yaw } from '../src/duomo/plan.ts'
import { addDuomo } from '../src/duomo.ts'
import { Walker, eyeHeight } from '../src/walk/motion.ts'
import { walkingSurface } from '../src/walk/surface.ts'

const raw=name=>readFileSync(new URL('../public/data/'+name,import.meta.url))
const dem=name=>{
  const buf=raw(name+'.bin')
  return new Int16Array(buf.buffer,buf.byteOffset,buf.byteLength/2)
}
const network=JSON.parse(raw('network.json'))
const terrain=landscape(dem('terrain'),dem('valley'),network.rivers,dem('collegamento'),dem('nord'),dem('est'))
const scene=new Scene()
const obstacles=addDuomo(scene,terrain.ground)
const surface=walkingSurface({area:centerTile,ground:terrain.ground,floor:terrain.floor,buildings:obstacles,
  barriers:[],bridges:[],furniture:[],trees:[]})
scene.updateMatrixWorld(true)
const c=Math.cos(front.turn), s=Math.sin(front.turn)
const at=(a,d)=>toWorld(front.u+c*a+s*d,front.v+s*a-c*d)
const local=(x,z)=>{
  const dx=x-origin[0], dz=z-origin[1]
  const u=Math.cos(yaw)*dx-Math.sin(yaw)*dz, v=Math.sin(yaw)*dx+Math.cos(yaw)*dz
  const du=u-front.u, dv=v-front.v
  return [c*du+s*dv,s*du-c*dv]
}
const heading=(180-(yaw-front.turn)*180/Math.PI+360)%360
const round=a=>{
  const t=Math.max(0,Math.min(1,(Math.abs(a)-13)/2.5))
  return t*t*(3-2*t)
}
const treadRay=new Raycaster()
const renderedTop=(x,z)=>{
  treadRay.set(new Vector3(x,260,z),new Vector3(0,-1,0))
  const hits=treadRay.intersectObjects(scene.children,true)
  return hits.find(hit=>hit.object.parent?.name==='Duomo di Cosenza')?.point.y
}

test('Le alzate a piedi coincidono con le due rampe renderizzate',()=>{
  for(const a of [-10,0,10]) for(const d of [4.62,5.04,5.46,5.89,6.31,6.74,7.16,7.59,9.65,10.15,10.65,11.15,11.65,12.15]) {
    const [x,z]=at(a,d), walk=surface(x,z), rendered=renderedTop(x,z)
    assert.ok(Number.isFinite(walk),`superficie non percorribile in a=${a}, d=${d}`)
    assert.ok(Number.isFinite(rendered),`pedata non renderizzata in a=${a}, d=${d}`)
    assert.ok(Math.abs(walk-rendered)<.06,`quota a piedi ${walk.toFixed(3)} != pedata ${rendered.toFixed(3)} in a=${a}, d=${d}`)
  }
})

test('Il callback delle pedate arrotondate usa la coordinata effettiva una sola volta',()=>{
  for(const a of [-14,14]) for(const d of [9.65,10.15,10.65,11.15,11.65,12.15]) {
    const [x,z]=at(a,d-.45*round(a)), walk=surface(x,z), rendered=renderedTop(x,z)
    assert.ok(Number.isFinite(walk) && Number.isFinite(rendered),`raccordo non percorribile in a=${a}, d=${d}`)
    assert.ok(Math.abs(walk-rendered)<.06,`quota a piedi ${walk.toFixed(3)} != pedata ${rendered.toFixed(3)} in a=${a}, d=${d}`)
  }
})

test('Il lastricato al piede della scala ha la stessa quota a piedi e nel gioco',()=>{
  for(const a of [-7.75,0,7.75,14]) for(const d of [12.6,13,13.6,14.2]) {
    const [x,z]=at(a,d-.45*round(a)), walk=surface(x,z), rendered=renderedTop(x,z)
    assert.ok(Number.isFinite(walk) && Number.isFinite(rendered))
    assert.ok(Math.abs(walk-rendered)<.06,`raccordo a=${a}, d=${d}: ${walk.toFixed(3)} != ${rendered.toFixed(3)}`)
  }
})

test('Si salgono entrambe le rampe fino alla quota dei portali dai due lati',()=>{
  for(const a of [-7.5,7.5]) {
    const [x,z]=at(a,15), floor=surface(x,z)
    assert.ok(Number.isFinite(floor),`partenza non percorribile sul lato ${a}`)
    const person={x,y:floor+eyeHeight,z,heading,pitch:0}
    const walker=new Walker(surface)
    for(let i=0;i<500;i++) {
      const [,d]=local(person.x,person.z)
      if(d<.6) break
      walker.step(.02,{...neutral(),forward:1},person)
    }
    const [,d]=local(person.x,person.z)
    assert.ok(walker.distance>13,`salita interrotta sul lato ${a} a d=${d.toFixed(2)}`)
    assert.ok(d<.8,`non ha raggiunto il pianerottolo sul lato ${a}: d=${d.toFixed(2)}`)
    assert.ok(Math.abs(person.y-eyeHeight-251.65)<.12,`quota soglia sul lato ${a}: ${(person.y-eyeHeight).toFixed(2)} m`)
  }
})
