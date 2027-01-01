import assert from 'node:assert/strict'
import test from 'node:test'
import { checkLimits, computerLimits, limits } from '../scripts/phone.mjs'

/** A report with both flights at the limits, and `changed` on the Corso. */
function report(most,changed={}) {
  const flight=values=>{
    const {textures,geometries,...load}=values
    return {...load,memoryMB:{textures,geometries}}
  }
  return {centro:flight(most),corso:flight({...most,...changed})}
}

for (const [profile,most] of [['telefono',limits],['computer',computerLimits]]) {
  test('Il collaudo passa fino ai limiti per il '+profile+' e si ferma sopra',()=>{
    checkLimits(report(most),profile)
    for (const [name,limit] of Object.entries(most)) {
      assert.throws(()=>checkLimits(report(most,{[name]:limit+1}),profile),
        {message:`Scena troppo pesante per il ${profile} · volo corso, ${name}: ${limit+1}, limite ${limit}`})
    }
  })
}

test('Senza un profilo valgono i limiti per il telefono',()=>{
  assert.throws(()=>checkLimits(report(computerLimits)),/per il telefono/)
})
