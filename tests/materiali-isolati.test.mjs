import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { fotoRiservate, preparaMateriali } from '../scripts/materiali/isolati.mjs'

const cache=fileURLToPath(new URL('../.cache/',import.meta.url))
const maschera=[3,9,3,11,3,11]

function prova(t) {
  mkdirSync(cache,{recursive:true})
  const radice=mkdtempSync(join(cache,'materiali-test-'))
  t.after(()=>rmSync(radice,{recursive:true,force:true}))
  const manifesti=join(radice,'docs/verifica-fronti')
  const catalogo=join(radice,'docs/riferimenti')
  const fotoCache=join(radice,'.cache/riferimenti/campione')
  for (const dir of [join(manifesti,'isolati'),catalogo,fotoCache]) mkdirSync(dir,{recursive:true})
  const canvas=createCanvas(40,24), g=canvas.getContext('2d')
  g.fillStyle='#ab8d62'
  g.fillRect(0,0,20,24)
  g.fillStyle='#6b8571'
  g.fillRect(20,0,20,24)
  const bytes=canvas.toBuffer('image/png')
  const sha256=createHash('sha256').update(bytes).digest('hex')
  const foto={id:'facciata',url:'https://example.test/foto',immagine:'https://example.test/vista.png',autore:'Autore di prova',licenza:'CC BY 2.0',sha256}
  const datiCatalogo=(f=[foto])=>writeFileSync(join(catalogo,'campione.json'),JSON.stringify({foto:f}))
  const riserva=(controllo=[])=>writeFileSync(join(manifesti,'fronti.json'),JSON.stringify([{controllo}]))
  const pilota=controllo=>writeFileSync(join(manifesti,'isolati/isolato.json'),JSON.stringify({controllo}))
  datiCatalogo()
  riserva()
  const file=join(fotoCache,'facciata.png')
  writeFileSync(file,bytes)
  const ricetta={
    id:'isolato',zona:'campione',foto:foto.id,sha256,
    superfici:[{
      id:'intonaco',ritaglio:[0,0,20,24],seme:maschera,numero:2,escludi:[[11,19,0,23,0,23]],
      colore:[205,194,163],griglia:{colonne:2,righe:1,larghezza:8,altezza:12},
    },{
      id:'zoccolo',ritaglio:[20,0,20,24],maschere:[maschera],
      colore:[112,132,103],griglia:{colonne:1,righe:1,larghezza:10,altezza:9,bordo:1},
    }],
  }
  return {radice,file,foto,datiCatalogo,riserva,pilota,ricetta}
}

test('elabora due superfici, restituisce anteprime e permette di fissare i campioni',async t=>{
  const {ricetta,radice}=prova(t)
  const {fonte,superfici}=await preparaMateriali(ricetta,{radice,anteprima:true})
  assert.equal(fonte.urlLicenza,'https://creativecommons.org/licenses/by/2.0/')
  assert.deepEqual(superfici.map(f=>f.id),['intonaco','zoccolo'])
  assert.deepEqual(superfici[0].maschere[0],maschera)
  for (const m of superfici[0].maschere) assert.ok(m[1]<=11)
  const anteprime=await Promise.all(superfici.map(f=>loadImage(f.jpg)))
  assert.deepEqual(anteprime.map(f=>[f.width,f.height]),[[20,24],[20,24]])
  const tavole=await Promise.all(superfici.map(f=>loadImage(f.webp)))
  assert.deepEqual(tavole.map(f=>[f.width,f.height]),[[16,12],[10,9]])
  const {seme,numero,...superficie}=ricetta.superfici[0]
  ricetta.superfici[0]={...superficie,maschere:superfici[0].maschere}
  const ripresa=await preparaMateriali(ricetta,{radice})
  assert.deepEqual(ripresa.superfici.map(f=>f.webp),superfici.map(f=>f.webp))
})

test('rifiuta gli scatti non catalogati, non riusabili e riservati prima di leggerli',async t=>{
  const {ricetta,radice,file,foto,datiCatalogo,riserva,pilota}=prova(t)
  unlinkSync(file)
  await assert.rejects(preparaMateriali({...ricetta,foto:'fuori-catalogo'},{radice}),/catalogo/)
  for (const licenza of [null,'CC BY-ND 4.0','CC BY-NC 4.0','Tutti i diritti riservati']) {
    datiCatalogo([{...foto,licenza}])
    await assert.rejects(preparaMateriali(ricetta,{radice}),/Licenza/)
  }
  datiCatalogo()
  riserva([foto.id])
  await assert.rejects(preparaMateriali(ricetta,{radice}),/riservata/)
  riserva()
  datiCatalogo([foto,{...foto,id:'copia-di-controllo'}])
  pilota(['copia-di-controllo'])
  assert.deepEqual(fotoRiservate(radice),{ids:new Set(['copia-di-controllo']),digests:new Set([foto.sha256])})
  await assert.rejects(preparaMateriali(ricetta,{radice}),/riservata/)
})

test('controlla i digest e rifiuta i ritagli o i campioni incompatibili',async t=>{
  const {ricetta,radice,file}=prova(t)
  await assert.rejects(preparaMateriali({...ricetta,sha256:'0'.repeat(64)},{radice}),/Digest della ricetta/)
  const cambia=campi=>({...ricetta,superfici:[{...ricetta.superfici[0],...campi}]})
  await assert.rejects(preparaMateriali(cambia({ritaglio:[21,0,20,24]}),{radice}),/Ritaglio/)
  await assert.rejects(preparaMateriali(cambia({escludi:[maschera]}),{radice}),/zona esclusa/)
  await assert.rejects(preparaMateriali(cambia({escludi:[[0,2,0,24,0,24]]}),{radice}),/esclusione non valida/)
  await assert.rejects(preparaMateriali(cambia({seme:[14,21,2,9,2,9]}),{radice}),/Maschera iniziale/)
  await assert.rejects(preparaMateriali(cambia({numero:3}),{radice}),/Numero di campioni/)
  writeFileSync(file,'foto diversa')
  await assert.rejects(preparaMateriali(ricetta,{radice}),/File diverso/)
})
