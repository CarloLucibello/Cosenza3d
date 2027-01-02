import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { ottica, parete } from '../scripts/facciate/geometria.mjs'
import { leggiAperture } from '../scripts/raccolta/aperture.mjs'
import { unisciProspetti } from '../scripts/regia/pubblica.mjs'
import { city } from './aperture-misurate.mjs'

const muro = { da: [0, 0], a: [12, 0], basso: 0, alto: 11 }
const focale = 480 / Math.tan(25 * Math.PI / 180)
const leggi = foto => leggiAperture(muro, foto, 'prova', true)
const ordini = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]

// Pinhole projections independent of the camera and inversion code under test.
function scena({ larghezza = .9, altezza = 1.2, manca = [], out = 0, balcone, file = [5.55, 8.85], quota = 3 } = {}) {
  return [1, 6, 11].map((x, i) => {
    const oggetti = []
    function aggiungi(classe, s, y, w, h, z) {
      const px = focale / (18 - z)
      const a = 640 + (s - x - w / 2) * px, b = 480 - (y - quota + h / 2) * px
      const c = a + w * px, d = b + h * px
      oggetti.push({ classe, punteggio: .94, soloRiquadro: false, riquadro: [a, b, c, d], contorno: [[a, b], [c, b], [c, d], [a, d]] })
    }
    for (const y of file) for (const [k, s] of [1.5, 4.5, 7.5, 10.5].entries()) {
      if (manca[i] === k) continue
      aggiungi('finestra', s, y, larghezza, altezza, out)
      if (balcone != null && k === 1 && y < 6) aggiungi('balcone', s, y - .35, 2, .95, balcone)
    }
    return { id: 'f' + i, sha256: String(i).repeat(64), size: [1280, 960], livello: 'sicura',
      camera: { pose: [x, quota, 18, 0, 0], fov: 50, roll: 0 }, proposte: { modello: {}, oggetti } }
  })
}

test('la stessa griglia conserva i vani misurati fino alla pubblicazione e li invalida con una lettura nuova', () => {
  const a = leggi(scena()).prospetto, b = leggi(scena({ larghezza: 1.65, altezza: 1.8 })).prospetto
  assert.deepEqual(a.rows, b.rows)
  assert.deepEqual(a.bayWidths, b.bayWidths)
  assert.equal(a.aperture.length, 8)
  assert.deepEqual(a.aperture[0], { piano: 1, campata: 0, sinistra: 1.05, destra: 1.95, basso: 4.95, alto: 6.15 })
  assert.deepEqual(b.aperture[0], { piano: 1, campata: 0, sinistra: .675, destra: 2.325, basso: 4.65, alto: 6.45 })
  const pubblica = (dati, prospetto) => unisciProspetti(dati, [{ sagoma: 'casa', lato: 0, prospetto }])
  const dati = pubblica({}, a)
  assert.deepEqual(dati.casa[0].aperture, a.aperture)
  assert.equal(pubblica(dati, { floors: 3 }).casa[0].aperture, undefined)
})

test('in tutti gli ordini ogni vano trova due pose anche senza una foto completa', () => {
  const atteso = leggi(scena()).prospetto
  for (const manca of [[0], [0, 1, 2]]) {
    const foto = scena({ manca })
    for (const ordine of ordini) assert.deepEqual(leggi(ordine.map(i => foto[i])).prospetto, atteso)
  }
  const senza = scena({ manca: [0, 0] })
  assert.equal(leggi(senza).prospetto, undefined)
  assert.equal(leggi([senza[2], { ...senza[2], id: 'copia' }]).aperture.length, 0)
  assert.equal(leggi([senza[0], senza[2], { ...senza[2], id: 'riservata', riservata: true }]).aperture.length, 0)
  const tutte = scena()
  assert.deepEqual(leggi([...tutte, { ...tutte[2], id: 'raffica', esclusaStime: true }]).prospetto, atteso)
})

test('due inquadrature tagliate sui lati opposti integrano la vista centrale', () => {
  const foto = scena()
  for (const [i, dx] of [[0, 180], [2, -180]]) {
    foto[i].camera.centro = [.5 + dx / 1280, .5]
    for (const o of foto[i].proposte.oggetti) {
      o.riquadro[0] += dx
      o.riquadro[2] += dx
      for (const p of o.contorno) p[0] += dx
    }
  }
  const r = leggi(foto)
  assert.deepEqual(r.prospetto, leggi(scena()).prospetto)
  assert.deepEqual(r.aperture.slice(0, 4).map(a => a.residui.length), [2, 3, 3, 2])
})

