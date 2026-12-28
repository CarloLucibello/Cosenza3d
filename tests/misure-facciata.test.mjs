import { test } from 'node:test'
import assert from 'node:assert/strict'
import { palazzi } from '../src/corso/palazzo.ts'

// Front of 12 m along z = 0 facing +z: s runs from x = -12 to x = 0. Ground floor 4 m, two floors of 3 m, flat ground at 0 (shop floor at .6).
const probe = ({ side = {}, look = {}, mobile = false, ground = () => 0, rows = ['WBW', 'WLW'] } = {}) => {
  const p = {
    name: 'prova', ring: [[0, 0], [-12, 0], [-12, -10], [0, -10]], ground: 4, floor: 3, floors: 2, look: { wall: '#cccccc', ...look },
    sides: { 0: { shops: '.F.', rows, ...side }, 1: { blank: true }, 2: { blank: true }, 3: { blank: true } }, roof: { kind: 'flat', equipment: false },
  }
  return palazzi([{ replace: [], palazzi: [p] }], ground, mobile).object
}
const mesh = (object, name, far = false) => object.children.find(m => m.name === name && (m.userData.beyond !== undefined) === far)
const vertices = (object, name, far) => {
  const m = mesh(object, name, far)
  if (!m) return []
  const { array } = m.geometry.attributes.position, { start, count } = m.geometry.drawRange, end = Math.min(array.length / 3, start + count), out = []
  for (let i = start; i < end; i++) out.push([array[i * 3], array[i * 3 + 1], array[i * 3 + 2]])
  return out
}
const inside = (list, [x0, x1], [y0, y1], [z0, z1] = [-Infinity, Infinity]) => list.filter(([x, y, z]) => x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1)
const span = (list, axis) => [Math.min(...list.map(v => v[axis])), Math.max(...list.map(v => v[axis]))]
const near = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) < eps, `${a} invece di ${b}`)
const same = (a, b) => {
  assert.equal(a.children.length, b.children.length)
  a.children.forEach((m, i) => { for (const k of Object.keys(m.geometry.attributes)) assert.deepEqual(m.geometry.attributes[k].array, b.children[i].geometry.attributes[k].array, `${m.name} ${k}`) })
}
const count = object => object.children.filter(m => m.userData.beyond === undefined).reduce((sum, m) => sum + Math.min(m.geometry.attributes.position.count, m.geometry.drawRange.count), 0) / 3

// First floor from y = 4, second from 7; bays of 4 m: x from -12 to -8 (W), -8 to -4 (B or L), -4 to 0 (W).
const first = [4, 7], second = [7, 10], W = [-11.9, -8.1], middle = [-7.9, -4.1]
const measures = object => {
  const glass = vertices(object, 'glass'), details = [...vertices(object, 'details'), ...vertices(object, 'rails')], walls = vertices(object, 'walls')
  const slab = inside(details, middle, [3.8, 4.1], [.9, 2])
  return {
    reveal: span(inside(glass, W, first), 2)[0],
    sill: span(inside(glass, W, first), 1)[0],
    out: span(inside(details, middle, [3.8, 6.7]), 2)[1],
    width: span(inside(slab, [-12, 0], [3.8, 4.1], [1.02, 2]), 0).reduce((a, b) => b - a),
    depth: span(inside(walls, middle, second, [-5, 5]), 2)[0],
  }
}

test('Senza misure o con misure non valide il palazzo di prova resta quello di oggi', () => {
  const usual = measures(probe())
  near(usual.reveal, -.17 + .012); near(usual.sill, 4 + .95 + .06); near(usual.out, 1.05); near(usual.width, 2.5); near(usual.depth, -1.35)
  near(measures(probe({ mobile: true })).reveal, -.03 + .012)
  const explicit = { reveal: .17, balconyOut: 1.05, balconyWidth: 2.5, loggiaDepth: 1.35, sill: .95 }
  const wrong = { reveal: NaN, balconyOut: -1, balconyWidth: Infinity, loggiaDepth: -2, sill: NaN }
  for (const mobile of [false, true]) for (const look of [explicit, wrong]) same(probe({ mobile }), probe({ look, mobile }))
  same(probe({ look: { balconyOut: .95 }, side: { rail: 'stone' } }), probe({ side: { rail: 'stone' } }))
  same(probe({ side: { shopOpenings: [0, -3, NaN] } }), probe({ side: { shopOpenings: [0, 0, 0] } }))
  same(probe({ side: { canopy: [{ from: 2, to: 10, high: 3, low: NaN, out: 2, color: '#d8c9a6' }, { from: 6, to: 3, high: 3, low: 2, out: 2, color: '#d8c9a6' }] } }), probe())
})

