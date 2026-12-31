import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { addBuildings } from '../src/buildings.ts'
import { unpack } from '../src/prospetto.ts'

const ring=[[0,0],[18,0],[18,12],[0,12]]
const building=(eave,floors,use='commercial')=>({
  id:'fronte',ring,h:eave-120,modern:true,flat:true,source:'LiDAR',roof:[[0,0,eave]],
  profile:{era:10,use,floors,wall:'#ddd3bc',cover:'#a69973',sheet:false},
})

function front(b,ground,mobile) {
  const scene=new Scene()
  addBuildings(scene,[b],ground,mobile)
  const panels=[]
  for (const mesh of scene.children.filter(m=>m.name==='Prospetti')) {
    const {position,uv,bay}=mesh.geometry.attributes
    // Two triangles per bay: the side along z=0 is the first of the ring.
    for (let i=0;i<position.count;i+=6) {
      const corners=[0,1,2,3,4,5].map(k=>i+k)
      if (corners.some(j=>position.getZ(j)!==0)) continue
      const record=unpack([0,1,2,3].map(c=>bay.getComponent(i,c)))
      const xs=corners.map(j=>position.getX(j)), ys=corners.map(j=>position.getY(j))
      const split=position.getY(i)-uv.getY(i)
      panels.push({from:Math.min(...xs),to:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys),split,foot:split-record.groundHeight,
        ground:record.ground,floors:record.floors})
    }
  }
  return panels
}
// The panels of equal threshold are the bands in which the ground floor steps up with the street.
function bands(panels) {
  const steps=new Map()
  for (const p of panels) {
    const key=p.foot.toFixed(3)
    if (!steps.has(key)) steps.set(key,{foot:p.foot,split:p.split,from:p.from,to:p.to,panels:[]})
    const band=steps.get(key)
    band.from=Math.min(band.from,p.from)
    band.to=Math.max(band.to,p.to)
    band.panels.push(p)
  }
  return [...steps.values()].sort((a,b)=>a.from-b.from)
}
const entrances='SPQAGHRFEOX'

test('Finestre moderne e accessi salgono per campate con il suolo, su computer e telefono',()=>{
  const ground=x=>120+.09*x
  for (const mobile of [false,true]) {
    const panels=front(building(138,5),ground,mobile)
    const steps=bands(panels)
    assert.ok(steps.length>1 && steps.length<=6,String(steps.length))
    for (const band of steps) {
      const grade=ground(band.to)
      assert.ok(band.foot>=grade-.001 && band.foot<=grade+.11,JSON.stringify([band.foot,grade]))
      assert.ok(band.panels.every(p=>p.y1===138))
      for (const p of band.panels) if (entrances.includes(p.ground)) assert.ok(p.split-p.foot>=2.49,JSON.stringify(p))
    }
    assert.ok(steps.at(-1).foot-steps[0].foot>1)
    assert.ok(panels.some(p=>'PQ'.includes(p.ground)))
  }
})

test('Un alto piano terra in piano usa ancora una sola fascia e l’accesso parte alla quota della strada',()=>{
  const steps=bands(front(building(138,3),()=>120,false))
  assert.equal(steps.length,1)
  assert.ok(steps[0].foot>=120 && steps[0].foot<120.11)
  assert.ok(steps[0].panels.every(p=>p.y1===138))
})

test('Una rampa troppo ripida per la soglia mantiene la parete e le finestre sopra il terreno',()=>{
  const ground=x=>120+x*.9
  const steps=bands(front(building(142,6),ground,true))
  assert.ok(steps.length>1)
  for (const band of steps) for (const p of band.panels) {
    assert.ok(!'PQSRFEG'.includes(p.ground),'nessuna porta sulla rampa '+p.ground)
    assert.ok(p.y0<ground(p.from))
    assert.ok(p.split>=ground(p.to))
    assert.equal(p.y1,142)
  }
})

test('Le grandi porte dei capannoni si appoggiano alla strada su ogni fascia',()=>{
  const ground=x=>120+x*.06
  const steps=bands(front(building(129,2,'industrial'),ground,true))
  assert.ok(steps.length>1)
  for (const band of steps) assert.ok(band.foot>=ground(band.to) && band.foot<ground(band.to)+.07)
})

test('Un balcone in meno sul pendio lascia al loro posto i volumi del terrazzo',()=>{
  const b={...building(138,5,'residential'),id:'b',source:'OSM'}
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
