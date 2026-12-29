import test from 'node:test'
import assert from 'node:assert/strict'
import { newer } from '../src/aggiornamento.ts'
import { sources } from '../scripts/citta.mjs'

test('Una versione è più recente solo se il numero cresce',()=>{
  for (const [version,than] of [['0.0.100','0.0.99'],['0.1.0','0.0.120'],['1.0','0.9.9'],['0.0.1','di sviluppo']]) {
    assert.ok(newer(version,than),version+' dopo '+than)
    assert.ok(!newer(than,version),than+' prima di '+version)
  }
  assert.ok(!newer('0.0.78','0.0.78') && !newer('di sviluppo','di sviluppo'))
})

test('Comandi e interfaccia non fanno ricostruire la città',()=>{
  const city=new Set(sources())
  for (const file of ['flight','input','leve','hud','main','aggiornamento']) assert.ok(!city.has('src/'+file+'.ts'),file)
})
