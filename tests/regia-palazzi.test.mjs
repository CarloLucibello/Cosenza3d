import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, statSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { radice } from '../scripts/facciate/archivio.mjs'
import { avvia } from '../scripts/regia/server.mjs'
import { LATO, SAGOMA } from './regia-lettore.mjs'
import { CODICE, scattoVerso, servizioFinto } from './regia-servizio.mjs'

const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, edificio = (id, vista) => ({ soggetto: 'edificio-' + id, vista }), calcolata = v => ({ ...v, origine: 'calcolo' })

test('ogni foto conta per i palazzi che mostra e le posizioni restano nel servizio', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'regia-palazzi-'))
  symlinkSync(join(radice, 'public'), join(dir, 'public'))
  const [fronte, cielo, muta, prova, libera, vecchia, orfana] = [10, 11, 12, 13, 14, 15, 16].map(uuid), comune = { tipo: 'foto', luogo: 'Via Prova', modo: 'libera', edificio: null, riferimento: null, riservate: [], viste: null, soggetto: null, usate: 1, creato_il: '2026-12-28T10:00:00Z' }
  const scatto = scattoVerso(SAGOMA, LATO), senza = { ...scatto, latitudine: null, longitudine: null, direzione: null }
  const attesa = { ...comune, id: uuid(1), codice: 'C3D-00000001', stato: 'ricevuto', foto: [fronte, cielo, muta, prova], riservate: [prova], scatti: { [fronte]: scatto, [cielo]: { ...scatto, inclinazione: 85 }, [muta]: senza } }
  const approvata = { ...comune, id: uuid(2), codice: 'C3D-00000002', stato: 'approvato', foto: [libera], scatti: { [libera]: scattoVerso(SAGOMA, LATO, { distanza: 20 }) } }
  const antica = { ...comune, id: uuid(3), codice: 'C3D-00000003', stato: 'approvato', edificio: SAGOMA, foto: [vecchia], scatti: { [vecchia]: senza }, soggetto: 'edificio-' + SAGOMA, viste: { [vecchia]: [calcolata(edificio(SAGOMA, 'incerta'))] } }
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
  const catalogazioni = () => servizio.chiamate.filter(c => c.path.endsWith('approva_catalogo_atteso')).map(c => c.corpo)
  await api('accesso', { email: 'collaudo@example.com' })
  await api('accesso', { email: 'collaudo@example.com', codice: CODICE })

  // What the service has not decided yet is shown as the job will decide it, and opening the page saves nothing.
  const inAttesa = (await api(`contributi/${approvata.id}/palazzi`)).foto[libera].palazzi[0]
  assert.deepEqual([inAttesa.sagoma, inAttesa.scelto, approvata.viste], [SAGOMA, true, null])
  for (let i = 0; i < 3; i++) await api('stato?aggiorna')
  assert.deepEqual(catalogazioni(), [])

  const { foto, nomi } = await api(`contributi/${attesa.id}/palazzi`)
  assert.deepEqual(Object.keys(foto), [fronte, cielo, muta])
  const [primo] = foto[fronte].palazzi
  assert.deepEqual(primo, { sagoma: SAGOMA, deciso: true, scelto: true, vista: 'frontale' })
  assert.match(nomi[SAGOMA], /^Via .+ \d+/)
  assert.ok(foto[fronte].contorni[SAGOMA][0].length > 4)
  assert.deepEqual([foto[cielo].palazzi, foto[cielo].calcolata, foto[cielo].posizione, foto[cielo].vista], [[], true, true, 'incerta'])
  assert.deepEqual([foto[muta].palazzi, foto[muta].calcolata, foto[muta].luogo], [[], false, null])

  const visteDi = id => api(`contributi/${id}/palazzi`)
  const manda = async (id, viste, codice, precedenti) =>
    api('contributi/' + id, { stato: 'approvato', viste, precedenti: precedenti ?? (await visteDi(id)).precedenti }, codice)
  const altro = foto[fronte].palazzi.find(p => !p.scelto)?.sagoma ?? 'ef387dd1db3e48cd-0:2'
  const resto = { [cielo]: [{ vista: 'alto' }], [muta]: [{ vista: 'dettaglio' }] }
  for (const sbagliata of [[edificio('inventato-0:1', 'frontale')], [edificio(SAGOMA, 'bella')], [edificio(SAGOMA, 'frontale'), edificio(SAGOMA, 'scorcio')], [{ soggetto: 5, vista: 'alto' }], { soggetto: 'x' }, Array.from({ length: 25 }, () => edificio(SAGOMA, 'alto')), [{ vista: 'assente' }]])
    await manda(attesa.id, { ...resto, [fronte]: sbagliata }, 422)
  await manda(attesa.id, resto, 422)
  await manda(attesa.id, { ...resto, [fronte]: [edificio(SAGOMA, 'frontale')], [prova]: [] }, 422)
  await manda(attesa.id, { ...resto, [fronte]: [edificio(altro, 'scorcio'), edificio(SAGOMA, 'frontale')] })
  const { soggetto, viste } = catalogazioni().at(-1)
  assert.equal(soggetto, 'edificio-' + SAGOMA)
  assert.deepEqual(viste[fronte], [edificio(SAGOMA, 'frontale'), edificio(altro, 'scorcio')], 'il principale riempie di più la foto')
  assert.deepEqual([viste[cielo].map(v => v.vista), viste[muta]], [['alto'], []])
  assert.match(viste[cielo][0].soggetto, /^(settore-|[a-z-]+_)/)

  // A building taken away stays as absent, without its tick, and counts nowhere.
  await manda(attesa.id, { ...resto, [fronte]: [{ vista: 'dettaglio' }, edificio(SAGOMA, 'assente')] })
  const riaperta = (await api(`contributi/${attesa.id}/palazzi`)).foto[fronte], tolto = riaperta.palazzi.find(p => p.sagoma === SAGOMA)
  assert.deepEqual([tolto.scelto, tolto.deciso, riaperta.vista], [false, true, 'dettaglio'])
  assert.ok((await api('pronti')).fronti.every(f => f.muri.every(m => m.foto.every(v => v.contributo !== attesa.id || m.sagoma !== SAGOMA))))
  await manda(attesa.id, { ...resto, [fronte]: [edificio(SAGOMA, 'frontale')] })
  assert.equal(attesa.viste[fronte][0].origine, 'persona')

  // Saving what was already decided sends nothing: a better calculation may still change it.
  const prima = catalogazioni().length
  await manda(antica.id, { [vecchia]: [edificio(SAGOMA, 'incerta')] })
  await api('contributi/' + antica.id, { stato: 'approvato' })
  assert.deepEqual([catalogazioni().length, antica.viste[vecchia][0].origine], [prima, 'calcolo'])
  const { precedenti } = await visteDi(antica.id)
  antica.viste = { [vecchia]: [calcolata(edificio(SAGOMA, 'scorcio'))] }
  await manda(antica.id, { [vecchia]: [edificio(SAGOMA, 'alto')] }, 409, precedenti)
  assert.deepEqual(antica.viste[vecchia], [calcolata(edificio(SAGOMA, 'scorcio'))])
  await api('stato?aggiorna')
  await manda(antica.id, { [vecchia]: [edificio(SAGOMA, 'alto')] })
  assert.deepEqual([catalogazioni().length, antica.viste[vecchia][0].origine], [prima + 2, 'persona'])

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
