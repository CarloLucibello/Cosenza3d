import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { awakeAt } from '../src/crepuscolo.ts'
import { lampKinds, openLamp, packLamp, tints } from '../src/lampada.ts'
import { accendi, lampList } from '../src/lampade.ts'
import { lampGap, lightLanes } from '../src/stradeLontane.ts'
import { moments, phaseAt } from '../src/sun.ts'

const words=list=>Array.from({length:list.length/4},(_,i)=>openLamp(list,i)).map(lamp=>({...lamp,kind:lampKinds[lamp.kind]}))

test('Una lampada si scrive in quattro numeri e si rilegge al decimetro',()=>{
  const lamp=openLamp(packLamp({kind:'flood',at:[-3120.04,412.26,-6700],radius:12.25,strength:1.5,tint:'red'}),0)
  assert.deepEqual(lamp,{x:-3120,y:412.3,z:-6700,kind:lampKinds.indexOf('flood'),radius:12.25,strength:1.5,tint:tints.indexOf('red'),turn:0,bank:Infinity})
  const {turn,bank,radius}=openLamp(packLamp({kind:'street',at:[0,0,0],bank:[13,7.2]}),0)
  assert.deepEqual([turn,bank,radius],[13,7,24])
  assert.ok(lampKinds.length<=8,'Il tipo sta in tre bit')
})

test('Le vie hanno una luce ogni trenta metri circa, su un palo oltre il bordo o su un muro, dove c’è chi abita e dove non c’è già un lampione',()=>{
  const scene=new THREE.Scene(), post=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),1)
  post.name='Lampioni'
  post.setMatrixAt(0,new THREE.Matrix4().setPosition(50,200,3))
  // The mesh of the reliefs that lends its call to the posts.
  const reliefs=new THREE.Mesh(new THREE.BoxGeometry(400,20,60).translate(150,205,0),new THREE.MeshLambertMaterial())
  reliefs.geometry.deleteAttribute('uv')
  reliefs.geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(72),3))
  Object.assign(reliefs,{name:'Rilievi delle aperture',userData:{zone:new THREE.Box3().setFromObject(reliefs)}})
  scene.add(post,reliefs)
  const street=[[[0,0],[300,0]],7], lane=[[[0,14],[300,14]],3], far=[[[0,900],[300,900]],7], motorway=[[[0,60],[300,60]],11], roads=[street,lane,far,motorway]
  const houses=Array.from({length:10},(_,i)=>({ring:[[30*i,17],[30*i+30,17],[30*i+30,29],[30*i,29]],top:215}))
  const solid=(x,z)=>x>=0 && x<=300 && z>=17 && z<=29?215:-Infinity, tree=(x,z)=>Math.hypot(x-100,z+3.95)<4
  accendi('beacon',[10,300,10],{tint:'red'})
  const town={scene,roads,kinds:new Map([[street,'street'],[lane,'street'],[far,'street'],[motorway,'motorway']]),ground:()=>200,solid,houses,area:{x:0,z:0,width:4000,depth:4000},
    onFoot:()=>false,free:(_road,x,z)=>!tree(x,z),mobile:true,around:[3000,-3000]}
  const before=reliefs.geometry.index.count, {center,radius}=reliefs.geometry.boundingSphere??(reliefs.geometry.computeBoundingSphere(),reliefs.geometry.boundingSphere)
  const {words:list,obstacles}=lampList(town), lamps=words(list), own=lamps.filter(l=>l.kind==='hung')
  assert.deepEqual(lamps.filter(l=>l.kind!=='hung').map(l=>l.kind).sort(),['beacon','far','street'])
  const wide=own.filter(l=>Math.abs(l.z)<4), narrow=own.filter(l=>l.z>10)
  assert.ok(wide.length>=6 && wide.length<=11 && narrow.length>=2 && wide.length+narrow.length===own.length,`${wide.length} e ${narrow.length} luci in 300 m`)
  for (const {x,y,z} of own) assert.ok(y>205 && solid(x,z)===-Infinity && Math.hypot(x-51.1,z-3)>18)
  assert.ok(narrow.some(l=>l.z>14 && l.z<17),'Dove il muro è vicino la luce pende dal muro')
  for (const {ring} of obstacles) {
    const x=(ring[0][0]+ring[2][0])/2, z=(ring[0][1]+ring[2][1])/2
    assert.ok(Math.abs(z)>3.5 && Math.abs(z-14)>1.5 && solid(x,z)===-Infinity && !tree(x,z),'I pali stanno fuori dalla carreggiata e dagli alberi')
  }
  assert.ok(obstacles.length>=wide.length)
  assert.ok((reliefs.geometry.index.count-before)/3<=24*own.length,'Al più 24 triangoli per lampione sul telefono')
  assert.ok(reliefs.geometry.boundingSphere.center.equals(center) && reliefs.geometry.boundingSphere.radius===radius,'La mesh che li ospita entra in vista come prima')
  accendi('hung',[1900,205,1900])
  const alone=lampList({...town,scene:new THREE.Scene(),around:[]}), light=words(alone.words)
  assert.deepEqual(light.filter(l=>l.kind!=='bare').map(l=>[l.kind,l.x]),[['hung',1900]],'Una lampada modellata resta com’è')
  assert.ok(light.length>own.length && !alone.obstacles.length,'Senza una mesh vicina non resta un palo, ma la luce sì, e quelle dei modelli si prendono una volta sola')
})

