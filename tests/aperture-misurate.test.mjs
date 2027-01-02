import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { beginnings, unpack } from '../src/blocchi/formato.ts'
import { trim, writeBlocks } from '../src/blocchi/scrivi.ts'
import { compact } from '../src/compact.ts'

import { aperture, city } from './aperture-misurate.mjs'

test('Due finestre misurate conservano i bordi e il rientro nel muro forato',()=>{
  for (const mobile of [false,true]) {
    const scene=city(mobile,aperture), detail=[]
    scene.traverse(m=>{ if (m.name==='Prospetti forati') detail.push(new Mesh(m.geometry,new MeshBasicMaterial())) })
    const ray=(x,y)=>new Raycaster(new Vector3(x,y,-4),new Vector3(0,0,1))
      .intersectObjects(detail)[0]?.point.z
    // The footprint starts on the right as seen from the street.
    for (const a of aperture) {
      const centre=12-(a.sinistra+a.destra)/2, middle=(a.alto+a.basso)/2
      assert.ok(Math.abs(ray(centre,middle)+a.out)<.001)
      assert.ok(Math.abs(ray(12-a.sinistra+.04,middle))<.001)
      assert.ok(Math.abs(ray(12-a.destra-.04,middle))<.001)
      assert.ok(Math.abs(ray(centre,a.alto+.06))<.001)
      assert.ok(Math.abs(ray(centre,a.basso-.06))<.001)
    }
  }
})

test('Le campate senza misure restano compatte, quelle misurate arrivano nei blocchi',async()=>{
  for (const mobile of [false,true]) {
    const legacy=city(mobile)
    legacy.traverse(m=>assert.ok(!m.geometry?.hasAttribute('opening')))
    const scene=city(mobile,aperture)
    trim(scene)
    await compact(scene)
    const {index,files}=await writeBlocks(scene,()=>({bytes:new Uint8Array(),extension:'png'}))
    assert.ok(index.materials.some(m=>m.recipe?.some(([name,phone,relief,measured])=>name==='prospetto' && phone===mobile && !relief && measured)))
    let rects=[]
    for (const {file} of index.blocks) {
      const {streams}=unpack(files.get(file),beginnings)
      const bounds=streams['opening:16']
      for (let i=0;bounds && i<bounds.length;i+=4) if (bounds[i+1]>bounds[i]) rects.push(bounds[i+1]-bounds[i])
    }
    assert.ok(rects.some(w=>Math.abs(w-.9)<.001))
    assert.ok(rects.some(w=>Math.abs(w-1.65)<.001))
  }
})

test('Un davanzale può scendere sotto la divisione stimata del piano terra',()=>{
  const a=aperture[1], scene=city(false,[a],{height:13})
  const detail=scene.getObjectByName('Prospetti forati')
  const mesh=new Mesh(detail.geometry,new MeshBasicMaterial())
  const hit=y=>new Raycaster(new Vector3(12-(a.sinistra+a.destra)/2,y,-4),new Vector3(0,0,1)).intersectObject(mesh)[0]?.point.z
  assert.ok(Math.abs(hit(a.basso+.055)+a.out)<.001)
  assert.ok(Math.abs(hit(a.basso-.055))<.001)
})

test('Il contorno misurato può attraversare il marcapiano',()=>{
  const [a]=aperture
  const scene=city(false,[{...a,basso:125.7,alto:129}])
  const detail=scene.getObjectByName('Prospetti forati')
  const x=12-(a.sinistra+a.destra)/2
  const mesh=new Mesh(detail.geometry,new MeshBasicMaterial())
  const ray=new Raycaster(new Vector3(x,128.85,-4),new Vector3(0,0,1))
  assert.ok(Math.abs(ray.intersectObject(mesh)[0].point.z+a.out)<.001)
})

test('Due piani misurati conservano le quote e i dati delle campate adiacenti',()=>{
  const front={height:11}
  const a=aperture[0], measurements=[
    {...a,basso:124.65,alto:126.45},
    {...a,piano:2,basso:127.95,alto:129.75},
  ]
  const base=city(false,undefined,front), scene=city(false,measurements,front)
  const x=12-(a.sinistra+a.destra)/2, meshes=[]
  scene.traverse(m=>{
    if (['Prospetti forati','Rilievi delle aperture'].includes(m.name)) meshes.push(new Mesh(m.geometry,new MeshBasicMaterial()))
  })
  const hit=y=>new Raycaster(new Vector3(x,y,-4),new Vector3(0,0,1)).intersectObjects(meshes)[0]?.point.z
  for (const {basso,alto,out} of measurements) {
    assert.ok(Math.abs(hit(basso+.035)+out)<.001)
    assert.ok(Math.abs(hit(alto-.035)+out)<.001)
    assert.ok(Math.abs(hit(basso-.035))<.001)
    assert.ok(Math.abs(hit(alto+.035))<.001)
  }
  function otherBays(s) {
    const {attributes}=s.getObjectByName('Prospetti').geometry
    const {position,uv,color,bay}=attributes, output=[]
    for (let v=0;v<position.count;v+=6) {
      const corners=Array.from({length:6},(_,i)=>v+i)
      if (corners.every(i=>position.getZ(i)===0 && position.getX(i)>=9)) continue
      output.push(corners.flatMap(i=>[...position.array.slice(3*i,3*i+3),...uv.array.slice(2*i,2*i+2),
        ...color.array.slice(3*i,3*i+3),...bay.array.slice(4*i,4*i+4)]))
    }
    return output
  }
  assert.deepEqual(otherBays(scene),otherBays(base))
})

test('Un balcone isolato usa la sporgenza confermata della sua campata',()=>{
  for (const mobile of [false,true]) {
    const a=aperture[0], front={rows:['BWWW','WWWW']}
    const scene=city(mobile,[{...a,sporgenza:.74}],front)
    let slab=false
    scene.traverse(m=>{
      const p=m.geometry?.getAttribute('position')
      if (!p) return
      for (let i=0;i<p.count;i++) {
        if (p.getX(i)>9 && p.getX(i)<12 && Math.abs(p.getY(i)-a.basso)<.001 && Math.abs(p.getZ(i)+.74)<.001) slab=true
      }
    })
    assert.ok(slab)
  }
})
