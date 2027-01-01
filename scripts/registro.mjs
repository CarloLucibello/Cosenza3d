import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { indicizza, sagoma } from '../src/edifici.ts'
import extensions from '../src/estensioni.json' with {type:'json'}

const root = new URL('../', import.meta.url)
const file = new URL('dati/edifici.json', root)
const json = url => JSON.parse(readFileSync(url, 'utf8'))
export const registro = () => json(file)

export function partiCitta() {
  const data = name => json(new URL('public/data/' + name + '.json', root))
  return [...data('buildings'), ...['ovest','collegamento','nord','est','rende',...extensions.map(e=>e.id)].flatMap(name => data(name).buildings)]
}

export function aggiungi(reg, parti) {
  const note = new Set(reg.edifici.flatMap(e => e.parti.map(sagoma)))
  const nuove = new Set(parti.map(p => sagoma(p.id)).filter(id => !note.has(id)))
  let ultimo = Math.max(0, ...[...reg.edifici, ...reg.ritirati].map(e => Number(e.id.slice(1))))
  const edifici = [...reg.edifici]
  for (const id of [...nuove].sort()) {
    edifici.push({ id: 'E' + String(++ultimo).padStart(6, '0'), tipo: 'provvisorio', parti: [id] })
  }
  const aggiornato = { ...reg, edifici }
  indicizza(aggiornato, parti)
  return aggiornato
}

export function scrivi(reg) {
  const righe = reg.edifici.map(e => '    ' + JSON.stringify(e))
  writeFileSync(file, '{\n  "edifici": [\n' + righe.join(',\n') + '\n  ],\n  "ritirati": ' + JSON.stringify(reg.ritirati) + '\n}\n')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const reg = registro(), parti = partiCitta()
  const completo = process.argv.includes('--aggiungi') ? aggiungi(reg, parti) : reg
  const indice = indicizza(completo, parti)
  if (reg !== completo) scrivi(completo)
  const provvisori = completo.edifici.filter(e => e.tipo === 'provvisorio').length
  console.log(indice.perParte.size, 'parti,', indice.edifici.size, 'identità, di cui', provvisori, 'provvisorie')
}
