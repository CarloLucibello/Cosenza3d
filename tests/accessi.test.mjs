import assert from 'node:assert/strict'
import test from 'node:test'
import { Color, Scene } from 'three'
import { addAccesses, collectEntrances, flight } from '../src/accessi.ts'
import { city } from '../src/areas.ts'
import { coveredGround, coverReader } from '../src/coperto.ts'
import { usaStrade } from '../src/prospetto.ts'
import { walkingSurface } from '../src/walk/surface.ts'

const door={at:[0,0],normal:[1,0],width:2.2,level:100.08,id:'base',edificio:'E000001',lato:2,campata:1,type:'P',tone:new Color('#c8c0b0')}
const ground=x=>100-.4*x
const sidewalk=x=>x<5.2?-Infinity:ground(x)+.12
const wall={ring:[[-2,-4],[0,-4],[0,4],[-2,4]],top:105}

function build(entries=[door],options={}) {
  const scene=new Scene(), g=options.ground??ground, sw=options.sidewalk??sidewalk, covered=coveredGround(scene,g)
  const road=options.road??8
  usaStrade([[[[road,-100],[road,100]],4]])
  const survey=collectEntrances(g)
  survey.entries.push(...entries)
  survey.openings.push(...entries,...options.openings??[])
  const solids=addAccesses(scene,survey,{ground:g,sidewalk:sw,structures:[wall],barriers:[],furniture:[],plants:[],mobile:false,covered,...options})
  const walk=walkingSurface({area:city,ground:g,floor:g,buildings:[wall,...solids],barriers:[],bridges:[],trees:[],furniture:[],sidewalk:sw})
  return {scene,solids,walk,paved:coverReader(covered)}
}

test('Pedate contigue anche in salita, nessuna scala se la scarpata è troppo ripida',()=>{
  const steps=flight(.34,4,t=>.4*t)
  assert.ok(steps.length>2)
  for (const [k,step] of steps.entries()) {
    assert.ok(step.to-step.from>=.249)
    assert.ok(step.top>.4*step.to)
    if (!k) continue
    assert.equal(step.from,steps[k-1].to)
    const rise=step.top-steps[k-1].top
    assert.ok(rise>0 && rise<=.186)
  }
  assert.deepEqual(flight(0,3,t=>-.95*t),[])
})

test('La scala finisce sul marciapiede e si cammina sulle stesse quote della mesh',()=>{
  const {scene,solids,walk,paved}=build()
  const steps=solids.filter(o=>o.tread)
  for (const o of solids) {
    assert.equal(o.edificio,door.edificio)
    assert.deepEqual(o.origine,{tipo:'accesso',parte:'base',lato:2,campata:1})
  }
  assert.ok(steps.length>4)
  assert.ok(paved(2,0))
  const positions=scene.children[0].geometry.attributes.position
  const heights=new Set(Array.from({length:positions.count},(_,i)=>positions.getY(i)))
  for (const {ring,top} of steps) {
    const [a,,c]=ring
    assert.equal(walk(Math.max(.5,(a[0]+c[0])/2),0),top)
    assert.ok(heights.has(Math.fround(top)))
  }
  const end=steps.at(-1).ring[2][0]
  assert.ok(end>=5.2 && end<5.36)
  assert.equal(walk(end+.1,0),sidewalk(end+.1))
  for (let x=.5;x<end+.2;x+=.14) assert.ok(Math.abs(walk(x+.14,0)-walk(x,0))<=.36)
  assert.equal(walk(2,.76),-Infinity)
  assert.equal(walk(.4,0),-Infinity)
})

test('Le campate vicine hanno un solo accesso e conservano la quota delle proprie soglie',()=>{
  const shop={...door,at:[0,2.2],type:'S',campata:2,level:100.21}
  const {walk,solids}=build([door,shop])
  assert.equal(walk(.55,0),door.level+.045)
  assert.equal(walk(.55,2.2),shop.level+.045)
  assert.deepEqual(solids.filter(s=>s.tread && s.ring[0][0]===0).map(s=>s.origine.campata),[1,2])
  assert.equal(walk(3,2.2),ground(3))
})

