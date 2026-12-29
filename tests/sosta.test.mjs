import test from 'node:test'
import assert from 'node:assert/strict'
import { carPose, crowded, outline } from '../src/auto.ts'
import { usaStrade } from '../src/prospetto.ts'
import { roadSurface } from '../src/roadSurface.ts'
import { clearEntrances } from '../src/sosta.ts'

const flat=()=>0, empty=()=>-Infinity
const site={ground:flat,obstacle:empty,sidewalk:empty,walk:()=>Infinity,excluded:()=>false,free:()=>true}
const entrance=x=>({id:'casa',at:[x,0],normal:[0,1],type:'P',width:1.6,level:0})
const car=(x=0,z=1,front=0,ground=flat)=>({matrix:carPose(x,z,front,ground),model:0,paint:0xffa020})

test('Un’auto scorre lungo la facciata, conserva la posa sul pendio e libera la soglia anche nelle collisioni',()=>{
  const ground=(x,z)=>2+x*.08+z*.03
  const parked=car(1.7,1,0,ground),other=car(12,1),matrix=other.matrix,door=entrance(0)
  const fleet=[parked,other]
  const [move]=clearEntrances(fleet,[37,42],[door],{...site,ground})
  assert.equal(move.detection,37)
  assert.deepEqual(move.doors,[door])
  const [x,z]=move.after
  assert.ok(x>2.45 && x<2.7 && z===1)
  assert.deepEqual(parked,car(x,z,0,ground))
  assert.ok(outline(parked).ring.every(([u])=>u>.45))
  assert.equal(other.matrix,matrix)
  assert.deepEqual(clearEntrances(fleet,[37,42],[door],{...site,ground}),[])
})

test('Se un’altra soglia o un passaggio tra auto impedisce di scorrere, si lascia spazio davanti alla casa',()=>{
  for (const neighbor of [true,false]) {
    const mine=car(1.7),next=car(6.5)
    const cars=neighbor?[mine,next]:[mine]
    const doors=neighbor?[entrance(0)]:[entrance(0),entrance(4.2)]
    const [move]=clearEntrances(cars,[],doors,site)
    assert.ok(move.after[1]>=2)
    assert.ok(outline(mine).ring.every(([,z])=>z>.55+.45))
    if (neighbor) assert.equal(crowded([next],...move.after,0,0,.45),false)
  }
})

test('Liberare un portone non chiude il passo carrabile accanto',()=>{
  const garage={...entrance(4.7),type:'R',width:3}
  const [move]=clearEntrances([car(1.7)],[],[entrance(0),garage],site)
  assert.ok(move.after[0]+3.65/2<=4.7-1.1)
  assert.ok(move.after[1]>=2)
  assert.deepEqual(clearEntrances([car(4.7)],[],[garage],site),[])
})

test('La sosta resta invariata se manca spazio o si invaderebbe la corsia',()=>{
  const door=entrance(0)
  for (const constraint of [
    {excluded:()=>true},{free:()=>false},{obstacle:()=>2},{sidewalk:flat},{walk:flat},
    {ground:(x,z)=>z*.5},{surface:(_,z)=>z===1?'asfalto':'erba'},
    {free:(_,z)=>z<2.8}
  ]) {
    const mine=car()
    assert.deepEqual(clearEntrances([mine],[0],[door],{...site,...constraint}),[])
    assert.deepEqual(mine,car())
  }
  usaStrade([[[[-10,4],[10,4]],7]])
  try {
    assert.deepEqual(clearEntrances([car()],[],[door],site),[])
  } finally { usaStrade([]) }
})

test('Si può sostare al bordo della strada ma non sulle strisce o negli stalli riservati',()=>{
  const streets=roadSurface([[[[-20,0],[20,0]],6]],{styles:['street'],crossings:[[0,20]]})
  streets.addParking([{x:6,z:4,dx:1,dz:0,length:8,half:2.5,pitch:2.67}])
  assert.equal(streets.clear('any',[-10,2],.1,true),true)
  assert.equal(streets.clear('any',[0,2],.1,true),false)
  assert.equal(streets.clear('any',[9,2],.1,true),false)
  assert.equal(streets.clear(undefined,[-10,2],.1,true),false)
})