test('La luce di un lampione si ferma dove comincia il pendio',()=>{
  const street=[[[0,0],[300,0]],7], houses=Array.from({length:10},(_,i)=>({ring:[[30*i,-30],[30*i+10,-30],[30*i+10,-20]],top:215}))
  const town={scene:new THREE.Scene(),roads:[street],kinds:new Map([[street,'street']]),solid:()=>-Infinity,houses,area:{x:0,z:0,width:4000,depth:4000},onFoot:()=>false,free:()=>true,mobile:false}
  assert.ok(words(lampList({...town,ground:()=>200}).words).every(l=>l.bank===Infinity))
  // Half a metre for each metre, from five metres beyond the axis.
  const lamps=words(lampList({...town,ground:(_x,z)=>200+Math.max(0,z-5)*.5}).words)
  assert.ok(lamps.length>5)
  for (const {z,turn,bank} of lamps) assert.ok(turn===4 && z+bank>10 && z+bank<14,`${turn}, ${z+bank}`)
})

test('Le strade lontane hanno un lampione ogni 34 metri dove ci sono case, fuori dalla città',()=>{
  const homes=Array.from({length:12},(_,i)=>[2100+20*i,12]), lanes=lightLanes([{kind:0,width:6,path:[[1500,0],[3500,0]]},{kind:3,width:11,path:[[1500,30],[3500,30]]}],homes)
  const lamps=words(lampList({scene:new THREE.Scene(),roads:[],kinds:new Map(),ground:()=>200,solid:()=>-Infinity,houses:[],area:{x:0,z:0,width:4000,depth:4000},onFoot:()=>false,free:()=>true,mobile:true,lanes,around:[2105,10,3300,10]}).words)
  const along=lamps.filter(l=>l.kind==='road').map(l=>l.x).sort((a,b)=>a-b)
  assert.ok(along.length>=5 && along[0]>2000 && along.at(-1)<2500,along.join(' '))
  for (let i=1;i<along.length;i++) assert.ok(Math.abs(along[i]-along[i-1]-lampGap)<=1)
  assert.deepEqual(lamps.filter(l=>l.kind==='far').map(l=>l.x),[3300],'Una casa accanto a un lampione non ha una luce sua')
})

test('Le finestre si spengono con la notte e i momenti del cursore cadono dove dicono',()=>{
  assert.ok(awakeAt(21)[0]>.35 && awakeAt(3)[0]<.06 && awakeAt(3)[0]>0)
  assert.ok(Math.abs(awakeAt(24)[0]-awakeAt(0)[0])<1e-9 && Math.abs(awakeAt(24)[1]-awakeAt(0)[1])<1e-9)
  for (const day of [undefined,'2026-06-21','2026-12-21']) for (const {name,hour} of moments(day)) assert.equal(phaseAt(hour,day),name)
})