test('Le misure per facciata arretrano i vetri, sporgono balconi, approfondiscono logge e alzano i davanzali', () => {
  const measured = measures(probe({ look: { reveal: .3, balconyOut: 1.4, balconyWidth: 1.8, loggiaDepth: 2, sill: .6 } }))
  near(measured.reveal, -.3 + .012); near(measured.out, 1.4); near(measured.width, 1.8); near(measured.depth, -2); near(measured.sill, 4 + .6 + .06)
  near(measures(probe({ side: { balconyOut: 1.2 } })).out, 1.2)
  // The phone draws no reveals, whatever the measure.
  near(measures(probe({ look: { reveal: .3 }, mobile: true })).reveal, -.03 + .012)
})

test('Una misura di un solo piano non cambia gli altri', () => {
  const object = probe({ side: { storeys: [{ reveal: .3 }, { loggiaDepth: 2 }] } }), glass = vertices(object, 'glass')
  near(span(inside(glass, W, first), 2)[0], -.3 + .012)
  near(span(inside(glass, W, second), 2)[0], -.17 + .012)
  near(measures(object).out, 1.05)
  near(measures(object).depth, -2)
})

test('Il portale F ha la larghezza di shopOpenings, vetri a terra incassati e una mostra con spessore', () => {
  for (const [openings, wide] of [[undefined, 1.7], [[0, 2.4, 0], 2.4]]) for (const mobile of [false, true]) {
    const object = probe({ side: { shopOpenings: openings }, mobile }), ground = [0, 4], width = list => span(list, 0).reduce((a, b) => b - a)
    near(width(inside(vertices(object, 'walls', true), [-12, 0], ground, [.29, .31])), wide)
    const details = vertices(object, 'details'), glass = inside(vertices(object, 'glass'), [-12, 0], ground)
    const proud = inside(details, [-12, 0], ground, [.079, .081])
    near(width(proud), wide + .52)
    assert.ok(span(proud, 1)[1] > 3.2, 'la mostra sale sopra il vano')
    near(span(glass, 1)[0], .6 + .08)
    near(span(glass, 2)[0], -(mobile ? .05 : .38) + .015)
    assert.equal(glass.length, 12, 'due ante di due triangoli')
    // Its outer edge is drawn on the computer only: a face that goes from the wall to the front of the surround.
    const edge = inside(details, [-6 - wide / 2 - .261, -6 - wide / 2 - .259], ground, [-.01, .01])
    assert.equal(edge.length > 0, !mobile)
  }
  // The surround narrows with the bay: an opening of 3.9 m is cut to 3.76 m and keeps .1 m on each side.
  const tight = probe({ side: { shopOpenings: [0, 3.9, 0] } })
  near(span(inside(vertices(tight, 'walls', true), [-12, 0], [0, 4], [.29, .31]), 0).reduce((a, b) => b - a), 3.76)
  near(span(inside(vertices(tight, 'details'), [-12, 0], [0, 4], [.079, .081]), 0).reduce((a, b) => b - a), 3.96)
})

test('La soglia supera entrambi gli stipiti e il pendio chiude i vani senza spazio', () => {
  for (const mobile of [false,true]) {
    // At the centre of the portal the street is level, but it rises at the right jamb.
    const land=(x,z)=>z>=-.4 && x>-5.5 && x<-4.5?1.1:0
    const house=probe({mobile,ground:land})
    near(span(inside(vertices(house,'glass'),middle,[0,4]),1)[0],1.1+.04+.08)
    const slope=probe({mobile,ground:(x,z)=>z>=-.4 && x>-8 && x<-4?6.3:0,rows:['WWW','WWW']})
    for (const far of [false,true]) {
      const windows=vertices(slope,far?'walls':'glass',far)
      const panes=far?windows.filter(v=>v[2]>.29):windows
      assert.equal(inside(panes,middle,[0,7]).length,0)
      assert.ok(inside(panes,middle,second).length>0)
      assert.ok(inside(panes,W,first).length>0)
    }
  }
})

