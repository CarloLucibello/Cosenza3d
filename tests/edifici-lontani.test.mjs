import assert from 'node:assert/strict'
import test from 'node:test'
import { Color, Scene } from 'three'
import { makeBatch, tri, up } from '../src/buildings.ts'
import { addContext } from '../src/context.ts'
import { blockColours, houseKey, buildingLooks } from '../src/palazzi.ts'
import { roofTriangles } from '../src/roofs.ts'

const area=ring=>Math.abs(ring.reduce((sum,[x,z],i)=>{ const [u,v]=ring[(i+1)%ring.length]; return sum+x*v-u*z },0))/2
const pieces=faces=>faces.reduce((sum,{triangle})=>sum+area(triangle),0)

test('I tetti si dividono in pochi pezzi che coprono il contorno una volta sola',()=>{
  const rectangle=[[0,0],[12,0],[12,8],[0,8]], ell=[[0,0],[14,0],[14,6],[6,6],[6,12],[0,12]]
  // Ridge along x at z = 4: two planes rising towards it.
  const gable=[[0,.5,0],[0,-.5,4]]
  const plain=roofTriangles(rectangle,[],gable)
  assert.equal(plain.length,4)
  assert.ok(Math.abs(pieces(plain)-96)<1e-6)
  const bent=roofTriangles(ell,[],[[0,0,0]])
  assert.ok(Math.abs(pieces(bent)-area(ell))<1e-6)
  assert.ok(bent.length<=4)
  const court=roofTriangles([[0,0],[20,0],[20,20],[0,20]],[[[8,8],[8,12],[12,12],[12,8]]],[[0,0,0]])
  assert.ok(Math.abs(pieces(court)-(400-16))<1e-6)
})

test('I triangoli senza area non entrano nei gruppi di facce',()=>{
  const batch=makeBatch()
  tri(batch,[[0,0,0],[1,0,0],[2,0,0]],{r:1,g:1,b:1},up)
  tri(batch,[[0,0,0],[1,0,0],[1,0,1]],{r:1,g:1,b:1},up)
  assert.equal(batch.positions.length,9)
})

test('Il contesto lontano usa gli stessi vertici con meno angoli e senza gli edifici piccoli',()=>{
  const ground=()=>200
  // 30 × 20 m with a notch of 0.8 m, a tiny hut and a small shed.
  const notched=[[0,0],[10,0],[10,.8],[11,.8],[11,0],[30,0],[30,20],[0,20]], hut=[[40,0],[44,0],[44,4],[40,4]], shed=[[60,0],[66,0],[66,6],[60,6]]
  const scene=new Scene()
  addContext(scene,[[notched,12],[hut,5],[shed,5]],ground,{x:0,z:0,width:100,depth:100},undefined,true)
  const [near,far]=scene.children
  assert.ok(near && far)
  assert.equal(near.userData.range,far.userData.beyond)
  // The version for the distance has its own vertices, without texture coordinates: the windows are lost in the pixels there.
  assert.ok(near.geometry.getAttribute('uv') && !far.geometry.getAttribute('uv'))
  const count=far.geometry.getAttribute('position').count
  assert.ok(far.geometry.index.array.every(v=>v<count))
  assert.ok(count<near.geometry.getAttribute('position').count)
  assert.ok(far.geometry.index.count<near.geometry.index.count)
  // The two small buildings (16 and 36 m²) leave the far version, the large one stays.
  const xs=new Set(Array.from(far.geometry.getAttribute('position').array.filter((_,i)=>i%3===0)))
  assert.ok(xs.has(30) && ![40,44,60,66].some(x=>xs.has(x)))
})

test('Un blocco lontano da solo ha gli angoli e le dimensioni che contano al suo pixel',()=>{
  const ground=()=>200, hall=[[0,0],[20,0],[20,15],[0,15]], shed=[[40,0],[46,0],[46,6],[40,6]]
  for (const [mobile,beyond] of [[true,1200],[false,2600]]) {
    const scene=new Scene(), zone={}
    addContext(scene,[[hall,12],[shed,5]],ground,{x:0,z:0,width:100,depth:100},{zone,beyond},mobile,true)
    assert.equal(scene.children.length,1)
    const [far]=scene.children
    assert.equal(far.userData.beyond,beyond)
    assert.equal(far.userData.zone,zone)
    assert.ok(!far.castShadow && !far.geometry.getAttribute('uv'))
    // 20 × 15 m is some 8 pixels there, 6 × 6 m is two.
    const xs=new Set(Array.from(far.geometry.getAttribute('position').array.filter((_,i)=>i%3===0)))
    assert.ok(xs.has(20) && !xs.has(46))
  }
})

test('Un blocco lontano ha i colori della casa che sostituisce',()=>{
  const b={id:'prova',ring:[[0,0],[12,0],[12,9],[0,9]],h:15,flat:true}, look=buildingLooks([b]).get(houseKey(b)), {wall,roof}=blockColours([b])(b)
  const scene=new Scene()
  addContext(scene,[[b.ring,b.h,{wall,roof}]],()=>0,{x:0,z:0,width:100,depth:100})
  const {color}=scene.children[0].geometry.attributes
  const at=i=>new Color().fromBufferAttribute(color,i), close=(a,c)=>Math.hypot(a.r-c.r,a.g-c.g,a.b-c.b)<1e-6
  assert.ok(close(at(0),wall) && close(at(2),wall) && close(at(color.count-1),look.deck))
  assert.ok(wall.r/look.wall.r>1 && wall.r/look.wall.r<1.5)
})
