import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { mescola, prepara, riepilogo, validaFronti } from '../scripts/verifica-fronti.mjs'
import { Mason, palazzi } from '../src/corso/palazzo.ts'
import { catalogo } from '../scripts/riferimenti.mjs'

const fronti = ['primo', 'secondo', 'terzo'].map((id, i) => ({
  id, nome: 'Fronte ' + id, vista: [-600, 240, -325, 110 + i, -3],
  lavoro: ['lavoro-' + id], controllo: ['controllo-' + id],
}))
const foto = fronti.flatMap(({ lavoro, controllo }) => [...lavoro, ...controllo])
  .map((id, i) => ({ id, sha256: String(i).repeat(64), immagine: 'https://example.org/' + id + '.jpg', url: 'https://example.org/' + id }))
const leggi = async path => JSON.parse(await readFile(path, 'utf8'))

test('le due schede manuali ripetibili producono le aperture lette dalle foto su computer e telefono', async t => {
  const modelli = await leggi('docs/verifica-fronti/manuale.json')
  const campione = await leggi('docs/verifica-fronti/fronti.json')
  const attese = { 'lungocrati-seta': 'BBBBBBBBB', 'citta-2000-angolo': 'SWBBWBB' }
  const vetri = t.mock.method(Mason.prototype, 'pane')
  for (const { id } of campione) {
    const { larghezza: w, lato, ground, floor } = modelli[id]
    const p = {
      name: id, ring: [[0, 0], [w, 0], [w, -6], [0, -6]], ground, floor, floors: lato.rows.length,
      look: { wall: lato.wall }, roof: { kind: 'flat', equipment: false },
      sides: { 0: lato, 1: { blank: true }, 2: { blank: true }, 3: { blank: true } },
    }
    for (const mobile of [false, true]) {
      vetri.mock.resetCalls()
      palazzi([{ replace: [], palazzi: [p] }], () => 0, mobile)
      assert.equal(vetri.mock.calls.map(call => call.arguments[1].kind).join(''), attese[id])
    }
  }
})

test('la selezione attiva usa due fronti ripetibili con foto ammesse', async () => {
  const attivi = await leggi('docs/verifica-fronti/fronti.json')
  const fotoCatalogo = catalogo().flatMap(z => z.foto)
  assert.equal(attivi.length, 2)
  const perId = validaFronti(attivi, fotoCatalogo)
  assert.ok(attivi.flatMap(f => [...f.lavoro, ...f.controllo]).every(id => perId.has(id)))
})

test('richiede due fronti, foto note e controllo escluso da lavoro e taratura', () => {
  const copia = () => structuredClone(fronti)
  assert.equal(validaFronti(fronti, foto).size, 6)
  assert.equal(validaFronti(fronti.slice(1), foto).size, 6)
  assert.throws(() => validaFronti(fronti.slice(0, 1), foto), /almeno due/)
  const sconosciuta = copia()
  sconosciuta[0].controllo = ['assente']
  assert.throws(() => validaFronti(sconosciuta, foto), /foto sconosciuta/)
  const vuota = copia()
  vuota[0].controllo = []
  assert.throws(() => validaFronti(vuota, foto), /mancanti/)
  const overlap = copia()
  overlap[0].lavoro.push('controllo-secondo')
  assert.throws(() => validaFronti(overlap, foto), /già usata per lavorare/)
  const duplicato = copia()
  duplicato[0].controllo.push('controllo-secondo')
  assert.throws(() => validaFronti(duplicato, foto), /già riservata/)

  const p = foto.find(p => p.id === 'controllo-secondo')
  const alias = { ...p, id: 'alias' }
  const conAlias = copia()
  conAlias[0].lavoro.push('alias')
  assert.throws(() => validaFronti(conAlias, [...foto, alias]), /già usata per lavorare/)
  assert.throws(() => validaFronti(fronti, foto, [alias]), /già usata per lavorare/)
  assert.throws(() => validaFronti(fronti, foto, [{ id: p.id, sha256: 'a'.repeat(64) }]), /già usata per lavorare/)
})

test('mescola senza assegnare la stessa lettera a tutti i fronti', () => {
  const chiave = mescola(fronti, n => n - 1)
  assert.deepEqual(chiave.map(({ A, B }) => [A, B]), [[2, 1], [1, 2], [2, 1]])
  assert.deepEqual(chiave.map(({ vista }) => vista), fronti.map(({ vista }) => vista))
})

