import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, statSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as pausa } from 'node:timers/promises'
import { radice } from '../scripts/facciate/archivio.mjs'
import { nuovi, ordinarie, proponi } from '../scripts/regia/palazzi.mjs'
import { avvia } from '../scripts/regia/server.mjs'
import { LATO, SAGOMA } from './regia-lettore.mjs'
import { CODICE, scattoVerso, servizioFinto } from './regia-servizio.mjs'

const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, edificio = (id, vista) => ({ soggetto: 'edificio-' + id, vista })
const visto = (sagoma, p, vista = 'frontale', quadro = .2) => ({ sagoma, p, vista, quadro, lati: [] })

test('partono spuntati i palazzi salvati e quelli sicuri, finché una persona non li ha rivisti', () => {
  const esito = { palazzi: [visto('a', .9), visto('b', .8, 'incerta'), visto('c', .5, 'scorcio')] }
  const righe = dati => proponi(dati).map(p => [p.sagoma, p.scelto, p.vista])
  assert.deepEqual(righe({ esito }), [['a', true, 'frontale'], ['b', true, 'incerta'], ['c', false, 'scorcio']])
  const salvate = [edificio('c', 'incerta'), edificio('x', 'alto')]
  // A view never decided is worth less than the calculated one, a decided one stays.
  assert.deepEqual(righe({ esito, salvate }), [['a', true, 'frontale'], ['b', true, 'incerta'], ['c', true, 'scorcio'], ['x', true, 'alto']])
  assert.deepEqual(righe({ esito, salvate, rivista: true }), [['c', true, 'incerta'], ['x', true, 'alto'], ['a', false, 'frontale'], ['b', false, 'incerta']])
  // The building that an old approval gave to every photo of a series stays only where the phone framed it, or where nothing else is known.
  const ereditata = { salvate: [edificio('z', 'incerta')] }, z = dati => righe({ ...ereditata, ...dati }).find(([id]) => id === 'z')[1]
  assert.deepEqual([z({ esito }), z({ esito, modo: 'palazzo' }), z({ esito, rivista: true }), z({ esito: null })], [false, true, true, true])
  assert.deepEqual(righe({ esito: null, indicato: 'k', passo: 'scorcio' }), [['k', true, 'scorcio']])
  // The building of a free series belongs to its first photo, the one of a series on a building to all of them.
  assert.deepEqual(righe({ esito, indicato: 'k', modo: 'libera' }).at(-1), ['k', false, 'incerta'])
  assert.ok(righe({ esito, indicato: 'k', modo: 'palazzo' }).find(([id]) => id === 'k')[1])
  assert.ok(righe({ esito, indicato: 'c', modo: 'libera' }).find(([id]) => id === 'c')[1])
  assert.equal(proponi({ esito: { palazzi: Array.from({ length: 15 }, (_, i) => visto('p' + i, 1)) } }).filter(p => p.scelto).length, 12)

  const serie = { stato: 'approvato', foto: ['f', 'g'], riservate: ['g'], viste: { f: [edificio('a', 'frontale')] } }, di = () => esito
  assert.deepEqual(ordinarie(serie), ['f'])
  assert.equal(nuovi(serie, di), true)
  assert.equal(nuovi({ ...serie, viste: { f: [edificio('a', 'frontale'), edificio('b', 'incerta')] } }, di), false)
  assert.equal(nuovi({ ...serie, solo_verifica: true }, di), false)
  assert.equal(nuovi({ ...serie, stato: 'ricevuto' }, di), false)
})

