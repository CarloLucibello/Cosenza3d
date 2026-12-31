import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import sud from '../src/corso/sud.ts'
import centro from '../src/corso/centro.ts'
import nord from '../src/corso/nord.ts'
import { palazzi as model } from '../src/corso/palazzo.ts'
import { LAMPS } from '../src/corso/arredo.ts'
import { find, wall } from '../src/corso/sud-dettagli.ts'

// Original area of the outlines that were divided along the LiDAR, and the open courtyards that were cut out of them, m².
const divided = {
  'Corpi bassi interni (est)': [724, 0], 'Palazzo crema con lesene grigie, Corso (est)': [1518.4, 0], 'Corpo orientale di 607a (est)': [788.6, 0],
  'Palazzo giallo con logge, Corso (est)': [694.6, 0], 'Soletta bianca a gabbie di balconi, Corso (est)': [3678, 0, 'Casa ocra a tre piani, Corso (est)'], 'Corpi interni e corte (ovest A)': [1790.2, 0], 'Banca Intesa Sanpaolo (lame bianche)': [508.6, 0],
  'Palazzo ovest (Corso) B2': [758, 0], 'Corpo alto retrostante (ovest C)': [470.1, 0], 'Corpi interni (ovest C)': [781, 0],
  'Torre olivastra con antenna (ovest)': [615.4, 0], 'Corpo retrostante (3980)': [1333.6, 0], 'Blocco bianco a balconi angolari': [700.6, 0],
  'Corpi retrostanti (e401)': [2244.9, 0], 'Corpi retrostanti (cb2f)': [1827.8, 0], 'Palazzo a nord-ovest (3a7f)': [961.8, 66],
  'Palazzo rosa con balconi rossi': [191.6, 0], 'Palazzo di mattoni con il negozio MANGO': [849.6, 0], 'Case basse a sud del palazzo MANGO': [967.9, 0],
  'Isolato bianco a ovest di Via Marini Serra': [1824, 0], 'Corpo retrostante sud (6eee)': [369.6, 0], 'Palazzo sulla salita (bbe9 B3)': [282.2, 0],
  'Palazzo giallo con cantonale a bugne (eb5f)': [1153, 146.9, 'Ali sulla corte (eb5f)', 'Corpo alto oltre la corte (eb5f)', 'Corpo a est (eb5f)'],
  '6c28 nord': [1163.3, 0], '6c28 scala nord': [197.3, 0], '6c28 centro': [1426.1, 356],
}
const area = r => Math.abs(r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
const inside = ([x, z], r) => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; return hit }
const palazzi = [sud, centro, nord].flatMap(b => b.palazzi)

