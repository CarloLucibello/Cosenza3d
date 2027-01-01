import assert from 'node:assert/strict'
import test from 'node:test'
import { balconyCode, classifica, classificaMuri, colonne, completa, corniceCode, groundCode, inventa, leggiProspetti, letteraAl, osservato, pack, plinthCode, shutterCode, unpack, upperCode, usaEdifici, usaStrade } from '../src/prospetto.ts'

const context=(over={})=>({id:'a1',lato:0,tipo:'fronte',era:11,uso:'residential',famiglia:'intonaco',piani:5,lunghezza:24,seme:7,
  muro:'#e2ded9',area:300,pianoTerra:'shops',continuo:false,balconi:true,...over})

test('Un muro inventato ha una lettera per campata e riempie il muro',()=>{
  for (const [length,type,era] of [[24,'fronte',11],[9,'fianco',13],[40,'retro',9],[3,'fronte',10],[60,'fronte',12]]) {
    const w=inventa(context({lunghezza:length,tipo:type,era}))
    const total=w.bayWidths.reduce((a,b)=>a+b,0)
    assert.ok(Math.abs(total-length)<1e-9,total+' '+length)
    assert.equal(w.ground.length,w.bayWidths.length)
    assert.equal(w.rows.length,5)
    assert.ok(w.rows.every(r=>r.length===w.bayWidths.length))
    assert.ok(w.bayWidths.every(b=>b>1.2 && b<8))
  }
  assert.deepEqual(inventa(context()),inventa(context()))
})

test('Il balcone misurato resta anche fra piani di sole finestre',()=>{
  const rows=['DW','BC','WW','WW'], wall=completa({rows,ground:'WP'},context({lunghezza:7}))
  const bays=colonne(wall,true)
  assert.deepEqual(rows.map((_,i)=>bays.map(({column,top,exceptions})=>letteraAl(column,top,exceptions,rows.length-1-i)).join('')),rows)
})

test('Palazzi vicini non ripetono il disegno',()=>{
  const seen=new Set()
  for (let seed=0;seed<40;seed++) {
    const w=inventa(context({id:'b'+seed,seme:seed*977}))
    seen.add([w.bayWidths.map(b=>b.toFixed(1)).join(),w.ground,w.rows.join()].join('|'))
  }
  assert.ok(seen.size>=38,String(seen.size))
})

test('Retro e fianco hanno meno balconi e aperture più piccole del fronte',()=>{
  const share=(type,letters)=>{
    let hit=0, all=0
    for (let seed=0;seed<60;seed++) {
      const w=inventa(context({id:'c'+seed,seme:seed*31,tipo:type,lunghezza:30}))
      for (const row of w.rows) for (const l of row) { all++; if (letters.includes(l)) hit++ }
    }
    return hit/all
  }
  assert.ok(share('fronte','BC')>.25)
  assert.ok(share('fianco','BC')<.02)
  assert.ok(share('fianco','.N')>share('fronte','.N'))
})

test('Una lettura da foto sostituisce solo i campi osservati',()=>{
  const free=completa(undefined,context())
  const colour=completa({wall:'#c9a27a'},context())
  assert.equal(colour.wall,'#c9a27a')
  assert.deepEqual({...colour,wall:0},{...free,wall:0})
  const floors=completa({floors:3},context())
  assert.equal(floors.rows.length,3)
  assert.deepEqual(floors.bayWidths.length>0,true)
  const rows=completa({rows:['WDW','WDW'],ground:'SPS'},context())
  assert.equal(rows.bayWidths.length,3)
  assert.equal(rows.floors,2)
  assert.ok(Math.abs(rows.bayWidths.reduce((a,b)=>a+b,0)-24)<1e-9)
  assert.equal(rows.ground,'SPS')
})

test('Le schede osservate si trovano per sagoma e per lato, anche senza il suffisso della parte',()=>{
  leggiProspetti({abc:{2:{wall:'#aabbcc'}}})
  assert.equal(osservato('abc:3',2)?.wall,'#aabbcc')
  assert.equal(osservato('abc',1),undefined)
  assert.equal(osservato('zzz',2),undefined)
  leggiProspetti(undefined)
  assert.equal(osservato('abc',2),undefined)
})

