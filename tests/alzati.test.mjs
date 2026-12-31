import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { casella, distendi, epoca, usaOsservati } from '../src/alzati.ts'
import { OSSERVATI } from '../src/osservati.ts'
import { completa, GROUND, UPPER } from '../src/prospetto.ts'
import { censimento, distanza, osservazioni } from '../scripts/frequenze.mjs'

const context=(over={})=>({id:'a1',lato:0,tipo:'fronte',era:9,uso:'residential',famiglia:'intonaco',piani:3,lunghezza:21,seme:7,muro:'#e2ded9',area:300,
  pianoTerra:'shops',continuo:false,balconi:true,zona:'moderna',interpiano:3.3,strada:{distanza:3,larghezza:7,dado:.2},principale:true,...over})

test('Il generatore pesca dalle facciate del censimento, senza le foto tenute da parte né gli edifici pubblici',()=>{
  const c=censimento()
  assert.deepEqual(OSSERVATI,osservazioni(c),'Esegui node --experimental-strip-types scripts/frequenze.mjs --esporta')
  const viste=osservazioni({palazzi:c.palazzi.filter(p=>p.verifica || p.uso),descritti:c.descritti.filter(d=>d.riservato)})
  assert.equal(viste.length,0)
  for (const o of OSSERVATI) {
    assert.ok([...(o.fila??'')+(o.ultimo??'')].every(l=>UPPER.includes(l)) && [...o.terra??''].every(l=>GROUND.includes(l)),JSON.stringify(o))
    assert.ok(o.peso>0 && (!o.passo || o.passo>.3 && o.passo<3),JSON.stringify(o))
  }
})

test('Ogni casella riceve otto osservazioni equivalenti dalle vicine',()=>{
  for (const zona of ['storico','moderna','ovest','nord','est']) for (const e of 'ABCD') {
    const {list,pesi}=casella(zona,e,'fila')
    const altri=list.reduce((s,o,i)=>s+(o.zona===zona && o.epoca===e?0:pesi[i]),0)
    assert.ok(Math.abs(altri-8)<1e-9,zona+e+' '+altri)
  }
})

test('Una fila osservata si allunga o si accorcia sulle campate del muro',()=>{
  let at=0
  const dadi=[.9,.9,.9,.1], rand=()=>dadi[at++%4]
  assert.equal(distendi('BWB',5,()=>.9),'BWBBW')
  for (let n=1;n<12;n++) for (const row of ['B','WCCW','BWWNB']) {
    const out=distendi(row,n,rand)
    assert.equal(out.length,n)
    assert.ok([...out].every(l=>row.includes(l)))
  }
})

test('I fronti inventati hanno le quote di balconi e negozi delle foto, chi aspetta le foto conserva le regole di prima',()=>{
  const quota=(over,campo,lettere)=>{
    let hit=0, all=0
    for (let k=0;k<400;k++) {
      const p=completa(undefined,context({id:'q'+k,seme:k*7919,...over,...over.strada && {strada:{...over.strada,dado:(k*.618)%1}}}))
      for (const l of campo==='rows'?p.rows.join(''):p.ground) { all++; if (lettere.includes(l)) hit++ }
    }
    return hit/all
  }
  const vecchie=OSSERVATI.filter(o=>o.zona==='moderna' && o.epoca==='A' && o.fila && !o.lato)
  const vista=vecchie.reduce((s,o)=>s+o.peso*[...o.fila].filter(l=>'BC-'.includes(l)).length/o.fila.length,0)/vecchie.reduce((s,o)=>s+o.peso,0)
  assert.ok(Math.abs(quota({},'rows','BC-')-vista)<.15,String(vista))
  assert.ok(quota({principale:false},'rows','BC-')<quota({},'rows','BC-')-.05)
  const larga={distanza:3,larghezza:7}, stretta={distanza:12,larghezza:5}
  assert.ok(quota({strada:larga},'ground','SAGHX')>quota({strada:stretta},'ground','SAGHX')+.15)
  const {zona,strada,interpiano,principale,...prima}=context({attesa:true})
  assert.deepEqual(completa(undefined,context({attesa:true})),completa(undefined,prima))
})

test('Il fronte principale ha un ingresso, nessun fronte ha due campate cieche accanto',()=>{
  for (let k=0;k<200;k++) for (const era of [8,11,13,16]) {
    const p=completa(undefined,context({id:'i'+k,seme:k*104729,era,lunghezza:12+k%30}))
    assert.match(p.ground,/[PQFE]/)
    assert.ok(p.rows.every(r=>!r.includes('..')),p.rows.join())
    assert.equal(p.rows[0].length,p.bayWidths.length)
  }
})

test('La distanza fra due campioni pesati',()=>{
  assert.ok(Math.abs(distanza([0,1],[1,1],[1,2],[1,1])-1)<1e-12)
  assert.equal(distanza([.3],[1],[.3,.3],[1,5]),0)
  assert.equal(['A','B','C','D'].join(),[9,11,14,15].map(epoca).join())
  usaOsservati()
})
