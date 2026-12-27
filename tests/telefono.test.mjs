import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// Width and height from the header of a lossy WebP.
function size(path) {
  const data=readFileSync(new URL('../public/data/'+path+'.webp',import.meta.url))
  assert.equal(data.toString('latin1',12,16),'VP8 ')
  return [data.readUInt16LE(26)&0x3fff,data.readUInt16LE(28)&0x3fff]
}

test('Le ortofoto per telefono hanno metà del lato di quelle intere',()=>{
  for (const name of ['city','corso','collegamento','ovest','nord','est','valley']) {
    assert.deepEqual(size('telefono/'+name),size(name).map(side=>Math.ceil(side/2)),name+': rigenera con scripts/ortofoto-telefono.py')
  }
})
