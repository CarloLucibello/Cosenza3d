import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Scene } from 'three'
import { addBuildings } from '../src/buildings.ts'
import { blockColours, buildingLooks, houseKey } from '../src/palazzi.ts'
import { unpack } from '../src/prospetto.ts'

const json=file=>JSON.parse(readFileSync(new URL('../'+file+'.json',import.meta.url)))
const zones=['buildings','ovest','nord','est','collegamento']

test('Ogni sagoma ha una scheda, anche oltre il confine e quando il LiDAR la divide',()=>{
  const homes=new Map(), facades=new Map(), sections=new Set()
  const sources=new Set(['misurato','dedotto','stimato'])
  const edits=json('scripts/profili_correzioni')
  const walls=json('scripts/colori_muri')
  for (const zone of zones) {
    const data=json('public/data/'+zone), parts=data.buildings??data
    let roofs=0
    for (const b of parts) {
      const {id,profile:p}=b, key=id.split(':')[0], edit=edits[key]??{}
      assert.ok(p,'Esegui scripts/profili.py per '+id)
      assert.ok(Number.isInteger(p.section) && p.section>0,id)
      sections.add(p.section)
      assert.ok(Number.isInteger(p.era) && p.era>=8 && p.era<=16,id)
      assert.ok(Number.isInteger(p.floors) && p.floors>0,id)
      assert.ok(['residential','commercial','industrial','agricultural','public','other'].includes(p.use),id)
      assert.equal(typeof p.sheet,'boolean',id)
      for (const k of ['section','era','use','floors','wall','cover','sheet']) {
        assert.ok(sources.has(p.origin[k]),id+' '+k)
        if (k in edit) {
          assert.equal(p[k],edit[k],id)
          assert.equal(p.origin[k],edit.origin?.[k]??'stimato',id)
        }
      }
      for (const k of ['wall','cover']) {
        assert.match(p[k],/^#[a-f0-9]{6}$/,id)
        if (b[k] && !(k in edit)) {
          assert.equal(p[k],b[k],id)
          const source=k==='cover'?'misurato':!walls[id]?'dedotto':walls[id].luce==='ombra'?'stimato':'misurato'
          assert.equal(p.origin[k],source,id)
        }
      }
      if (p.origin.cover==='misurato') roofs++
      const home=[p.section,p.era,p.use]
      if (homes.has(key)) assert.deepEqual(home,homes.get(key),id)
      else homes.set(key,home)
      const facade=houseKey(b)
      if (facades.has(facade)) assert.equal(p.floors,facades.get(facade),id)
      else facades.set(facade,p.floors)
    }
    assert.ok(roofs>parts.length*.85,zone)
  }
  for (const id of Object.keys(edits)) assert.ok(homes.has(id),id)
  assert.ok(sections.size>500 && [...sections].some(s=>!String(s).startsWith('78045')))
})

test('La facciata segue la scheda anche cambiando ID. Il tetto segue la singola falda',()=>{
  const profile={era:10,use:'residential',floors:6,wall:'#ede5d8',cover:'#a18060',sheet:false}
  const block={id:'a:1',ring:[[0,0],[24,0],[24,18],[0,18]],look:1,h:20,profile}
  const look=b=>buildingLooks([b]).get(houseKey(b))
  assert.deepEqual(look(block),look({...block,id:'b'}))
  const variant=change=>look({...block,profile:{...profile,...change}})
  assert.equal(look(block).family,'tapparelle')
  assert.equal(variant({era:12}).family,'mattoni')
  assert.equal(variant({floors:2}).family,'casa')
  assert.equal(variant({use:'industrial'}).family,'capannone')
  assert.equal(variant({use:'public'}).ledge,null)
  assert.equal(variant({use:'commercial'}).ground,'shops')
  const wing={...block,id:'a:2',profile:{...profile,cover:'#ccbbaa'}}
  const colours=blockColours([block,wing])
  assert.equal(colours(block).roof.getHexString(),'a18060')
  assert.equal(colours(wing).roof.getHexString(),'ccbbaa')
})

test('In via Galluppi le ringhiere seguono i balconi e il piano terra è nella stessa parete',()=>{
  const parts=json('public/data/collegamento').buildings.filter(b=>b.id.startsWith('374d4c4821de4866-0:'))
  assert.ok(parts.length)
  const scene=new Scene()
  addBuildings(scene,parts,()=>251)
  const rails=scene.children.find(m=>m.name==='Ringhiere')
  assert.ok(rails && rails.material.alphaMap)
  assert.ok(scene.children.some(m=>m.name==='Dettagli' && m.userData.zone===rails.userData.zone))
  const walls=scene.children.filter(m=>m.name==='Prospetti')
  assert.ok(walls.length)
  // Each bay is one quad from below the ground floor to the roof: its record carries the height of the ground floor.
  assert.ok(walls.some(m=>{
    const {bay}=m.geometry.attributes
    return Array.from({length:bay.count},(_,i)=>unpack([0,1,2,3].map(c=>bay.getComponent(i,c)))).some(r=>r.groundHeight>2.4 && r.floors>=2)
  }))
})