test('La scheda di una campata passa intera nei quattro numeri per lo shader',()=>{
  const w=completa(undefined,context({lunghezza:30}))
  const [col]=colonne(w)
  const bay={width:3.4,storey:3.05,floors:5,groundHeight:3.5,ground:col.ground,column:col.column,top:col.top,seed:201,sign:9,plinthHeight:.8,material:1,
    shutter:2,shutterColor:5,frame:3,balcony:4,size:2,sill:2,hood:1,plinth:3,cornice:2,exceptions:[0,1,2,3,0,3,1],
    pilasters:true,family:2,dirt:6,flip:true,first:true,last:false,bands:true}
  const back=unpack(pack(bay))
  assert.deepEqual({...back,width:Math.round(back.width*32),storey:+back.storey.toFixed(2),groundHeight:Math.round(back.groundHeight*16)},
    {...bay,width:Math.round(bay.width*32),storey:3.05,groundHeight:Math.round(bay.groundHeight*16),ground:bay.ground,column:bay.column,top:bay.top,plinthHeight:.8})
  for (const v of pack(bay)) assert.ok(Number.isInteger(v) && v>=0 && v<2**24)
})

test('Fronte sulla strada, retro opposto, fianco fra i due; i cortili sono retri',()=>{
  usaStrade([[[[-50,-10],[50,-10]],7.6],[[[0,40],[10,40]],2]])
  usaEdifici([{id:'b',ring:[[-5,22],[25,22],[25,30],[-5,30]]}])
  const ring=[[0,0],[20,0],[20,12],[0,12]]
  const sides=ring.map((a,i)=>{
    const b=ring[(i+1)%4], length=Math.hypot(b[0]-a[0],b[1]-a[1])
    return {a,b,length,normal:[(b[1]-a[1])/length,-(b[0]-a[0])/length],exposed:true}
  })
  const kinds=classifica(sides,false)
  assert.deepEqual(kinds,['fronte','fianco','retro','fianco'])
  assert.deepEqual(classifica(sides,true),['retro','retro','retro','retro'])
  usaStrade([])
  usaEdifici([])
  // Without a street, a long wall that looks at open space is a front too, and a wall at 4 m from another building is a blind side.
  assert.equal(classifica(sides,false,'a').filter(k=>k==='fronte').length,2)
  usaEdifici([{id:'b',ring:[[-5,16],[25,16],[25,24],[-5,24]]},{id:'c',ring:[[-8,-30],[28,-30],[28,-25],[-8,-25]]}])
  const near=classificaMuri(sides,false,'a')
  assert.deepEqual(near.map(m=>m.vicolo),[false,false,true,false])
  usaEdifici([])
})

test('Le lettere hanno i numeri che lo shader si aspetta',()=>{
  // The shader of src/prospettoShader.ts compares these codes: change both together.
  const upper={'.':0,W:1,D:2,B:3,C:4,L:5,S:6,A:7,N:8,V:9,'-':10,l:11}, ground={'.':0,S:1,P:2,Q:3,A:4,G:5,H:6,O:7,W:8,F:9,R:10,E:11,X:12}
  for (const [letter,code] of Object.entries(upper)) assert.equal(upperCode(letter),code,letter)
  for (const [letter,code] of Object.entries(ground)) assert.equal(groundCode(letter),code,letter)
})

test('Ogni campata di una città inventata entra nei bit della scheda',()=>{
  for (let seed=0;seed<30;seed++) for (const tipo of ['fronte','fianco','retro']) {
    const w=completa(undefined,context({id:'d'+seed,seme:seed*131,tipo,lunghezza:10+seed*2,era:8+seed%9}))
    colonne(w).forEach((col,k)=>{
      const record={width:w.bayWidths[k],storey:3.2,floors:Math.min(15,w.floors),groundHeight:3.5,ground:col.ground,column:col.column,top:col.top,seed:k,sign:k%16,
        plinthHeight:w.plinthHeight,material:w.brick?1:0,shutter:shutterCode(w.shutter),shutterColor:w.shutterColor,frame:w.frame,balcony:balconyCode(w.balcony),
        size:k%4,sill:w.sill,hood:w.hood,plinth:plinthCode(w.plinth),cornice:corniceCode(w.cornice),exceptions:col.exceptions,pilasters:w.pilasters,family:0,
        dirt:w.dirt,flip:false,first:k===0,last:k===w.bayWidths.length-1,bands:w.bands}
      assert.ok(record.width<7.9 && w.bayWidths[k]>1.2,String(record.width))
      const back=unpack(pack(record))
      assert.equal(back.ground,col.ground)
      assert.equal(back.column,col.column)
      assert.equal(back.top,col.top)
      assert.equal(back.shutter,record.shutter)
    })
  }
})