test('La tenda copre da from a to, ha il bordo a out e i montanti scendono al suolo', () => {
  const canopy = { from: 2, to: 10, high: 3.4, low: 2.6, out: 2.8, color: '#d8c9a6' }
  const key = v => v.map(c => c.toFixed(4)).join()
  const groups = list => list.map(v => v[0]).sort((a, b) => a - b).reduce((n, x, i, all) => n + (i === 0 || x - all[i - 1] > .2 ? 1 : 0), 0)
  for (const mobile of [false, true]) {
    const ground = (x, z) => .03 * (x + 12) + .02 * z, plain = probe({ mobile, ground }), roofed = probe({ side: { canopy: [canopy] }, mobile, ground })
    const before = new Set(vertices(plain, 'details').map(key)), added = vertices(roofed, 'details').filter(v => !before.has(key(v)))
    const level = (ground(-12, 0) + ground(0, 0) + ground(0, -10) + ground(-12, -10)) / 4
    assert.ok(added.length > 0 && added.length % 3 === 0)
    const [x0, x1] = span(added, 0)
    assert.ok(x0 > -10.05 && x0 < -9.8 && x1 < -1.95 && x1 > -2.2, `da ${x0} a ${x1}`)
    near(span(added, 2)[1], 2.8)
    near(span(added, 1)[1], level + 3.4)
    // Everything below the valance is a post: its foot is on the ground, along a slope.
    const feet = added.filter(v => v[1] < level + 1)
    assert.equal(groups(feet), 4)
    for (const [x, y, z] of feet) near(y, ground(x, z) - .02, .005)
    assert.ok(span(feet, 1).reduce((a, b) => b - a) > .15, 'i montanti seguono il pendio')
    for (const posts of [0, 2, 3]) {
      const own = vertices(probe({ side: { canopy: [{ ...canopy, posts }] }, mobile, ground }), 'details').filter(v => !before.has(key(v)) && v[1] < level + 1)
      assert.equal(groups(own), posts)
    }
    // Beyond the range of the details a quad of the cloth stands on the shell.
    assert.equal(vertices(roofed, 'walls', true).length - vertices(plain, 'walls', true).length, 6)
    assert.equal(vertices(roofed, 'walls').length, vertices(plain, 'walls').length)
  }
})

test('Una tenda lungo un fronte piegato segue entrambi i lati senza vertici non validi', () => {
  const bent = { name: 'piegato', ring: [[0, 0], [-8, 0], [-16, -3], [-16, -12], [0, -12]], ground: 4, floor: 3, floors: 1, look: { wall: '#cccccc' }, roof: { kind: 'flat', equipment: false },
    sides: { 0: { shops: '.F.', rows: ['WWW'], run: 2, canopy: [{ from: 2, to: 14, high: 3.4, low: 2.6, out: 2.5, color: '#d8c9a6' }] } } }
  const object = palazzi([{ replace: [], palazzi: [bent] }], () => 0, false).object, added = vertices(object, 'details')
  assert.ok(added.every(v => v.every(Number.isFinite)))
  // The cloth reaches the second side: it goes beyond x = -8 and its outer edge turns with the front.
  assert.ok(inside(added, [-14, -8.1], [2.4, 3.6], [-.5, 2.5]).length > 0)
})

test('Portale e tenda restano pochi triangoli, meno sul telefono', () => {
  const canopy = { from: 2, to: 10, high: 3.4, low: 2.6, out: 2.8, color: '#d8c9a6' }
  for (const mobile of [false, true]) {
    const base = count(probe({ mobile, side: { shops: '...' } }))
    const portal = count(probe({ mobile, side: { shops: '.F.' } })) - base, tent = count(probe({ mobile, side: { shops: '...', canopy: [canopy] } })) - base
    assert.ok(portal < (mobile ? 40 : 70), `portale ${portal}`)
    assert.ok(tent < (mobile ? 40 : 140), `tenda ${tent}`)
  }
})