test('prepara due catture per vista, pubblica solo la revisione anonima e separa le foto', async () => {
  const base = await mkdtemp(join(tmpdir(), 'verifica-fronti-'))
  const out = join(base, 'prova')
  const richieste = []
  const builds = ['/build/manuale', '/build/assistita']
  const fake = async (out, build, viste, ambiente) => {
    richieste.push({ build, viste, ambiente })
    for (const vista of viste) {
      const file = join(out, vista.split('=')[0] + '.jpg')
      await writeFile(file, 'immagine di prova')
      const timestamp = builds.indexOf(build) + 60
      await utimes(file, timestamp, timestamp)
    }
  }
  try {
    await prepara(out, builds, fronti, validaFronti(fronti, foto), fake)
    await assert.rejects(prepara(out, builds, fronti, validaFronti(fronti, foto), fake), /EEXIST/)

    const chiave = await leggi(join(out, 'chiave.json'))
    assert.deepEqual(richieste.map(r => r.build), builds)
    assert.deepEqual(richieste[0].ambiente, richieste[1].ambiente)

    const dir = join(out, 'revisione')
    const immagini = []
    for (const [i, { id, A, B, vista }] of chiave.fronti.entries()) {
      assert.equal(richieste[A - 1].viste[i], id + '-A=' + vista)
      assert.equal(richieste[B - 1].viste[i], id + '-B=' + vista)
      assert.deepEqual(vista, fronti[i].vista)
      immagini.push(id + '-A.jpg', id + '-B.jpg')
    }
    assert.deepEqual((await readdir(dir)).sort(), ['controlli.md', 'giudizio.json', ...immagini].sort())
    const date = await Promise.all(immagini.map(async img => (await stat(join(dir, img))).mtimeMs))
    assert.equal(new Set(date).size, 1)
    assert.ok(date[0] > 61_000)

    const controlli = await readFile(join(dir, 'controlli.md'), 'utf8')
    assert.match(controlli, /controllo-secondo/)
    assert.doesNotMatch(controlli, /lavoro-|\/build\//)
    const giudizio = await leggi(join(dir, 'giudizio.json'))
    assert.equal(giudizio.prova, chiave.prova)
    assert.ok(giudizio.fronti.every(r => !('versione' in r) && r.preferenza === null))
    assert.deepEqual((await readdir(out)).sort(), ['chiave.json', 'revisione', 'tempi.json'])

    const retry = join(base, 'seconda-prova')
    await assert.rejects(prepara(retry, builds, fronti, validaFronti(fronti, foto), async (out, build, viste, ambiente) => {
      if (build === builds[1]) throw new Error('Seconda cattura fallita')
      await fake(out, build, viste, ambiente)
    }), /Seconda cattura fallita/)
    assert.deepEqual(await readdir(base), ['prova'])
  } finally {
    await rm(base, { recursive: true, force: true })
  }
})

test('abbina voti e misure alle versioni e distingue assenze da zeri', () => {
  const chiave = { prova: 'test', fronti: mescola(fronti, n => n - 1) }
  const fasi = ['ricerca', 'posa', 'correzione', 'materiali', 'elementiSpeciali', 'collaudo']
  const tempi = {
    prova: 'test',
    strumenti: { umano: 20, agente: 10, trascorso: 25 },
    fronti: fronti.map(({ id }) => ({
      id,
      versioni: [1, 2].map((versione, i) => ({
        versione, metodo: i === 0 ? 'manuale' : 'assistito', trascorso: 10,
        fasi: Object.fromEntries(fasi.map(fase => [fase, { umano: 4 - 2 * i, agente: 0, trascorso: 3 - i }])),
      })),
    })),
  }
  const giudizio = { prova: 'test', revisore: 'a', fronti: chiave.fronti.map(({ id, A, B }) => ({
    id, preferenza: A === 2 ? 'A' : 'B',
    A: { approvato: true, correzioni: A - 1, scartiPx: [A + 1] },
    B: { approvato: true, correzioni: B - 1, scartiPx: [B + 1] },
  })) }
  const res = riepilogo(chiave, tempi, [giudizio])
  assert.equal(res.perMetodo.manuale.preferenze.totale, 0)
  assert.equal(res.perMetodo.assistito.preferenze.totale, 3)
  assert.deepEqual(res.perMetodo.assistito.correzioni, { totale: 3, registrati: 3, previsti: 3 })
  assert.equal(res.perMetodo.manuale.scarti.mediaPx, 2)
  assert.equal(res.perMetodo.assistito.scarti.mediaPx, 3)
  assert.equal(res.rapportoApprovatiPerOraAttiva, 2)
  assert.equal(res.frontiPerRipagare, 3)

  for (const metodo of [null, 'manuale']) {
    const parziali = structuredClone(tempi)
    parziali.fronti[0].versioni[1].metodo = metodo
    const senzaCoppia = riepilogo(chiave, parziali, [giudizio])
    assert.equal(senzaCoppia.rapportoApprovatiPerOraAttiva, null)
    assert.equal(senzaCoppia.frontiPerRipagare, null)
  }

  tempi.fronti[0].versioni[1].fasi.ricerca.agente = null
  giudizio.fronti[0].A.correzioni = null
  giudizio.fronti[0].A.approvato = null
  const incompleto = riepilogo(chiave, tempi, [giudizio])
  assert.equal(incompleto.perMetodo.assistito.frontiApprovatiPerOraAttiva, null)
  assert.equal(incompleto.frontiPerRipagare, null)
  assert.deepEqual(incompleto.perMetodo.assistito.correzioni, { totale: 2, registrati: 2, previsti: 3 })
  assert.deepEqual(incompleto.perMetodo.assistito.apertureMancanti, { totale: null, registrati: 0, previsti: 3 })
  assert.equal(riepilogo(chiave, tempi, []).perMetodo.manuale.approvazioni.totale, null)
  assert.throws(() => riepilogo(chiave, tempi, [{ ...giudizio, prova: 'vecchia' }]), /prove diverse/)
})
