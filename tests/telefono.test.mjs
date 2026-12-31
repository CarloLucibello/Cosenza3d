import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const data=path=>readFileSync(new URL('../public/data/'+path,import.meta.url))

// Width and height from the header of a WebP, simple lossy or extended.
function webpSize(name) {
  const file=data(name+'.webp'), kind=file.toString('latin1',12,16)
  if (kind==='VP8X') return [file.readUIntLE(24,3)+1,file.readUIntLE(27,3)+1]
  assert.equal(kind,'VP8 ')
  return [file.readUInt16LE(26)&0x3fff,file.readUInt16LE(28)&0x3fff]
}

// Fields of a KTX2 file: header and basic block of the data format descriptor.
function ktx2(name) {
  const file=data('telefono/'+name+'.ktx2'), dfd=file.readUInt32LE(48)
  assert.deepEqual([...file.subarray(0,12)],[0xAB,0x4B,0x54,0x58,0x20,0x32,0x30,0xBB,0x0D,0x0A,0x1A,0x0A],name+': non è un file KTX2')
  return {
    vkFormat:file.readUInt32LE(12),width:file.readUInt32LE(20),height:file.readUInt32LE(24),layers:file.readUInt32LE(32),faces:file.readUInt32LE(36),
    levels:file.readUInt32LE(40),supercompression:file.readUInt32LE(44),
    colorModel:file[dfd+12],transfer:file[dfd+14],blockBytes:file.readUInt16LE(dfd+10)
  }
}

const roundUp4=side=>Math.ceil(side/4)*4
const expected={...Object.fromEntries(['city','corso','collegamento','ovest','nord','est','rende'].map(name=>
  [name,webpSize(name).map(side=>roundUp4(Math.ceil(side/2)))])),valley:webpSize('valley'),sky:webpSize('sky')}

test('Le texture per telefono sono ETC1S con mipmap, sRGB e senza alfa',()=>{
  for (const [name,size] of Object.entries(expected)) {
    const k=ktx2(name)
    assert.deepEqual([k.width,k.height],size,name+': metà del lato, multiplo di 4 (valley e sky interi): rigenera con scripts/ortofoto-telefono.py')
    assert.equal(k.vkFormat,0,name+': formato Basis Universal')
    assert.equal(k.colorModel,163,name+': ETC1S')
    assert.equal(k.supercompression,1,name+': BasisLZ')
    assert.equal(k.transfer,2,name+': trasferimento sRGB')
    // One sample, RGB: with alpha it would be transcoded to 8 bpp formats.
    assert.equal(k.blockBytes,40,name+': senza canale alfa')
    assert.equal(k.levels,Math.floor(Math.log2(Math.max(...size)))+1,name+': catena completa di mipmap')
    assert.deepEqual([k.layers,k.faces],[0,1],name+': una sola immagine')
  }
})

test('Le texture per telefono stanno entro il budget di scaricamento',()=>{
  const total=Object.keys(expected).reduce((sum,name)=>sum+data('telefono/'+name+'.ktx2').length,0)
  // The phone WebP files and sky.webp weighed 3.2 MB, before Rende. The valley with its real fields and roads took 0.9 MB more.
  assert.ok(total<5.75e6,`File KTX2 per telefono: ${(total/1e6).toFixed(2)} MB`)
})
