import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { compact, latticeStep } from '../src/compact.ts'

let seed=7
const rand=()=>(seed=(seed*1664525+1013904223)>>>0)/2**32

// A box-like soup of triangles with normals and colours, spread over `size` metres from `at`.
function soup(count,size,at=[0,200,0],bright=1) {
  const position=new Float32Array(9*count), normal=new Float32Array(9*count), color=new Float32Array(9*count)
  for (let t=0;t<count;t++) {
    const base=at.map((v,k)=>v+rand()*size*(k===1?.1:1)), n=new THREE.Vector3(rand()-.5,rand()-.5,rand()-.5).normalize()
    const c=[rand()*bright,rand()*bright*.5,rand()*.05]
    for (let k=0;k<3;k++) {
      base.forEach((v,j)=>{ position[9*t+3*k+j]=v+(rand()-.5)*3 })
      n.toArray(normal,9*t+3*k)
      color.set(c,9*t+3*k)
    }
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.BufferAttribute(position,3))
  g.setAttribute('normal',new THREE.BufferAttribute(normal,3))
  g.setAttribute('color',new THREE.BufferAttribute(color,3))
  return g
}

// Position in the world as the vertex shader computes it, including the fine bits.
function placed(mesh,i) {
  const {position,fine}=mesh.geometry.attributes, bits=fine?fine.data.array[4*i+3]:0
  const p=new THREE.Vector3(position.getX(i),position.getY(i),position.getZ(i))
  if (fine) p.add(new THREE.Vector3(bits&31,(bits>>5)&31,(bits>>10)&31).divideScalar(32*65535))
  return p.applyMatrix4(mesh.matrixWorld)
}
const shaded=(mesh,i)=>{
  const {color}=mesh.geometry.attributes
  return [0,1,2].map(k=>[mesh.material.color.r,mesh.material.color.g,mesh.material.color.b][k]*(color.array[4*i+k]/255)**2)
}
const decodedNormal=(mesh,i)=>{
  const {normal}=mesh.geometry.attributes
  return new THREE.Vector3(normal.getX(i),normal.getY(i),normal.getZ(i)).normalize()
}

test('Le posizioni stanno su un reticolo allineato al mondo e il passo dipende dall’estensione',()=>{
  assert.deepEqual([200,255,300,511,900,1023,1500,4000,8000,9000].map(latticeStep),[1/256,1/256,1/128,1/128,1/64,1/64,1/32,1/16,1/8,0])
})

