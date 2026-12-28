import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { pose } from '../src/arredo-strada.ts'
import { facadeDetails } from '../src/segni.ts'

/** A wall of 18 m with five storeys, windows 1.2 m wide every 3 m, and balconies on the second and fourth. */
function wall(i,era=12,side='retro') {
  const a=[i*40,0], b=[i*40+18,0], storey=3, top=15, openings=[], balconies=[]
  for (let j=0;j<5;j++) for (let k=0;k<6;k++) {
    const mid=(k+.5)/6
    openings.push({from:mid-.6/18,to:mid+.6/18,low:top-(j+1)*storey+.9,high:top-(j+1)*storey+2.3})
  }
  for (const j of [1,3]) balconies.push({from:.3,to:.5,y:top-(j+1)*storey,depth:1.2},{from:.6,to:.8,y:top-(j+1)*storey,depth:1.2})
  return {id:'muro'+i,a,b,normal:[0,-1],length:18,side,era,use:'residential',bays:6,floors:5,storey,top,foot:0,ground:'homes',balconies,openings}
}

test('i segni delle facciate stanno sul muro, mai sulle aperture, e si ripetono uguali',()=>{
  const fronts=Array.from({length:200},(_,i)=>wall(i,i%3?12:8,['retro','fianco','fronte'][i%3]))
  const count=()=>{
    const scene=new THREE.Scene()
    facadeDetails(scene,fronts,false,()=>0)
    const found=[]
    scene.traverse(o=>{ if (o.isInstancedMesh) found.push(o) })
    return found
  }
  const first=count(), second=count()
  assert.deepEqual(first.map(m=>[m.name,m.count]),second.map(m=>[m.name,m.count]))
  assert.ok(first.some(m=>m.name==='Condizionatori') && first.some(m=>m.name==='Pluviali') && first.some(m=>m.name==='Vasi'))
  for (const mesh of first.filter(m=>m.name==='Condizionatori')) for (let i=0;i<mesh.count;i++) {
    const m=mesh.instanceMatrix.array.subarray(16*i,16*i+16), x=m[12], y=m[13], front=fronts.find(f=>Math.abs(x-f.a[0]-9)<9.5)
    const t=(x-front.a[0])/18
    for (const o of front.openings) {
      const hit=t+.4/18>o.from && t-.4/18<o.to && y+.65>o.low && y<o.high
      // On a balcony floor the unit may stand in front of the window behind it: only a unit on the bare wall must clear them.
      const onSlab=front.balconies.some(b=>Math.abs(b.y+.16-y)<.05)
      assert.ok(!hit || onSlab,`condizionatore su un'apertura a ${x.toFixed(1)}, ${y.toFixed(1)}`)
    }
  }
})

test('un modello guarda dove gli si dice, con la destra a destra',()=>{
  const m=pose(5,2,7,0,-1).elements
  // Looking towards -z: the model's z points there, and its x to the right of someone who looks at it, that is -x.
  assert.ok(Math.abs(m[10]+1)<1e-9 && Math.abs(m[8])<1e-9 && Math.abs(m[0]+1)<1e-9 && m[12]===5 && m[13]===2 && m[14]===7)
  assert.ok(new THREE.Matrix4().makeBasis(new THREE.Vector3(m[0],m[1],m[2]),new THREE.Vector3(m[4],m[5],m[6]),new THREE.Vector3(m[8],m[9],m[10])).determinant()>.99)
})