test('I contorni divisi lungo il LiDAR hanno lati di almeno 1 m, la stessa area di prima e nessuna sovrapposizione', () => {
  for (const [name, [before, court, ...others]] of Object.entries(divided)) {
    const parts = palazzi.filter(p => p.name === name || p.name.startsWith(name + ' (corpo') || others.includes(p.name))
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

test('Fra il Bulldog e la casa rosa le lampade lasciano libere vetrine, portoni e serrande', () => {
  const ground = () => 231.45, yellow = find('Casa gialla'), pink = find('Casa rosa')
  const { object } = model([{ replace: [], palazzi: [yellow, pink] }], ground, false, false, undefined, { signs: false })
  object.updateMatrixWorld(true)
  for (const [body, side, count, windows, eave] of [[yellow, 0, 4, 6, 14.3], [pink, 0, 7, 8, 16.21], [pink, 3, 2, 2, 16.21]]) {
    const w = wall(body, side, ground), [x0, , z0] = w.at(0, 0, 0), [nx, nz] = w.n
    assert.ok(Math.abs(body.ground + body.floors * body.floor - eave) < .001)
    assert.equal(body.sides[side].rows[0].replaceAll('.', '').length, windows)
    const lamps = LAMPS.filter(([x, z]) => {
      const s = (x - x0) * w.d[0] + (z - z0) * w.d[1]
      return s > 0 && s < w.length && Math.abs((x - x0) * nx + (z - z0) * nz) < .1
    })
    assert.equal(lamps.length, count)
    for (const [x, z] of lamps) {
      const ray = new Raycaster(new Vector3(x + nx, w.level + 2.45, z + nz), new Vector3(-nx, 0, -nz))
      const hit = ray.intersectObject(object, true)[0]
      assert.ok(hit && Math.abs(hit.distance - 1) < .08, [x, z].join(', '))
    }
  }
})

test('Via Piave conserva la gronda, con due piani sugli archi e le lampade sui pieni', () => {
  const body = sud.palazzi.find(p => p.name.startsWith("Palazzo ocra d'angolo"))
  assert.equal(body.floors, 2)
  assert.match(body.sides[1].shops, /^[AQ]+$/)
  assert.ok(Math.abs(body.ground + body.floors * body.floor - 14.27) < .001)
  const { object } = model([{ replace: [], palazzi: [body] }], () => 0, false)
  object.updateMatrixWorld(true)
  const [a, b] = body.ring.slice(1, 3)
  const width = Math.hypot(b[0]-a[0], b[1]-a[1])
  const n = new Vector3(a[1]-b[1], 0, b[0]-a[0]).normalize()
  const lamps = LAMPS.filter(([, z, angle]) => z > a[1] && z < b[1] && angle === 248)
  assert.equal(lamps.length, 3)
  for (const [x, z] of lamps) {
    const ray = new Raycaster(new Vector3(x, 2, z).add(n), n.clone().negate())
    const hit = ray.intersectObject(object, true)[0]
    assert.ok(hit && Math.abs(hit.distance - 1) < .08)
  }
  for (const [x, z, sign] of [[...a, -1], [...b, 1]]) {
    const ray = new Raycaster(new Vector3(x + n.x*.04 + sign*.04*(b[0]-a[0])/width, 5.3,
      z + n.z*.04 + sign*.04*(b[1]-a[1])/width), new Vector3(0, -1, 0))
    const hit = ray.intersectObject(object, true)[0]
    assert.ok(hit && Math.abs(hit.point.y - body.ground) < .001)
  }
})

test('Le fasce balconiere di Bilotti si raccordano allo spigolo anche su telefono',()=>{
  const body=nord.palazzi.find(p=>p.name==='Palazzo rosato a nord-est di Piazza Bilotti')
  const attic=nord.palazzi.find(p=>p.name==='Attico arretrato del palazzo rosato di Bilotti')
  const normal=(a,b)=>{ const l=Math.hypot(b[0]-a[0],b[1]-a[1]); return [(b[1]-a[1])/l,(a[0]-b[0])/l] }
  for(const mobile of [false,true]) {
    const {object,obstacles}=model([{replace:[],palazzi:[body,attic]}],()=>0,mobile)
    object.updateMatrixWorld(true)
    for (const i of [3,4,5]) {
      const [a,b,c]=body.ring.slice(i-1,i+2),u=normal(a,b),v=normal(b,c),d=1+u[0]*v[0]+u[1]*v[1]
      const x=b[0]+.55*(u[0]+v[0])/d,z=b[1]+.55*(u[1]+v[1])/d
      const ray=new Raycaster(new Vector3(x,body.ground+.3,z),new Vector3(0,-1,0))
      const hit=ray.intersectObject(object,true)[0]
      assert.ok(hit && Math.abs(hit.point.y-body.ground-.02)<.001,`giunto ${i} ${mobile?'telefono':'desktop'}`)
    }
    assert.ok(attic.ring.every(p=>inside(p,body.ring)))
    assert.ok(Math.abs(obstacles[0].top-(body.ground+body.floors*body.floor+body.roof.attic))<.001)
    assert.ok(obstacles[1].top>obstacles[0].top+3)
  }
})

test('A Kennedy le logge sono arretrate e le tapparelle seguono le aperture delle foto',()=>{
  const body=nord.palazzi.find(p=>p.name==='Palazzo di mattoni con il negozio MANGO')
  const [a,b]=body.ring, length=Math.hypot(b[0]-a[0],b[1]-a[1])
  const normal=[(b[1]-a[1])/length,(a[0]-b[0])/length]
  const widths=body.sides[0].bayWidths, total=widths.reduce((sum,w)=>sum+w,0)
  for (const mobile of [false,true]) {
    const {object,obstacles}=model([{replace:[],palazzi:[body]}],()=>0,mobile)
    assert.deepEqual(obstacles[0].ring,body.ring)
    object.updateMatrixWorld(true)
    const surfaces=object.children.filter(m=>['brick','walls','glass','details','kennedy'].includes(m.name) && !m.userData.beyond)
    const probe=(bay,y)=>{
      const start=widths.slice(0,bay).reduce((sum,w)=>sum+w,0)
      // The three-leaf windows have a mullion .32 m from the centre.
      const t=(start+widths[bay]/2)/total+.55/length
      const x=b[0]+(a[0]-b[0])*t, z=b[1]+(a[1]-b[1])*t
      const ray=new Raycaster(new Vector3(x+normal[0]*2,y,z+normal[1]*2),new Vector3(-normal[0],0,-normal[1]))
      return ray.intersectObjects(surfaces)[0]
    }
    assert.ok(probe(0,body.ground+1.5).distance>3.45)
    assert.equal(probe(1,body.ground+.5).object.name,mobile?'details':'kennedy')
    assert.equal(probe(1,body.ground+1.5).object.name,'details')
    assert.equal(probe(1,body.ground+body.floor+1.5).object.name,'glass')
  }
})
