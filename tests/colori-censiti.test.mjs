import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Color, Scene } from 'three'
import { addBuildings } from '../src/buildings.ts'
import { blockColours, buildingLooks, houseKey, plainWall } from '../src/palazzi.ts'
import { coloreMuro, hash } from '../src/prospetto.ts'

const json=file=>JSON.parse(readFileSync(new URL('../'+file+'.json',import.meta.url)))
const parts=['buildings','ovest','nord','est','rende','collegamento'].flatMap(zone=>{ const d=json('public/data/'+zone); return d.buildings??d })
const {palazzi,escluse}=json('scripts/colori_censimento'), letture=json('scripts/colori_muri')

/** Chroma in OKLab, the measure used by the census. */
function croma(hex) {
  const {r,g,b}=new Color(hex)
  const [l,m,s]=[[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]].map(k=>Math.cbrt(k[0]*r+k[1]*g+k[2]*b))
  return Math.hypot(1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s)
}

test('Il censimento conta ogni palazzo una volta e lascia fuori le foto escluse e quelle riservate',()=>{
  assert.equal(new Set(palazzi.map(p=>p.id)).size,palazzi.length)
  assert.ok(palazzi.length>=150)
  for (const p of palazzi) {
    assert.ok(!(p.foto in escluse),p.id)
    assert.match(p.muro,/^#[0-9a-f]{6}$/,p.id)
    assert.ok(['alta','media','bassa'].includes(p.certezza) && 'ABCD'.includes(p.epoca),p.id)
  }
  const tenuti=new Map()
  for (const p of palazzi) { assert.equal(tenuti.get(p.foto)??!!p.verifica,!!p.verifica,p.foto); tenuti.set(p.foto,!!p.verifica) }
})

test('Ogni muro letto da una foto ha quel colore, in tutte le parti della facciata',()=>{
  const facciate=new Map()
  for (const b of parts) facciate.set(houseKey(b),[...facciate.get(houseKey(b))??[],b])
  const viste=new Set()
  for (const b of parts) if (letture[b.id]) {
    viste.add(b.id)
    const {colore,foto,lettura,luce,certezza,nota}=letture[b.id]
    assert.match(colore,/^#[0-9a-f]{6}$/,b.id)
    if (nota) assert.ok(nota==='indicata dalla verifica' && certezza==='bassa' && !foto && !lettura && !luce,b.id)
    else {
      assert.match(lettura,/^#[0-9a-f]{6}$/,b.id)
      assert.ok(['sole','ombra','diffusa'].includes(luce) && ['alta','media','bassa'].includes(certezza) && !(foto in escluse),b.id)
    }
    assert.equal(b.wall,colore,'Muro non aggiornato, esegui scripts/colori_generati.py --letture: '+b.id)
    for (const c of facciate.get(houseKey(b))) assert.equal(c.profile.wall,letture[c.id]?.colore??c.wall,c.id)
    assert.ok(!b.profile.hold,b.id)
  }
  assert.deepEqual(Object.keys(letture).filter(id=>!viste.has(id)),[])
})

test('Le tinte stimate restano entro la saturazione delle foto, quelle lette non cambiano',()=>{
  const viste=palazzi.map(p=>croma(p.muro)).sort((a,b)=>a-b), limite=viste[Math.floor(.95*viste.length)]
  for (const b of parts) {
    const {wall,use,origin}=b.profile
    if (letture[b.id]) assert.equal(wall,b.wall,b.id)
    if (origin.wall==='stimato' && !b.wall && !['industrial','agricultural'].includes(use)) assert.ok(croma(wall)<=limite,b.id+' '+wall)
  }
})

test('Vicino, lontano, computer e telefono usano la stessa tinta',()=>{
  const some=parts.filter((b,i)=>i%97===0), looks=buildingLooks(some), far=blockColours(some)
  for (const b of some) {
    const look=looks.get(houseKey(b)), wall=new Color(coloreMuro(hash(b.id.split(':')[0]),look.declared,look.family==='mattoni',look.tint,b.profile.hold))
    // Up close brick is only on the bays, between piers of pale plaster.
    if (!b.profile.hold && look.family!=='mattoni') assert.equal(look.wall.getHexString(),wall.getHexString(),b.id)
    assert.equal(far(b).wall.getHexString(),wall.multiply(plainWall).getHexString(),b.id)
  }
  const one=parts.filter(b=>b.id.startsWith('374d4c4821de4866-0:')), tints=mobile=>{
    const scene=new Scene()
    addBuildings(scene,one,()=>251,mobile)
    const seen=new Set()
    for (const m of scene.children) if (m.name==='Prospetti') {
      const c=m.geometry.attributes.color
      for (let i=0;i<c.count;i++) seen.add([c.getX(i),c.getY(i),c.getZ(i)].map(v=>v.toFixed(3)).join())
    }
    return [...seen].sort()
  }
  assert.ok(tints(false).length)
  assert.deepEqual(tints(true),tints(false))
})

test('Piazza Loreto e via Misasi aspettano le loro foto con le regole di prima',()=>{
  const fermi=parts.filter(b=>b.profile.hold)
  assert.ok(fermi.length>100 && fermi.length<400)
  assert.ok(fermi.every(b=>b.profile.hold===true))
})
