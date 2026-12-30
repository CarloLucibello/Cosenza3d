import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { InstancedMesh, Scene, Vector3 } from 'three'
import { readSurroundings } from '../scripts/dintorni-dati.mjs'
import { cityTile, contains, valleyTile } from '../src/areas.ts'
import { surroundings } from '../src/dintorni.ts'

const data=readSurroundings(readFileSync(new URL('../public/data/dintorni.bin',import.meta.url)))
const slope=(x,z)=>300+.21*x-.13*z

test('case e alberi oltre il limite restano fra i riquadri della città e il bordo della valle', () => {
  assert.ok(data.houses.length>15000 && data.trees.length>100000)
  for (const {parts:[{x,z,width,depth}],height} of data.houses) {
    assert.ok(contains(valleyTile,x,z) && !contains(cityTile,x,z,-20),`${x}, ${z}`)
    assert.ok(width>=depth && depth>=1 && width<400 && height>=3 && height<=45)
  }
  for (const [x,z,h,r] of data.trees) assert.ok(contains(valleyTile,x,z) && !contains(cityTile,x,z,-5) && h>2 && h<16 && r>1 && r<7)
})

test('le case oltre il limite poggiano sul terreno e hanno le facce verso l’esterno', () => {
  const house={parts:[{x:4000,z:0,width:20,depth:10,angle:.6}],height:9,roof:1,colour:[170,110,80]}
  for (const [roof,mobile] of [[0,false],[1,false],[2,false],[1,true]]) {
    const scene=new Scene()
    surroundings(scene,{houses:[{...house,roof}],trees:[]},slope,mobile)
    const centre=new Vector3(4000,slope(4000,0)+4,0), corners=[0,1,2].map(()=>new Vector3())
    for (const {geometry:{attributes:{position},index}} of scene.children) {
      let low=Infinity
      for (let i=0;i<index.count;i+=3) {
        corners.forEach((c,k)=>c.fromBufferAttribute(position,index.getX(i+k)))
        const [a,b,c]=corners, normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize(), middle=a.clone().add(b).add(c).divideScalar(3)
        assert.ok(normal.dot(middle.clone().sub(centre))>0,`tetto ${roof}, faccia ${i/3}`)
        low=Math.min(low,...corners.map(p=>p.y-slope(p.x,p.z)))
      }
      assert.ok(low<-1,'lo spigolo più basso entra nel terreno')
    }
  }
})

test('sul telefono le case intere e i volumi semplici si danno il cambio alla stessa distanza', () => {
  const scene=new Scene()
  surroundings(scene,data,slope,true)
  const houses=scene.children.filter(m=>!(m instanceof InstancedMesh)), near=houses.filter(m=>m.userData.range)
  assert.ok(near.length)
  for (const {userData:{zone,range}} of near) assert.equal(houses.filter(m=>m.userData.zone===zone && m.userData.beyond===range).length,1)
  // What the first block brings to every phone.
  const always=houses.filter(m=>!m.userData.range).reduce((n,m)=>n+m.geometry.index.count/3,0)
  assert.ok(always<200000,`${always} triangoli sempre in memoria`)
})