test('Nessuna scala attraverso un ostacolo, un albero o una pavimentazione modellata',()=>{
  const furniture=[{ring:[[2,0],[2,.4],[2.5,.4],[2.5,0]],top:103}]
  assert.equal(build([door],{furniture}).solids.length,0)
  assert.equal(build([door],{plants:[[2,100,0,0,9]]}).solids.length,0)
  assert.equal(build([door],{covered:coveredGround(new Scene(),ground).fill(255)}).solids.length,0)
})

test('Il raccordo a raso attraversa la terra libera fino al marciapiede',()=>{
  const g=x=>100-.46*Math.min(Math.max(x,0),1.25)
  const sw=x=>x>=4.3?g(x)+.12:-Infinity
  const entry={...door,level:100.15}
  const options={ground:g,sidewalk:sw,groundKind:()=>'terra'}
  const path=build([entry],options)
  assert.ok(path.solids.length>1)
  assert.ok(path.paved(3,0))
  for (let x=2;x<4.4;x+=.14) assert.ok(Math.abs(path.walk(x+.14,0)-path.walk(x,0))<=.36)
  for (const blocked of [
    {furniture:[{ring:[[2.7,-.1],[2.7,.1],[3,.1],[3,-.1]],top:102}]},
    {groundKind:x=>x<2?'terra':'asfalto'},
    {groundKind:x=>x<2.45?'asfalto':'terra'},
  ]) {
    const clearSteps=build([entry],{...options,...blocked})
    assert.deepEqual(path.solids,clearSteps.solids)
    assert.ok(!clearSteps.paved(3,0))
    assert.ok(path.scene.children[0].geometry.attributes.position.count>clearSteps.scene.children[0].geometry.attributes.position.count)
  }
})

// A raised threshold over flat ground, with a parapet that leaves no room for the flight.
const parapet={ring:[[1.8,-4],[1.8,4],[2,4],[2,-4]],top:103}
const raised={...door,level:100.45}, flat={ground:()=>100,sidewalk:()=>-Infinity,furniture:[parapet]}

test('Davanti alla soglia alta restano i gradini bassi quando la scala non ha posto',()=>{
  const {solids,walk}=build([raised],flat)
  assert.deepEqual(solids.map(s=>[+s.ring[0][0].toFixed(2),+s.ring[2][0].toFixed(2),+s.top.toFixed(3)]),[[0,.6,100.33],[.6,.9,100.165]])
  assert.ok(solids.every(s=>s.tread && Math.abs(Math.abs(s.ring[0][1])-.825)<1e-9))
  assert.equal(walk(.55,0),solids[0].top)
  for (const other of [{...raised,type:'S'},{...door,level:100.3}]) assert.equal(build([other],flat).solids.length,0)
})

test('Niente gradini bassi coperti dal terreno, sulla carreggiata, su un ostacolo o davanti a un’altra apertura',()=>{
  const post={ring:[[.6,0],[.6,.4],[1,.4],[1,0]],top:103}
  const built=options=>build([raised],{...flat,...options}).solids.length
  assert.ok(built({ground:(x,z)=>100+.1*Math.max(0,z)}))
  assert.equal(built({ground:(x,z)=>100+.35*Math.max(0,z)}),0)
  assert.equal(built({ground:(x,z)=>100-.2*Math.max(0,-z)}),0)
  assert.equal(built({road:2}),0)
  assert.equal(built({drawn:()=>100.2}),0)
  assert.equal(built({furniture:[parapet,post]}),0)
  assert.equal(built({openings:[{at:[1.5,0],normal:[-1,0],width:2.2}]}),0)
})

test('La pietra dei gradini bassi non è più chiara del muro, salvo il bordo consumato',()=>{
  const light=(r,g,b)=>.2126*r+.7152*g+.0722*b
  for (const tone of ['#403830','#f0ead8']) {
    const wall=new Color(tone), {scene}=build([{...raised,tone:wall}],flat)
    const {array}=scene.children[0].geometry.attributes.color
    let palest=0
    for (let i=0;i<array.length;i+=3) palest=Math.max(palest,light(array[i],array[i+1],array[i+2]))
    const grey=new Color('#93908a')
    assert.ok(palest<=1.151*Math.min(light(wall.r,wall.g,wall.b),light(grey.r,grey.g,grey.b)))
  }
})
