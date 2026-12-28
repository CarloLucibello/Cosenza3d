import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { addBuildings } from '../src/buildings.ts'
import { entranceUv } from '../src/materials.ts'

const ring=[[0,0],[18,0],[18,12],[0,12]]
const building=(eave,floors,use='commercial')=>({
  id:'fronte',ring,h:eave-120,modern:true,flat:true,source:'LiDAR',roof:[[0,0,eave]],
  profile:{era:10,use,floors,wall:'#ddd3bc',cover:'#a69973',sheet:false},
})

function front(b,ground,mobile) {
  const scene=new Scene()
  addBuildings(scene,[b],ground,mobile)
  const panels=[]
  for (const mesh of scene.children.filter(m=>m.name==='Facciate')) {
    const {position,uv}=mesh.geometry.attributes
    for (let i=0;i<position.count;i+=3) {
      const corners=[i,i+1,i+2]
      if (corners.some(j=>position.getZ(j)!==0)) continue
      const first=Math.min(...corners.map(j=>uv.getY(j)))
      const last=Math.max(...corners.map(j=>uv.getY(j)))
      if (last===first || corners.filter(j=>uv.getY(j)===first).length!==2) continue
      const bottom=corners.find(j=>uv.getY(j)===last)
      const top=corners.find(j=>uv.getY(j)===first)
      const u=uv.getX(top), y0=position.getY(bottom), y1=position.getY(top)
      const from=Math.min(...corners.map(j=>position.getX(j)))
      const to=Math.max(...corners.map(j=>position.getX(j)))
      const row=Math.floor(last/32), entrance=Math.floor(row/8)
      const code=u<0?Math.ceil(-u/entranceUv):0
      const floor=row*32+24
      const at=v=>y1+(y0-y1)*(v-first)/(last-first)
      const sill=at(floor+(code?(code-1)/entranceUv:1))
      panels.push({from,to,y0,y1,entrance,sill,split:at(floor),closed:code===1})
    }
  }
  return panels
}

test('Finestre moderne e accessi salgono per campate con il suolo, su computer e telefono',()=>{
  const ground=x=>120+.09*x
  for (const mobile of [false,true]) {
    const panels=front(building(138,5),ground,mobile).filter(p=>p.entrance)
    assert.ok(panels.length>1 && panels.length<=6)
    assert.ok(panels.every(p=>!p.closed))
    for (const p of panels) {
      const grade=ground(p.to)
      assert.ok(p.sill>=grade-.001 && p.sill<=grade+.11,JSON.stringify(p))
      assert.ok(p.split-p.sill>=2.49)
      assert.equal(p.y1,138)
    }
    assert.ok(panels.at(-1).sill-panels[0].sill>1)
  }
})

test('Un alto piano terra in piano usa ancora un solo pannello e l’accesso parte alla quota della strada',()=>{
  const [panel,...rest]=front(building(138,3),()=>120,false).filter(p=>p.entrance)
  assert.equal(rest.length,0)
  assert.ok(panel.sill>=120 && panel.sill<120.11)
  assert.equal(panel.y1,138)
})

test('Una rampa troppo ripida per la soglia mantiene la parete e le finestre sopra il terreno',()=>{
  const ground=x=>120+x*.9
  const panels=front(building(142,6),ground,true).filter(p=>p.entrance)
  assert.ok(panels.length>1 && panels.every(p=>p.closed))
  for (const p of panels) {
    assert.ok(p.y0<ground(p.from))
    assert.ok(p.split>=ground(p.to))
    assert.equal(p.y1,142)
  }
})

test('Le grandi porte dei capannoni si appoggiano alla strada su ogni fascia',()=>{
  const ground=x=>120+x*.06
  const panels=front(building(129,2,'industrial'),ground,true)
  assert.ok(panels.length>1)
  for (const p of panels) assert.ok(p.y0>=ground(p.to) && p.y0<ground(p.to)+.07)
})

test('Un balcone in meno sul pendio lascia al loro posto i volumi del terrazzo',()=>{
  const b={...building(138,5,'residential'),source:'OSM'}
  const sample=rise=>{
    const scene=new Scene()
    addBuildings(scene,[b],x=>120+(x>=4 && x<=14?rise:0),false)
    const {position:p}=scene.getObjectByName('Dettagli').geometry.attributes
    const roof=[]
    for (let i=0;i<p.count;i++) if (p.getY(i)>138.2) roof.push([p.getX(i),p.getY(i),p.getZ(i)])
    return {roof,rails:scene.getObjectByName('Ringhiere').geometry.attributes.position.count}
  }
  const flat=sample(0), slope=sample(2.4)
  assert.ok(slope.rails<flat.rails && flat.roof.length>0)
  assert.deepEqual(slope.roof,flat.roof)
})