test('separa la ringhiera dal vano e conserva il piano rientrante', () => {
  const a = leggi(scena({ balcone: .8 }))
  assert.equal(a.aperture[1].balcone?.profondita.stato, 'stimata')
  assert.equal(a.prospetto.rows[0], 'WBWW')
  assert.equal(a.prospetto.aperture[1].sporgenza, .8)
  assert.equal(a.prospetto.aperture[1].out, undefined)
  const b = leggi(scena({ out: -.35 }))
  assert.ok(b.prospetto.aperture.every(a => a.out === -.35))
  const loggia = leggi(scena({ out: -1.35, balcone: 0 }))
  assert.equal(loggia.prospetto.rows[0], 'WLWW')
  assert.equal(loggia.prospetto.aperture[1].out, -1.35)
  assert.deepEqual(loggia.prospetto.aperture[1].parapetto, { sinistra: 3.5, destra: 5.5, basso: 4.725, alto: 5.675 })
  assert.equal(leggi(scena({ out: -.35, balcone: 0 })).prospetto, undefined)
  assert.equal(leggi(scena({ balcone: .8 }).slice(0, 2)).prospetto, undefined)
})

test('dai contorni di tre foto fino alla parete 3D con loggia', () => {
  const foto = scena({ out: -1.35, balcone: 0 })
  for (const f of foto) f.camera.pose[1] += 120
  const { prospetto } = leggiAperture({ ...muro, basso: 120, alto: 131 }, foto, 'casa', true)
  const dati = unisciProspetti({}, [{ sagoma: 'casa', lato: 0, prospetto }])
  const modello = city(false, undefined, { height: 11, prospetto: JSON.parse(JSON.stringify(dati)).casa[0] })
  const parete = new Mesh(modello.getObjectByName('Prospetti forati').geometry, new MeshBasicMaterial())
  const quota = (s, y) => new Raycaster(new Vector3(12 - s, y, -3), new Vector3(0, 0, 1)).intersectObject(parete)[0]?.point.z
  assert.ok(Math.abs(quota(4.5, 125.55) - 1.35) < .001)
  assert.ok(Math.abs(quota(4, 125.55) - 1.35) < .001)
  assert.ok(Math.abs(quota(3.45, 125.55)) < .001)
  assert.ok(Math.abs(quota(4.5, 126.35)) < .001)
})

test('la quota del vano segue la foto anche con interpiani diversi da quelli stimati nel modello', () => {
  const file = [5.5, 10.4], foto = scena({ file, quota: 6, out: -.35 })
  for (const f of foto) f.camera.pose[1] += 120
  const { prospetto } = leggiAperture({ ...muro, basso: 120, alto: 134 }, foto, 'casa', true)
  assert.equal(prospetto.aperture.length, 8)
  for (const mobile of [false, true]) {
    const modello = city(mobile, undefined, { height: 14, prospetto })
    const facciata = new Mesh(modello.getObjectByName('Prospetti forati').geometry, new MeshBasicMaterial())
    for (const { sinistra, destra, basso, alto } of prospetto.aperture) {
      const origine = new Vector3(12 - (sinistra + destra) / 2, (basso + alto) / 2, -3)
      const [hit] = new Raycaster(origine, new Vector3(0, 0, 1)).intersectObject(facciata)
      assert.ok(Math.abs(hit.point.z - .35) < .001)
    }
  }
})

test('una fila tagliata in tutte le foto impedisce di proporre il muro intero', () => {
  const file = [5.55, 8.85, 11.65], parete = { ...muro, alto: 12.75 }
  const foto = scena({ file })
  for (const f of foto) for (const o of f.proposte.oggetti) {
    o.riquadro[1] = Math.max(0, o.riquadro[1])
    for (const p of o.contorno) p[1] = Math.max(0, p[1])
  }
  const r = leggiAperture(parete, foto, 'casa', true)
  assert.equal(r.prospetto, undefined)
  assert.match(r.motivi[0], /nascosta/)
  assert.equal(r.aperture.filter(a => a.correzione).length, 8)
  const complete = scena({ file, quota: 5 })
  const unite = leggiAperture(parete, [foto[0], complete[1], complete[2]], 'casa', true)
  assert.equal(unite.prospetto.aperture.length, 12)
})

