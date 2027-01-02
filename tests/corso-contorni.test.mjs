import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import sud from '../src/corso/sud.ts'
import centro from '../src/corso/centro.ts'
import nord from '../src/corso/nord.ts'
import { palazzi as model } from '../src/corso/palazzo.ts'
import { LAMPS } from '../src/corso/arredo.ts'
import { dettagli, find, top, wall } from '../src/corso/sud-dettagli.ts'
import { monteSantoPiave } from '../src/places/monte-santo-piave.place.ts'

// Original area of the outlines that were divided along the LiDAR, and the open courtyards that were cut out of them, m².
const divided = {
  // The yellow house took 62 m² from the white one beside it, where C3D-1D170BAF shows the joint.
  'Corpi bassi interni (est)': [786, 0, 'Casa gialla a balconi (est)'], 'Palazzo crema con lesene grigie, Corso (est)': [1518.4, 0], 'Corpo orientale di 607a (est)': [788.6, 0],
  'Palazzo giallo con logge, Corso (est)': [694.6, 0], 'Soletta bianca a gabbie di balconi, Corso (est)': [3678, 0, 'Casa ocra a tre piani, Corso (est)'], 'Corpi interni e corte (ovest A)': [1790.2, 0, 'Palazzo con balaustre in via Piave'], 'Banca Intesa Sanpaolo (lame bianche)': [508.6, 0],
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

test('Sul Corso le lampade lasciano libere vetrine, portoni e serrande', () => {
  const ground = () => 231.45, yellow = find('Casa gialla'), pink = find('Casa rosa')
  const ochre = find('Casa ocra'), corner = find('Casa rosa ad angolo')
  const south = find('Casa di mattoni'), north = find('Casa verde chiaro'), white = find('Palazzo bianco con balconi')
  const slab = find('Soletta bianca'), gold = find('Palazzo giallo con logge')
  const palazzi = [yellow, pink, ochre, corner, south, north, white, slab, gold]
  const { object } = model([{ replace: [], palazzi }], ground, false, false, undefined, { signs: false })
  object.updateMatrixWorld(true)
  for (const [body, side, count, windows, eave, first = side] of [
    [yellow, 0, 4, 6, 14.3], [pink, 0, 7, 8, 16.21], [pink, 3, 2, 2, 16.21],
    [ochre, 0, 4, 5, 16.85], [corner, 0, 2, 6, 13.99],
    [south, 1, 4, 5, 14.5], [north, 1, 4, 5, 12.9], [white, 1, 2, 8, 13], [white, 2, 3, 8, 13, 1],
    [slab, 5, 3, 12, 22.75], [gold, 0, 3, 4, 16.45],
  ]) {
    const w = wall(body, side, ground), [x0, , z0] = w.at(0, 0, 0), [nx, nz] = w.n
    assert.ok(Math.abs(top(body) - eave) < .001)
    assert.equal(body.sides[first].rows[0].replace(/[.-]/g, '').length, windows)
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

test('Sulla casa di mattoni la gronda copre la cornice e i mattoni restano sul fianco', () => {
  const body = find('Casa di mattoni'), ground = () => 0, front = wall(body, 1, ground)
  const { object } = model([{ replace: [], palazzi: [body] }], ground)
  for (const out of [.25, 1.3]) {
    const ray = new Raycaster(new Vector3(...front.at(5, out, top(body) + 2)), new Vector3(0, -1, 0))
    const hit = ray.intersectObject(object, true)[0]
    assert.equal(hit.object.name, 'roofs')
    assert.ok(Math.abs(hit.point.y - top(body)) < .05)
  }
  for (const mobile of [false, true]) {
    const bricks = dettagli(ground, mobile).getObjectByName('brick').geometry
    bricks.computeBoundingBox()
    assert.ok(bricks.boundingBox.min.y > body.ground + body.floor)
    assert.ok(bricks.boundingBox.max.y < top(body))
  }
})

test('I due balconi sopra la pasticceria girano in via Adige senza interruzioni', () => {
  const body = find('Casa rosa ad angolo'), ground = () => 0
  const w = wall(body, 0, ground), side = wall(body, 1, ground)
  assert.equal(body.floors, 2)
  for (const mobile of [false, true]) {
    const { object } = model([{ replace: [], palazzi: [body] }], ground, mobile)
    object.updateMatrixWorld(true)
    for (const y of [body.ground, body.ground + body.floor]) {
      for (const [face, s] of [[w, w.length - 2], [w, w.length + .45], [side, 2]]) {
        const ray = new Raycaster(new Vector3(...face.at(s, .45, y + .3)), new Vector3(0, -1, 0))
        const hit = ray.intersectObject(object, true)[0]
        assert.ok(hit && Math.abs(hit.point.y - y - .02) < .001)
      }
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

test('Il condominio di via Monte Santo mantiene le falde del rilievo', () => {
  const body = monteSantoPiave.palazzi[1]
  const { object, obstacles } = model([{ replace: [], palazzi: [body] }], () => 233)
  object.updateMatrixWorld(true)
  const near = object.children.filter(mesh => mesh.userData.beyond === undefined)
  const [x0, z0] = body.ring[0]
  assert.deepEqual(obstacles[0].ring, body.ring)
  for (const [x, z] of [[-426.7, -619.3], [-429.8, -624.6]]) {
    const height = Math.min(...body.roof.planes.map(([a, b, c]) => a * (x - x0) + b * (z - z0) + c))
    const ray = new Raycaster(new Vector3(x, 270, z), new Vector3(0, -1, 0))
    const roof = ray.intersectObjects(near, true)[0]
    assert.ok(roof && Math.abs(roof.point.y - height) < .001)
    assert.ok(obstacles[0].top >= height)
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
