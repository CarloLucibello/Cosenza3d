import assert from 'node:assert/strict'
import test from 'node:test'
import { BoxGeometry, Color, Group, Mesh, MeshLambertMaterial, Scene, Texture, Vector3 } from 'three'
import { joinModels } from '../src/join.ts'
import { nearby } from '../src/places/kit.ts'
import { waterways } from '../src/landscape.ts'

const meshes=scene=>{ const list=[]; scene.traverse(o=>{ if (o.isMesh) list.push(o) }); return list }

// Corners as drawn: position in the world, final colour and texture coordinates where they are used.
function corners(list) {
  const p=new Vector3(), c=new Color()
  return list.flatMap(({geometry:{index,attributes:a},material:m,matrixWorld})=>
    Array.from({length:index?.count ?? a.position.count},(_,k)=>{
      const i=index?index.getX(k):k
      p.fromBufferAttribute(a.position,i).applyMatrix4(matrixWorld)
      c.copy(m.color)
      if (m.vertexColors) c.multiply(new Color().fromBufferAttribute(a.color,i))
      return [...p,...c,...m.map?[a.uv.getX(i),a.uv.getY(i)]:[]].map(v=>v.toFixed(4)).join()
    })).sort()
}

test('I modelli vicini si uniscono senza cambiare forma, colori e texture',()=>{
  const scene=new Scene(), map=new Texture()
  const add=(x,material,data={})=>{
    const model=new Group(), mesh=new Mesh(new BoxGeometry(4,3,2),new MeshLambertMaterial(material))
    model.position.x=x
    model.rotation.y=x
    Object.assign(mesh.userData,data)
    model.add(mesh)
    scene.add(model)
    return mesh
  }
  add(100,{color:0xaa3322}); add(130,{color:0x2233aa}); add(160,{color:0x888888})
  add(200,{color:0xaa3322,map}); add(230,{color:0xffffff,map})
  const apart=[add(1300,{color:0xaa3322}),add(120,{color:0xffffff,transparent:true}),add(140,{color:0xffffff},{range:50}),
    add(150,{color:0xffffff,emissive:0x222222})]
  scene.updateMatrixWorld()
  const before=corners(meshes(scene))
  joinModels(scene)
  scene.updateMatrixWorld()
  const after=meshes(scene)
  assert.deepEqual(corners(after),before)
  assert.equal(after.length,2+apart.length)
  assert.ok(apart.every(mesh=>after.includes(mesh)))
})

test('I tratti dei fiumi coprono tutta l’acqua, una volta sola',()=>{
  const scene=new Scene()
  const channel=z=>Object.assign(Array.from({length:900},(_,i)=>({x:4*i,z:z+20*Math.sin(i/30),y:200,half:6,along:4*i})),{weirs:[]})
  waterways(scene,[channel(0),channel(900)])
  const stretches=meshes(scene).filter(m=>m.userData.range && m.userData.beyond===undefined)
  const middle=meshes(scene).filter(m=>m.userData.range && m.userData.beyond!==undefined), distant=meshes(scene).filter(m=>m.userData.range===undefined)
  assert.equal(stretches.length,6)
  const p=new Vector3()
  let next=0
  for (const {geometry:{drawRange:{start,count},index,attributes:{position},boundingSphere}} of stretches) {
    assert.equal(start,next)
    next+=count
    for (let i=start;i<next;i++) assert.ok(boundingSphere.distanceToPoint(p.fromBufferAttribute(position,index.getX(i)))<.01)
  }
  assert.equal(next,stretches[0].geometry.index.count)

  // From afar each stretch gives way to a rougher one over the same water, and then to a rougher one still.
  const surface=({geometry:{drawRange:{start,count},index,attributes:{position}}})=>{
    const end=Math.min(index.count,start+count), at=i=>[position.getX(index.getX(i)),position.getZ(index.getX(i))]
    let area=0
    for (let i=start;i<end;i+=3) {
      const [[ax,az],[bx,bz],[cx,cz]]=[at(i),at(i+1),at(i+2)]
      area+=((bz-az)*(cx-ax)-(bx-ax)*(cz-az))/2
    }
    return {area,triangles:(end-start)/3}
  }
  assert.equal(middle.length,stretches.length)
  assert.equal(distant.length,stretches.length)
  stretches.forEach((full,i)=>{
    const [near,half,far]=[surface(full),surface(middle[i]),surface(distant[i])]
    assert.equal(middle[i].userData.beyond,full.userData.range)
    assert.equal(distant[i].userData.beyond,middle[i].userData.range)
    assert.ok(full.userData.range<distant[i].userData.beyond)
    for (const level of [half,far]) assert.ok(Math.abs(level.area/near.area-1)<.01,JSON.stringify({near,half,far}))
    assert.ok(half.triangles<near.triangles/2 && far.triangles<half.triangles/2,JSON.stringify({near,half,far}))
  })
})

test('Gli oggetti che si vedono solo da vicino si uniscono prima di ricevere la distanza',()=>{
  const parent=new Group(), model=new Group(), red=new Mesh(new BoxGeometry(1,1,1),new MeshLambertMaterial({color:0xaa0000})), blue=new Mesh(new BoxGeometry(1,1,1),new MeshLambertMaterial({color:0x0000aa}))
  blue.position.x=4
  model.add(red,blue)
  parent.add(model)
  parent.updateMatrixWorld(true)
  const drawn=corners(meshes(parent))
  nearby(model,150)
  parent.updateMatrixWorld(true)
  assert.equal(model.parent,parent)
  assert.equal(meshes(parent).length,1)
  assert.equal(meshes(parent)[0].userData.range,150)
  assert.deepEqual(corners(meshes(parent)),drawn)
})