test('La compattazione conserva posizioni, colori e normali entro la precisione dichiarata',async ()=>{
  const scene=new THREE.Scene(), lit=()=>new THREE.MeshLambertMaterial({vertexColors:true})
  const cases=[[40,10,0],[40,300,0],[60,900,0],[40,3000,0],[40,12000,0]].map(([count,size])=>{
    const original=soup(count,size,[-1500+size,210,-2000]), mesh=new THREE.Mesh(original.clone(),lit())
    scene.add(mesh)
    return {mesh,original,size}
  })
  const turned=new THREE.Mesh(soup(40,50,[100,200,-300]),lit())
  turned.position.set(5.5,-3,12); turned.rotation.set(.3,1.1,-.2); turned.scale.set(1,2,1.5)
  const frozen=new THREE.Mesh(soup(40,50,[100,200,-300]),lit())
  frozen.matrixAutoUpdate=false
  frozen.matrix.makeRotationY(.7).setPosition(3,0,-8)
  const bright=new THREE.Mesh(soup(40,80,[0,200,0],4.5),lit())
  bright.material.color.setRGB(.8,.5,.3)
  const others=[turned,frozen,bright]
  for (const mesh of others) scene.add(mesh)
  scene.updateMatrixWorld(true)
  const reference=[...cases.map(c=>c.mesh),...others].map(mesh=>{
    const g=mesh.geometry, c=mesh.material.color, p=g.attributes.position, local=new THREE.Box3().setFromBufferAttribute(p)
    return {mesh,
      extent:Math.max(...local.getSize(new THREE.Vector3()).toArray()),
      reach:Math.max(mesh.scale.x,mesh.scale.y,mesh.scale.z),
      world:Array.from({length:p.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)),
      color:Array.from({length:p.count},(_,i)=>[c.r*g.attributes.color.getX(i),c.g*g.attributes.color.getY(i),c.b*g.attributes.color.getZ(i)]),
      normal:Array.from({length:p.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)).normalize()),
      before:c.clone()}
  })
  await compact(scene)
  const normalMatrix=new THREE.Matrix3()
  for (const {mesh,extent,reach,world,color,normal,before} of reference) {
    const g=mesh.geometry, step=latticeStep(extent)
    if (!step) {
      assert.ok(g.attributes.position.array instanceof Float32Array,'Troppo largo: resta in virgola mobile')
      continue
    }
    assert.ok(g.attributes.position.data.array instanceof Uint16Array)
    assert.equal(g.attributes.normal.data.array.length,4*g.attributes.normal.count,'passo multiplo di 4 byte')
    assert.equal(g.attributes.color.data.array.length,4*g.attributes.color.count)
    // Within half a fine step of the original point, in the local frame of the mesh.
    for (let i=0;i<world.length;i++) assert.ok(placed(mesh,i).distanceTo(world[i])<=reach*step/32*.87+1e-6,'posizione '+i)
    const after=[mesh.material.color.r,mesh.material.color.g,mesh.material.color.b]
    for (let i=0;i<color.length;i++) shaded(mesh,i).forEach((v,k)=>
      assert.ok(Math.abs(v-color[i][k])<=after[k]*(Math.sqrt(color[i][k]/after[k])/255+2e-5),'colore '+i+' '+v+' '+color[i][k]))
    normalMatrix.getNormalMatrix(mesh.matrixWorld)
    for (let i=0;i<normal.length;i++) {
      const n=decodedNormal(mesh,i).applyMatrix3(normalMatrix).normalize()
      assert.ok(n.angleTo(normal[i])<.012,'normale '+i)
    }
    // The bounds seen by the renderer enclose every vertex.
    const sphere=g.boundingSphere.clone().applyMatrix4(mesh.matrixWorld)
    for (const p of world) assert.ok(sphere.distanceToPoint(p)<=1e-6,'sfera')
    assert.ok(after.every((v,k)=>v>=[before.r,before.g,before.b][k]-1e-9))
  }
  // A colour above 1 moved into the material: the product is unchanged, the vertices fit 8 bits.
  const {r,g,b}=bright.material.color
  assert.ok(r/.8>3.5 && r/.8<4.6 && g/.5>1.7 && g/.5<2.3 && Math.abs(b/.3-1)<1e-9)
})

test('Gli attributi condivisi restano condivisi e gli intervalli di disegno indicano gli stessi triangoli',async ()=>{
  const scene=new THREE.Scene(), whole=soup(90,600,[-700,205,-900]), material=new THREE.MeshLambertMaterial({vertexColors:true})
  const near=new THREE.BufferGeometry(), far=new THREE.BufferGeometry()
  for (const g of [near,far]) for (const [name,a] of Object.entries(whole.attributes)) g.setAttribute(name,a)
  near.setDrawRange(30*3,20*3)
  const meshes=[near,far].map(g=>new THREE.Mesh(g,material))
  meshes.forEach(m=>scene.add(m))
  const original=Array.from({length:90*3},(_,i)=>new THREE.Vector3().fromBufferAttribute(whole.attributes.position,i))
  await compact(scene)
  for (const name of ['position','normal','color','fine']) assert.equal(near.attributes[name],far.attributes[name],name+' condiviso')
  assert.deepEqual([near.drawRange.start,near.drawRange.count],[90,60])
  // The sphere of each geometry follows the same lattice as the mesh transform.
  assert.deepEqual(meshes[0].matrix.elements,meshes[1].matrix.elements)
  for (let i=near.drawRange.start;i<near.drawRange.start+near.drawRange.count;i++) assert.ok(placed(meshes[0],i).distanceTo(original[i])<.0004)
})

