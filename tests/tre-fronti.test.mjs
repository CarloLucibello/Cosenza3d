import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Raycaster, Scene, Vector3 } from 'three'
import { citta, sagome } from '../scripts/facciate/citta.mjs'
import { addBuildings, outline } from '../src/buildings.ts'
import { lungocrati, riformaSud } from '../src/places/fronti/prospetti.ts'
import { parrasio } from '../src/places/fronti/parrasio.ts'
import corner from '../src/places/ovest/citta2000.place.ts'
import { measuredRoof } from '../src/places/ovest/tetti.ts'

function levels(model) {
  const walls=model.children.filter(m=>m.name==='walls')
  const near=walls.find(m=>m.userData.range), far=walls.find(m=>m.userData.beyond)
  assert.ok(near && far)
  assert.equal(near.userData.zone,far.userData.zone)
  assert.equal(near.userData.range,far.userData.beyond)
  assert.equal(near.geometry.attributes.position,far.geometry.attributes.position)
  for (const mesh of model.children.filter(m=>m.isMesh)) {
    const {position,uv}=mesh.geometry.attributes
    assert.ok(position.array.every(Number.isFinite))
    if (uv) assert.equal(uv.count,position.count)
  }
  return near.userData
}

test('I due fronti seguono il blocco della casa e lasciano le falde al generatore',()=>{
  const {ground}=citta()
  for (const mobile of [false,true]) for (const model of [riformaSud,lungocrati]) {
    const fronts=model(ground,mobile), [id]=Object.keys(fronts), [building]=sagome([id])
    const [i]=Object.keys(fronts[id]), wall=outline(building.ring,false,building.party)[i]
    const before=new Scene(), after=new Scene()
    addBuildings(before,[building],ground,mobile)
    addBuildings(after,[building],ground,mobile,undefined,undefined,fronts)
    const roof=scene=>scene.getObjectByName('Tetti').geometry.attributes.position.array
    assert.deepEqual(roof(after),roof(before))
    const group=after.children.find(o=>o.isGroup)
    assert.equal(group.userData.range,after.getObjectByName('Tetti').userData.range)
    assert.equal(group.userData.zone,after.getObjectByName('Tetti').userData.zone)
    const near=levels(group)
    const map=group.children.find(m=>m.material?.map?.name==='seta')
    assert.equal(!!map,!mobile && model===lungocrati)
    if (map) {
      assert.equal(map.userData.zone,near.zone)
      assert.equal(map.userData.range,near.range)
      assert.ok(map.material.map.userData.local)
      assert.ok(map.geometry.attributes.uv.array.every(v=>v>=-1e-5 && v<=1.00001))
    }
    const p=group.getObjectByName('glass').geometry.attributes.position
    const depths=Array.from({length:p.count},(_,j)=>(p.getX(j)-wall.a[0])*wall.normal[0]+(p.getZ(j)-wall.a[1])*wall.normal[1])
    assert.ok(Math.max(...depths)<0,'I vetri sono dietro la parete')
  }
})

test('A Città 2000 il tetto sopra il negozio in salita è chiuso e conserva le collisioni misurate',()=>{
  const {ground}=citta(), buildings=sagome(corner.replace)
  const [b]=buildings.filter(b=>b.id===corner.replace[0])
  const survey=measuredRoof(b,Math.max(...b.ring.map(p=>ground(...p)))-.45)
  for (const mobile of [false,true]) {
    const {object,obstacles}=corner.build(ground,buildings,mobile)
    const expected=survey.obstacles()
    assert.deepEqual(obstacles.slice(0,expected.length),expected)
    levels(object.getObjectByName('walls').parent)
    const eye=new Vector3(-1399.35,282.63,-2276.24)
    for (const point of [[-1406.91,277.42,-2262.65],[-1412.73,277.38,-2266.535],[-1418.425,277.42,-2270.335]]) {
      const target=new Vector3(...point), ray=new Raycaster(eye,target.clone().sub(eye).normalize())
      const hit=ray.intersectObject(object,true)[0]
      assert.ok(hit && hit.point.distanceTo(target)<.01,'Raccordo tra le falde dalla vista segnalata')
    }
    const court=new Raycaster(new Vector3(-1426.8,280,-2256.1),new Vector3(0,-1,0))
    assert.equal(court.intersectObject(object,true).length,0,'Cortile libero sopra il corpo basso')
    const height=z=>new Raycaster(new Vector3(-1305,285,z),new Vector3(0,-1,0)).intersectObject(object,true)[0].point.y
    assert.ok(Math.abs(height(-2266.8)-257.42)<.01,'Sopra il negozio del G22 resta libero il terrazzo')
    assert.ok(height(-2267.8)>267 && height(-2267.8)<268,'Il balcone termina a ridosso del muro arretrato')
  }
})

test('Il fronte su Piazza Parrasio resta sul muro di strada senza spostare il tetto',()=>{
  const {ground}=citta(), fronts=parrasio(ground,true), [b]=sagome(Object.keys(fronts))
  const before=new Scene(), after=new Scene()
  addBuildings(before,[b],ground,true)
  addBuildings(after,[b],ground,true,undefined,undefined,fronts)
  const roof=scene=>scene.getObjectByName('Tetti').geometry.attributes.position.array
  assert.deepEqual(roof(after),roof(before))
  const wall=outline(b.ring,false,b.party)[0], front=after.getObjectByName('Palazzo Arcivescovile')
  assert.equal(front.userData.zone,after.getObjectByName('Tetti').userData.zone)
  const dx=wall.b[0]-wall.a[0], dz=wall.b[1]-wall.a[1], length=Math.hypot(dx,dz)
  let min=Infinity, max=-Infinity, details=0
  front.traverse(o=>{
    if(!o.isMesh) return
    if(o.userData.range<front.userData.range) {
      assert.ok(!o.castShadow)
      details++
    }
    const p=o.geometry.attributes.position
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i)-wall.a[0], z=p.getZ(i)-wall.a[1], d=x*wall.normal[0]+z*wall.normal[1]
      assert.ok(d>=-.001 && d<.45)
      const u=(x*dx+z*dz)/length
      min=Math.min(min,u)
      max=Math.max(max,u)
    }
  })
  assert.ok(details>0 && Math.abs(min)<.001 && Math.abs(max-length)<.001)
})
