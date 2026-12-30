import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { awakeAt } from '../src/crepuscolo.ts'
import { lampKinds, openLamp, packLamp, tints } from '../src/lampada.ts'
import { accendi, lampList } from '../src/lampade.ts'
import { moments, phaseAt } from '../src/sun.ts'

const words=list=>Array.from({length:list.length/4},(_,i)=>openLamp(list,i)).map(lamp=>({...lamp,kind:lampKinds[lamp.kind]}))

test('Una lampada si scrive in quattro numeri e si rilegge al decimetro',()=>{
  const lamp=openLamp(packLamp({kind:'flood',at:[-3120.04,412.26,-6700],radius:12.25,strength:1.5,tint:'red'}),0)
  assert.deepEqual(lamp,{x:-3120,y:412.3,z:-6700,kind:lampKinds.indexOf('flood'),radius:12.25,strength:1.5,tint:tints.indexOf('red')})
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
  assert.equal(words(lampList({...town,scene:new THREE.Scene(),around:[]}).words).length,0,'Senza una mesh vicina non resta una luce sospesa, e quelle dei modelli si prendono una volta sola')
})

test('Le finestre si spengono con la notte e i momenti del cursore cadono dove dicono',()=>{
  assert.ok(awakeAt(21)[0]>.35 && awakeAt(3)[0]<.06 && awakeAt(3)[0]>0)
  assert.ok(Math.abs(awakeAt(24)[0]-awakeAt(0)[0])<1e-9 && Math.abs(awakeAt(24)[1]-awakeAt(0)[1])<1e-9)
  for (const day of [undefined,'2026-06-21','2026-12-21']) for (const {name,hour} of moments(day)) assert.equal(phaseAt(hour,day),name)
})