test('Le facce fatte di due triangoli si saldano e gli intervalli di disegno indicano ancora gli stessi triangoli',async ()=>{
  const quads=40, position=[], normal=[], color=[], uv=[]
  for (let q=0;q<quads;q++) {
    const x=rand()*200-1200, z=rand()*200-900, h=1+rand(), c=[rand(),rand(),rand()]
    const corner=[[x,201,z],[x+h,201,z],[x+h,202,z],[x,202,z]]
    for (const k of [0,1,2,0,2,3]) {
      position.push(...corner[k]); normal.push(0,0,1); color.push(...c); uv.push(k%2,k>>1)
    }
  }
  const whole=new THREE.BufferGeometry()
  whole.setAttribute('position',new THREE.Float32BufferAttribute(position,3))
  whole.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3))
  whole.setAttribute('color',new THREE.Float32BufferAttribute(color,3))
  whole.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  const near=new THREE.BufferGeometry()
  for (const [name,a] of Object.entries(whole.attributes)) near.setAttribute(name,a)
  near.setDrawRange(12*6,10*6)
  // The version for the distance picks some faces with an index of its own.
  const far=new THREE.BufferGeometry(), picked=[3,4,5,60,61,62,237,238,239]
  for (const [name,a] of Object.entries(whole.attributes)) far.setAttribute(name,a)
  far.setIndex(picked)
  const scene=new THREE.Scene(), material=new THREE.MeshLambertMaterial({vertexColors:true})
  const meshes=[whole,near,far].map(g=>new THREE.Mesh(g,material))
  meshes.forEach(m=>scene.add(m))
  await compact(scene)
  assert.equal(whole.attributes.position.count,4*quads,'quattro vertici per faccia')
  assert.ok(whole.index.array instanceof Uint16Array)
  assert.equal(near.index,whole.index,'indice condiviso')
  assert.deepEqual([near.drawRange.start,near.drawRange.count],[72,60])
  for (let i=near.drawRange.start;i<near.drawRange.start+near.drawRange.count;i++) {
    const v=near.index.array[i], at=new THREE.Vector3(position[3*i],position[3*i+1],position[3*i+2])
    assert.ok(placed(meshes[1],v).distanceTo(at)<.002,'vertice '+i)
    assert.deepEqual([near.attributes.uv.getX(v),near.attributes.uv.getY(v)],[uv[2*i],uv[2*i+1]])
  }
  assert.equal(far.attributes.position,whole.attributes.position,'la versione lontana usa gli stessi vertici saldati')
  picked.forEach((i,k)=>assert.equal(far.index.getX(k),whole.index.getX(i)))
})

test('Istanze e shader propri restano come sono, salvo normali e colori',async ()=>{
  const scene=new THREE.Scene(), g=soup(20,5), position=g.getAttribute('position')
  const instanced=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({vertexColors:true}),3)
  const custom=new THREE.Mesh(soup(20,5),new THREE.ShaderMaterial())
  scene.add(instanced,custom)
  await compact(scene)
  assert.equal(g.getAttribute('position'),position)
  assert.ok(custom.geometry.attributes.position.array instanceof Float32Array)
  assert.ok(g.attributes.normal.data.array instanceof Int8Array)
  assert.ok(g.attributes.color.data.array instanceof Uint8ClampedArray)
  assert.ok(instanced.boundingSphere,'limite delle istanze calcolato prima di liberare le matrici')
})

test('Dopo il caricamento sulla GPU gli array escono da JavaScript, tranne i dati che cambiano',async ()=>{
  const scene=new THREE.Scene(), g=soup(30,50).setIndex([0,1,2,3,4,5])
  g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(90*2/3*3),2))
  const live=new THREE.BufferAttribute(new Float32Array(90),1).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('live',live)
  scene.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true})))
  await compact(scene)
  for (const a of Object.values(g.attributes)) (a.data??a).onUploadCallback()
  g.index.onUploadCallback()
  assert.equal(g.attributes.position.array,null)
  assert.equal(g.attributes.uv.array,null)
  assert.equal(g.index.array,null)
  assert.ok(live.array instanceof Float32Array)
  assert.equal(g.attributes.position.count,90,'il conteggio resta')
})

test('I colori sono radici quadrate in 8 bit e lo shader li eleva al quadrato',async ()=>{
  const chunk=THREE.ShaderChunk
  await compact(new THREE.Scene())
  assert.match(chunk.color_vertex,/vColor\.rgb \*= color\.rgb/)
  assert.match(chunk.begin_vertex,/COMPACT_POSITIONS/)
  assert.match(chunk.morphtarget_pars_vertex,/attribute vec2 fine/)
  const once=chunk.color_vertex
  await compact(new THREE.Scene())
  assert.equal(chunk.color_vertex,once,'applicata una volta sola')
})
