import { test } from 'node:test'
import assert from 'node:assert/strict'
import sud from '../src/corso/sud.ts'
import centro from '../src/corso/centro.ts'
import nord from '../src/corso/nord.ts'

// Original area of the outlines that were divided along the LiDAR, and the open courtyards that were cut out of them, m².
const divided = {
  'Corpi bassi interni (est)': [724, 0], 'Palazzo ocra con tetto a falde, Corso (est) 2': [856.5, 0], 'Corpo orientale di 607a (est)': [788.6, 0],
  'Annesso basso con terrazza e pergola, sotto la soletta (est)': [323.1, 0], 'Soletta bianca con balconi grigi (BNL)': [371.5, 0],
  'Palazzo a corte (71ed), Corso (est)': [3678, 0], 'Corpi interni e corte (ovest A)': [1790.2, 0], 'Banca Intesa Sanpaolo (lame bianche)': [508.6, 0],
  'Palazzo ovest (Corso) B2': [758, 0], 'Corpo alto retrostante (ovest C)': [470.1, 0], 'Corpi interni (ovest C)': [781, 0],
  'Torre olivastra con antenna (ovest)': [615.4, 0], 'Corpo retrostante (3980)': [1333.6, 0], 'Blocco bianco a balconi angolari': [700.6, 0],
  'Corpi retrostanti (e401)': [2244.9, 0], 'Corpi retrostanti (cb2f)': [1827.8, 0], 'Palazzo a nord-ovest (3a7f)': [961.8, 66],
  'Palazzo rosa con balconi rossi': [191.6, 0], 'Palazzo di mattoni con il negozio MANGO': [849.6, 0], 'Case basse a sud del palazzo MANGO': [967.9, 0],
  'Isolato bianco a ovest di Via Marini Serra': [1824, 0], 'Corpo retrostante sud (6eee)': [369.6, 0], 'Palazzo sulla salita (bbe9 B3)': [282.2, 0],
  '6c28 nord': [1163.3, 0], '6c28 scala nord': [197.3, 0], '6c28 centro': [1426.1, 356],
}
const area = r => Math.abs(r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
const inside = ([x, z], r) => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; return hit }
const palazzi = [sud, centro, nord].flatMap(b => b.palazzi)

test('I contorni divisi lungo il LiDAR hanno lati di almeno 1 m, la stessa area di prima e nessuna sovrapposizione', () => {
  for (const [name, [before, court]] of Object.entries(divided)) {
    const parts = palazzi.filter(p => p.name === name || p.name.startsWith(name + ' (corpo'))
    assert.ok(parts.length >= 1, name)
    let total = 0
    for (const p of parts) {
      total += area(p.ring) - (p.holes ?? []).reduce((s, h) => s + area(h), 0)
      for (const r of [p.ring, ...(p.holes ?? [])]) r.forEach((a, i) => {
        const b = r[(i + 1) % r.length]
        assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) >= 1, `${p.name}: lato di ${Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(2)} m`)
      })
    }
    assert.ok(Math.abs(total - (before - court)) <= .01 * before, `${name}: ${total.toFixed(1)} m² contro ${before - court}`)
    const xs = parts.flatMap(p => p.ring.map(q => q[0])), zs = parts.flatMap(p => p.ring.map(q => q[1]))
    let twice = 0
    for (let x = Math.min(...xs) + .25; x < Math.max(...xs); x += .5) for (let z = Math.min(...zs) + .25; z < Math.max(...zs); z += .5)
      if (parts.filter(p => inside([x, z], p.ring) && !(p.holes ?? []).some(h => inside([x, z], h))).length > 1) twice++
    assert.ok(twice * .25 <= 1, `${name}: ${twice * .25} m² coperti due volte`)
  }
})
