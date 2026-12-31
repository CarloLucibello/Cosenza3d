import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, BoxGeometry, BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial, Scene, SphereGeometry, Texture, Vector3, Triangle } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bake, distant, models, pixels, settings, simplify, slack } from '../src/blocchi/lontano.ts'

const mobile=settings(true)

// A ball with small ornaments: curved, a bit over a thousand triangles, and details under the error.
function ornate(x=0,z=0) {
  const parts=[new SphereGeometry(8,32,20)]
  for (let i=0;i<12;i++) parts.push(new BoxGeometry(.2,.2,.2).translate(8.3*Math.cos(i),8.3*Math.sin(i)*.5,8.3*Math.sin(i)*.8))
  const geometry=mergeGeometries(parts.map(g=>g.toNonIndexed()))
  geometry.translate(x,0,z)
  return geometry
}
const house=(x,z,{cast=true,material=new MeshLambertMaterial({color:0xc08060})}={})=>{
  const mesh=new Mesh(ornate(x,z),material)
  mesh.castShadow=cast
  mesh.receiveShadow=true
  return mesh
}
const drawn=mesh=>mesh.geometry.index?mesh.geometry.index.count/3:mesh.geometry.attributes.position.count/3
const children=scene=>scene.children.filter(o=>o.isMesh)

function distance(point,geometry) {
  const {position}=geometry.attributes, index=geometry.index.array, triangle=new Triangle(), found=new Vector3()
  let best=Infinity
  for (let i=0;i<index.length;i+=3) {
    triangle.set(new Vector3().fromBufferAttribute(position,index[i]),new Vector3().fromBufferAttribute(position,index[i+1]),new Vector3().fromBufferAttribute(position,index[i+2]))
    best=Math.min(best,triangle.closestPointToPoint(point,found).distanceTo(point))
  }
  return best
}

test('La versione per la distanza resta entro l’errore dalla superficie e perde i dettagli sotto il pixel',async t=>{
  const original=house(0,0), soup=await simplify(bake([original]),mobile.error)
  const result=new BufferGeometry().setIndex(new BufferAttribute(soup.index,1))
  result.setAttribute('position',new BufferAttribute(soup.attributes.position.array,3))
  const before=drawn(original), after=soup.index.length/3
  t.diagnostic(`${before} triangoli, ${after} dopo`)
  assert.ok(after<before*.5,'Si dimezza almeno')
  const {position}=original.geometry.attributes, point=new Vector3()
  let worst=0
  for (let i=0;i<position.count;i+=7) {
    point.fromBufferAttribute(position,i)
    // The ornaments themselves, which are 0.4 m off the ball, may be left out; the ball must be kept within the error.
    if (Math.abs(point.length()-8)<1e-3) worst=Math.max(worst,distance(point,result))
  }
  assert.ok(worst<=mobile.reach/pixels(true),'Scarto massimo '+worst.toFixed(3)+' m, un pixel a '+mobile.reach+' m')
})

test('Ogni mesh da vicino ha la sua versione per la distanza, e una sola delle due proietta l’ombra',async()=>{
  const scene=new Scene(), material=new MeshLambertMaterial({color:0xc08060})
  const near=[house(0,0,{material}),house(120,40,{material}),house(400,10,{material}),house(2600,0,{material}),house(130,60,{cast:false})]
  const cast=near.map(m=>m.castShadow)
  scene.add(...near)
  const made=await models(scene,mobile)
  // Square of the first four houses: one version for the distance of those that cast and one of the other; the far house has its own.
  assert.equal(made.length,3)
  assert.equal(new Set(near.map(m=>m.userData.zone)).size,2)
  near.forEach((mesh,i)=>{
    assert.equal(mesh.userData.range,mobile.reach)
    const twins=made.filter(m=>m.userData.zone===mesh.userData.zone && m.userData.beyond===mesh.userData.range && m.castShadow===cast[i])
    assert.equal(twins.length,1,'Una sola versione per la distanza')
    // The shadow map takes the version for the distance only; on phones the full one casts in the sharp map.
    assert.equal(mesh.castShadow,cast[i])
    assert.equal(twins[0].castShadow,cast[i])
    if (cast[i]) assert.deepEqual([mesh.userData.shadow,twins[0].userData.shadow],['sharp','wide'])
  })
  const plain=new Scene(), one=house(0,0)
  plain.add(one)
  const [far]=await models(plain,settings(false))
  assert.deepEqual([one.castShadow,far.castShadow,far.userData.shadow],[false,true,undefined])
  // The zone holds every full mesh of its square.
  for (const mesh of near) {
    mesh.geometry.computeBoundingBox()
    assert.ok(mesh.userData.zone.containsBox(mesh.geometry.boundingBox))
  }
  // The version for the distance is drawn by fewer triangles than the full meshes of its square.
  const [first]=made
  assert.ok(drawn(first)<near.slice(0,3).reduce((n,m)=>n+drawn(m),0)*.5)
})

