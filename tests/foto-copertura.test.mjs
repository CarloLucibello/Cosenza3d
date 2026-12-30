import test from 'node:test'
import assert from 'node:assert/strict'
import { coperturaLati } from '../scripts/serie/copertura.mjs'

const lato = (id = 'muro', lato = 1, larghezzaM = 10) =>
  ({ id, lato, da: [0, 0], a: [larghezzaM, 0], larghezzaM, progressivaM: 0, destinazione: 'prova' })
const celleColonne = (inizio, fine, quote = [0, 1, 2, 3, 4, 5]) =>
  Array.from({ length: fine - inizio }, (_, n) => quote.map(j => [inizio + n, j])).flat()

test('mantiene ordine e lati esatti e conta ogni foto solo con la vista migliore', () => {
  const lati = [lato('muro', 1), lato('muro', 2)]
  const confronti = [
    { id: 'a', foto: 'foto-z', muri: [{ id: 'muro', lato: 1, celle: [[0, 0], [1, 0]] }, { id: 'muro', lato: 2, celle: celleColonne(0, 2) }] },
    { id: 'b', foto: 'foto-z', muri: [{ id: 'muro', lato: 1, celle: celleColonne(0, 3) }] },
    { id: 'c', foto: 'foto-a', muri: [{ id: 'muro', lato: 1, celle: celleColonne(2, 4) }] },
    { id: 'd', foto: 'foto-muro-diverso', muri: [{ id: 'altro', lato: 1, celle: celleColonne(0, 10) }] },
  ]
  const risultato = coperturaLati(lati, confronti)
  assert.deepEqual(risultato.map(m => m.lato), [1, 2])
  assert.deepEqual(risultato[0].foto, ['foto-a', 'foto-z'])
  assert.equal(risultato[0].celle.length, 60)
  assert.equal(risultato[0].coperte, 24)
  assert.equal(risultato[0].comuni, 6)
  assert.equal(risultato[1].coperte, 12)
})

test('a parità di celle sceglie una sola posa della foto in modo ripetibile', () => {
  const vista = (id, da) => ({ id, foto: 'f', muri: [{ id: 'muro', lato: 1, celle: celleColonne(da, da + 2) }] })
  const confronti = [vista('b', 0), vista('a', 8)]
  const [fronte] = coperturaLati([lato()], confronti)
  assert.equal(fronte.coperte, 12)
  assert.equal(fronte.comuni, 0)
  assert.deepEqual(coperturaLati([lato()], confronti.reverse()), [fronte])
})

test('suggerisce una zona scoperta con distanza stimata dal bordo sinistro', () => {
  const muro = lato('muro', 1, 20)
  const risultato = coperturaLati([muro], [{ foto: 'f1', muri: [{ id: 'muro', lato: 1, celle: celleColonne(0, 4) }] }])[0]
  assert.match(risultato.ripresa, /8–20 m dal bordo sinistro/)
})

test('segnala la parte bassa quando tutte le colonne sono viste ma la base no', () => {
  const muro = lato()
  const risultato = coperturaLati([muro], [{ foto: 'f1', muri: [{ id: 'muro', lato: 1, celle: celleColonne(0, 10, [2, 3, 4, 5]) }] }])[0]
  assert.match(risultato.ripresa, /più bassa/)
})

test('suggerisce sovrapposizione anche se due foto coprono poche colonne comuni', () => {
  const muro = lato()
  const confronti = [
    { foto: 'f1', muri: [{ id: 'muro', lato: 1, celle: celleColonne(0, 5) }] },
    { foto: 'f2', muri: [{ id: 'muro', lato: 1, celle: celleColonne(5, 10) }] },
  ]
  const risultato = coperturaLati([muro], confronti)[0]
  assert.equal(risultato.coperte, 60)
  assert.equal(risultato.comuni, 0)
  assert.match(risultato.ripresa, /più sovrapposta/)
})

test('rispetta la soglia e restituisce anche lati senza corrispondenze', () => {
  const muro = lato()
  const risultato = coperturaLati([muro], [{ foto: 'f1', muri: [{ id: 'muro', lato: 1, celle: celleColonne(0, 2) }] }], 13)[0]
  assert.deepEqual(risultato.foto, [])
  assert.equal(risultato.coperte, 0)
  assert.match(risultato.ripresa, /Serve una frontale attuale/)
})