test('ogni foto conta per i palazzi che mostra e le posizioni restano nel servizio', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'regia-palazzi-'))
  symlinkSync(join(radice, 'public'), join(dir, 'public'))
  const [fronte, cielo, muta, prova, libera, vecchia, orfana] = [10, 11, 12, 13, 14, 15, 16].map(uuid), comune = { tipo: 'foto', luogo: 'Via Prova', modo: 'libera', edificio: null, riferimento: null, riservate: [], viste: null, soggetto: null, usate: 1, creato_il: '2026-12-28T10:00:00Z' }
  const scatto = scattoVerso(SAGOMA, LATO), senza = { ...scatto, latitudine: null, longitudine: null, direzione: null }
  const attesa = { ...comune, id: uuid(1), codice: 'C3D-00000001', stato: 'ricevuto', foto: [fronte, cielo, muta, prova], riservate: [prova], scatti: { [fronte]: scatto, [cielo]: { ...scatto, inclinazione: 85 }, [muta]: senza } }
  const approvata = { ...comune, id: uuid(2), codice: 'C3D-00000002', stato: 'approvato', edificio: 'f00-0:1', foto: [libera], scatti: { [libera]: scattoVerso(SAGOMA, LATO, { distanza: 20 }) } }
  const antica = { ...comune, id: uuid(3), codice: 'C3D-00000003', stato: 'approvato', edificio: SAGOMA, foto: [vecchia], scatti: { [vecchia]: senza } }
  const persa = { ...comune, id: uuid(4), codice: 'C3D-00000004', stato: 'approvato', foto: [orfana], scatti: { [orfana]: senza } }
  const contributi = [attesa, approvata, antica, persa], servizio = await servizioFinto({ contributi, foto: new Map() })
  const apri = () => avvia({ porta: 0, radice: dir, servizio, leggiSubito: false })
  let app = await apri()
  t.after(async () => { await app.chiudi(); await servizio.chiudi(); rmSync(dir, { recursive: true, force: true }) })
  const api = async (path, corpo, codice = 200) => {
    const { origin, searchParams } = new URL(app.indirizzo), r = await fetch(origin + '/api/' + path, { headers: { cookie: 'regia=' + searchParams.get('chiave'), origin, 'content-type': 'application/json' }, ...corpo && { method: 'POST', body: JSON.stringify(corpo) } })
    const testo = await r.text()
    assert.equal(r.status, codice, testo)
    assert.doesNotMatch(testo, /latitudine|longitudine|39\.[23]\d{3}/)
    return JSON.parse(testo)
  }
  const catalogazioni = () => servizio.chiamate.filter(c => c.path.endsWith('approva_catalogo')).map(c => c.corpo)
  await api('accesso', { email: 'collaudo@example.com' })
  await api('accesso', { email: 'collaudo@example.com', codice: CODICE })

  // Old approvals recover the subject of the series, or the sector of the photo, and never the proposed buildings.
  const settore = approvata.viste[libera][0].soggetto
  assert.match(settore, /^settore-[a-z]\d+$/)
  assert.deepEqual(approvata.viste, { [libera]: [{ soggetto: settore, vista: 'incerta' }] })
  assert.deepEqual(antica.viste, { [vecchia]: [edificio(SAGOMA, 'incerta')] })
  for (let i = 0; i < 3; i++) await api('stato?aggiorna')
  assert.deepEqual(catalogazioni().map(c => c.scheda), [approvata.id, antica.id], 'una serie senza soggetti non si richiede a ogni lettura')

  const { foto, nomi } = await api(`contributi/${attesa.id}/palazzi`)
  assert.deepEqual(Object.keys(foto), [fronte, cielo, muta])
  const [primo] = foto[fronte].palazzi
  assert.deepEqual(primo, { sagoma: SAGOMA, scelto: true, vista: 'frontale' })
  assert.match(nomi[SAGOMA], /^Via .+ \d+/)
  assert.ok(foto[fronte].contorni[SAGOMA][0].length > 4)
  assert.deepEqual([foto[cielo].palazzi, foto[cielo].calcolata, foto[cielo].posizione, foto[cielo].vista], [[], true, true, 'incerta'])
  assert.deepEqual([foto[muta].palazzi, foto[muta].calcolata, foto[muta].luogo], [[], false, null])

  const altro = foto[fronte].palazzi.find(p => !p.scelto)?.sagoma ?? 'ef387dd1db3e48cd-0:2', manda = (viste, codice) => api('contributi/' + attesa.id, { stato: 'approvato', viste }, codice)
  const resto = { [cielo]: [{ vista: 'alto' }], [muta]: [{ vista: 'dettaglio' }] }
  for (const sbagliata of [[edificio('inventato-0:1', 'frontale')], [edificio(SAGOMA, 'bella')], [edificio(SAGOMA, 'frontale'), edificio(SAGOMA, 'scorcio')], [{ soggetto: 5, vista: 'alto' }], { soggetto: 'x' }, Array.from({ length: 13 }, () => edificio(SAGOMA, 'alto'))])
    await manda({ ...resto, [fronte]: sbagliata }, 422)
  await manda(resto, 422)
  await manda({ ...resto, [fronte]: [edificio(SAGOMA, 'frontale')], [prova]: [] }, 422)
  await manda({ ...resto, [fronte]: [edificio(altro, 'scorcio'), edificio(SAGOMA, 'frontale')] })
  const { soggetto, viste } = catalogazioni().at(-1)
  assert.equal(soggetto, 'edificio-' + SAGOMA)
  assert.deepEqual(viste[fronte], [edificio(SAGOMA, 'frontale'), edificio(altro, 'scorcio')], 'il principale riempie di più la foto')
  assert.deepEqual([viste[cielo].map(v => v.vista), viste[muta]], [['alto'], []])
  assert.match(viste[cielo][0].soggetto, /^(settore-|[a-z-]+_)/)

  // What a person has taken away stays away. The others keep their mark until somebody saves them.
  let stato
  do { await pausa(50); stato = await api('stato') } while (!stato.catalogo.find(c => c.id === approvata.id).nuovi)
  assert.equal(stato.catalogo.find(c => c.id === antica.id).nuovi, false)
  assert.equal(stato.catalogo.find(c => c.id === attesa.id).nuovi, false)
  await manda({ ...resto, [fronte]: [{ vista: 'dettaglio' }] })
  const riaperta = (await api(`contributi/${attesa.id}/palazzi`)).foto[fronte]
  assert.equal(riaperta.palazzi.find(p => p.sagoma === SAGOMA).scelto, false)
  assert.equal(riaperta.vista, 'dettaglio')
  assert.equal((await api('stato')).catalogo.find(c => c.id === attesa.id).nuovi, false)
  await manda({ ...resto, [fronte]: [edificio(SAGOMA, 'frontale')] })
  await api('contributi/' + antica.id, { stato: 'approvato', viste: { [vecchia]: [{ vista: 'incerta' }] } })
  assert.equal(antica.viste, null)
  const prima = catalogazioni().length
  await api('stato?aggiorna')
  assert.equal(catalogazioni().length, prima, 'una serie lasciata senza palazzi non torna al suo soggetto')

  const { fronti, mancano } = await api('pronti')
  assert.equal(mancano, 0)
  assert.deepEqual([...new Set(fronti.flatMap(f => f.muri.flatMap(m => m.foto.map(v => [v.contributo, v.ordine].join()))))].sort(), [attesa.id + ',1', approvata.id + ',1'])

  await app.chiudi()
  const file = join(dir, '.cache/regia/palazzi.json'), salvato = readFileSync(file, 'utf8')
  assert.equal(statSync(file).mode & 0o777, 0o600)
  assert.doesNotMatch(salvato, /latitudine|posizione|39\.[23]\d{3}/)
  assert.deepEqual(Object.keys(JSON.parse(salvato).foto).sort(), [fronte, cielo, libera].sort())
  contributi.splice(1, 1)
  app = await apri()
  await api('stato?aggiorna')
  assert.ok((await api(`contributi/${attesa.id}/palazzi`)).foto[fronte].calcolata)
  await app.chiudi()
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(file, 'utf8')).foto).sort(), [fronte, cielo].sort(), 'le foto sparite dall’elenco si dimenticano')
})