test('Le celle delle facciate non si mescolano e nulla di non interpolabile viene semplificato',async()=>{
  const scene=new Scene(), cells=new MeshLambertMaterial({vertexColors:true})
  cells.userData.recipe=[['celle']]
  const facade=new Mesh(new BoxGeometry(10,10,10,8,8,8),cells)
  facade.geometry.setAttribute('color',new BufferAttribute(new Float32Array(facade.geometry.attributes.position.count*3).fill(1),3))
  facade.castShadow=true
  scene.add(facade)
  assert.equal((await models(scene,mobile)).length,0)
  assert.equal(facade.userData.range,undefined,'Il rilievo con le celle resta com’è')
  assert.ok(facade.castShadow)

  // Two coplanar patches with the uv of two cells, far apart in v, that share their edge.
  const grid=(v)=>{
    const g=new BoxGeometry(10,0,10,4,0,4).deleteAttribute('normal')
    const uv=g.attributes.uv
    for (let i=0;i<uv.count;i++) uv.setY(i,v+uv.getY(i))
    return g
  }
  const left=new Mesh(grid(0).translate(-5,0,0),new MeshLambertMaterial({}))
  const right=new Mesh(grid(32).translate(5,0,0),left.material)
  const soup=bake([left,right].map(m=>{ m.geometry.computeVertexNormals(); return m }))
  const out=await simplify(soup,.5)
  const {position,uv}=out.attributes, cellOf=i=>Math.floor(uv.array[2*i+1]/16)
  assert.ok(out.index.length/3<soup.index.length/3,'Si semplifica')
  for (let i=0;i<out.index.length;i+=3) {
    const cell=new Set([0,1,2].map(k=>cellOf(out.index[i+k])))
    // A triangle may not have corners in both cells, unless it lies on the edge between them.
    const xs=[0,1,2].map(k=>position.array[3*out.index[i+k]])
    assert.ok(cell.size===1 || xs.every(x=>Math.abs(x)<1e-6),'Un triangolo mescola due celle')
  }
})

test('Il risultato non dipende dagli identificatori delle texture, che cambiano a ogni esecuzione',async()=>{
  const run=async()=>{
    const scene=new Scene(), a=new MeshLambertMaterial({map:new Texture()}), b=new MeshLambertMaterial({map:new Texture()})
    for (const [i,material] of [a,b,a,b].entries()) scene.add(Object.assign(house(60*i,0,{material}),{name:'casa'+i%2}))
    return (await models(scene,mobile)).map(m=>[m.name,drawn(m)].join())
  }
  assert.deepEqual(await run(),await run())
})

test('Le soglie seguono il pixel: un telefono vede 500 pixel, un computer 1000',()=>{
  assert.equal(pixels(true)*2,pixels(false))
  // From the distance of the full version the error is under a pixel, on phones and on computers.
  for (const m of [true,false]) assert.ok(settings(m).error*slack<=settings(m).reach/pixels(m)+1e-9)
})

test('Sul telefono la mappa larga delle ombre prende i muri lontani e lascia a quella nitida ciò che si vede solo da vicino',async()=>{
  const build=()=>{
    const scene=new Scene(), zone=new Box3(new Vector3(-20,-20,-20),new Vector3(20,20,20))
    const add=(name,cast,data)=>{ const mesh=new Mesh(new BoxGeometry(12,9,10),new MeshLambertMaterial()); Object.assign(mesh,{name,castShadow:cast,userData:data}); scene.add(mesh); return mesh }
    return {scene,railing:add('Ringhiere',true,{zone,range:180}),near:add('walls',true,{zone,range:230}),far:add('walls',false,{zone,beyond:230}),roof:add('Tetti',true,{zone,range:1200})}
  }
  const phone=build(), computer=build()
  await distant(phone.scene,true)
  await distant(computer.scene,false)
  const casting=({castShadow,userData})=>[castShadow,userData.shadow]
  assert.deepEqual([phone.railing,phone.near,phone.far,phone.roof].map(casting),[[true,'sharp'],[true,'sharp'],[true,'wide'],[true,undefined]])
  assert.deepEqual([computer.railing,computer.near,computer.far,computer.roof].map(casting),[[true,undefined],[true,undefined],[false,undefined],[true,undefined]])
})