test('quando manca la maschera SAM rettifica il riquadro anche per la vecchia cache e ignora la parallasse', () => {
  const { punto } = parete(muro)
  const foto = scena()
  for (const [i, f] of foto.entries()) {
    f.camera.pose[3] = [30, 0, -30][i]
    f.camera.pose[4] = 7
    const { pixel } = ottica(f.camera, f.size)
    for (const [j, o] of f.proposte.oggetti.entries()) {
      const s = 1.5 + 3 * (j % 4), y = j < 4 ? 5.55 : 8.85
      const p = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([u, v]) => pixel(punto([s + u * .45, y + v * .6])))
      const x = p.map(p => p[0]), q = p.map(p => p[1])
      o.riquadro = [Math.min(...x), Math.min(...q), Math.max(...x), Math.max(...q)].map(v => +v.toFixed(1))
      const [a, b, c, d] = o.riquadro
      o.contorno = [[a, b], [c, b], [c, d], [a, d]].map(p => p.map(Math.round))
      if (i) o.soloRiquadro = true
      else delete o.soloRiquadro
    }
  }
  const r = leggi(foto)
  assert.equal(r.prospetto.aperture.length, 8)
  assert.ok(Math.abs(r.aperture[1].altezza - 1.2) < .005)
  for (const cache of [true, false]) {
    const recesse = scena({ out: -.35 })
    for (const f of recesse) for (const o of f.proposte.oggetti) {
      if (cache) delete o.soloRiquadro
      else o.soloRiquadro = true
    }
    assert.ok(leggi(recesse).aperture.every(a => a.profondita.stato === 'incerta'))
  }
})

test('ignora i vani tagliati o dietro gli alberi, senza completare una striscia sempre nascosta', () => {
  const foto = scena()
  foto[0].proposte.oggetti[0].riquadro[0] = 0
  foto[1].proposte.oggetti.push({ classe: 'albero', punteggio: .99, riquadro: foto[1].proposte.oggetti[1].riquadro })
  const r = leggi(foto)
  assert.equal(r.prospetto.aperture.length, 8)
  assert.equal(r.aperture[0].residui.length, 2)
  assert.equal(r.aperture[1].residui.length, 2)
  const nascoste = leggi(foto.map(f => ({ ...f, visibile: s => s < 10 })))
  assert.equal(nascoste.prospetto, undefined)
  assert.match(nascoste.motivi[0], /nascosta/)
})

test('una seconda serie rileva i 40 cm comuni a due pose che si confermano a vicenda', () => {
  const foto = scena()
  foto.forEach((f, i) => { f.serie = i < 2 ? 'prima' : 'altra' })
  assert.equal(leggi(foto).serie[0].stato, 'compatibile')
  for (const f of foto.slice(0, 2)) f.camera.pose[0] += .4
  const traLoro = leggi(foto.slice(0, 2))
  assert.equal(traLoro.aperture[0].s, 1.9)
  assert.equal(traLoro.aperture[0].residui[0].indipendente.massimoPx, 0)
  const tutte = leggi(foto)
  assert.equal(tutte.serie[0].stato, 'discordante')
  assert.equal(tutte.serie[0].lungoM, -.4)
  assert.equal(tutte.prospetto, undefined)
  assert.ok(tutte.aperture.every(a => !a.correzione))
  assert.equal(leggi([...foto.slice(0, 2), { ...foto[2], riservata: true }]).serie.length, 0)
})

test('la verifica fra serie trova la traslazione anche oltre 90 cm e prima di assegnare il piano', () => {
  for (const dy of [-.93, .8, .93, 1.5]) {
    const foto = scena()
    foto.forEach((f, i) => { f.serie = i < 2 ? 'prima' : 'altra' })
    for (const f of foto.slice(0, 2)) f.camera.pose[1] += dy
    const r = leggi(foto)
    assert.equal(r.serie[0].stato, 'discordante')
    assert.equal(r.serie[0].verticaleM, -dy)
    assert.equal(r.prospetto, undefined)
    assert.ok(r.aperture.every(a => !a.correzione))
  }
})

test('distingue la parte comune incompatibile da una foto senza sovrapposizione', () => {
  const foto = scena()
  foto[2] = scena({ larghezza: 1.5 })[2]
  foto.forEach((f, i) => { f.serie = i < 2 ? 'prima' : 'altra' })
  const r = leggi(foto)
  assert.equal(r.serie[0].stato, 'incoerente')
  assert.equal(r.prospetto, undefined)
  foto[2].visibile = () => false
  const parziale = leggi(foto)
  assert.equal(parziale.serie[0].stato, 'insufficiente')
  assert.equal(parziale.prospetto.aperture.length, 8)
})
