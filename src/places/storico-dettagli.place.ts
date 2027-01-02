import * as THREE from 'three'
import type { Place } from '../places.ts'
import { random, type Obstacle } from '../geo.ts'
import { freeAfterUpload, side } from '../telefono.ts'
import { along, away, azimuth, frame, Kit, nearby, paint, type P2, type P3 } from './kit.ts'
import { lanternaABraccio } from './fronti/braccio.ts'
import { dipintoCorteo, dipintoVicolo } from './fronti/dipinti.ts'
import { poster } from './ovest/insegne.ts'

/** Orange plastic netting: a lattice of thin strands, cut out so that what lies behind shows through. */
function netting() {
  if (typeof document === 'undefined') return new THREE.MeshLambertMaterial({ color: 0xe8621a, transparent: true, opacity: .5, side: THREE.DoubleSide })
  const canvas = document.createElement('canvas'), size = side(256)
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  g.scale(size / 256, size / 256)
  g.strokeStyle = '#e8621a'
  g.lineWidth = 3
  g.beginPath()
  for (let i = -16; i <= 16; i++) {
    g.moveTo(0, i * 16)
    g.lineTo(256, i * 16 + 256)
    g.moveTo(0, i * 16 + 256)
    g.lineTo(256, i * 16)
  }
  g.stroke()
  const map = freeAfterUpload(new THREE.CanvasTexture(canvas), canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.userData.local = true
  return new THREE.MeshLambertMaterial({ map, alphaTest: .4, side: THREE.DoubleSide, color: 0xffffff })
}

/** Lanterns, painted panels and plaques of the old town that the photographs of 1 January 2027 show and the walls do not have. */
export default {
  name: 'storico-dettagli',
  replace: [],
  build: (ground, _, mobile) => {
    const k = new Kit(), object = new THREE.Group(), signs = new THREE.Group(), fence: Obstacle[] = []

    // Painted panel on the long wall of the house over the lane, near the corner, under two lanterns (C3D-60BA0E48, foto 11, 12).
    {
      const a: P2 = [37.59, -163.06], b: P2 = [20.02, -153.95], out = away(a, b, -1)
      const p = along(a, b, 16.4), y = ground(...p) + 1.7
      poster(signs, [p[0] + out[0] * .03, p[1] + out[1] * .03], out, y + 1.25, 4.2, 2.5, 'dipinto-vicolo', '#1c2b4d', dipintoVicolo, 512)
      for (const s of [14.2, 18.6]) lanternaABraccio(k, along(a, b, s), out, y + 3.15, { arm: .7, radius: 10 })
    }
    // Procession painted above the stairs of the little square, with an oval plaque under it (C3D-DC17773D, foto 13, 14).
    {
      const a: P2 = [53.96, -85.87], b: P2 = [49.23, -83.18], out = away(a, b, -1)
      const p = along(a, b, 2.7), y = ground(...p) + 3.2
      poster(signs, [p[0] + out[0] * .03, p[1] + out[1] * .03], out, y + 1, 3.1, 2, 'dipinto-corteo', '#c9a56b', dipintoCorteo, 384)
      poster(signs, [p[0] + out[0] * .03, p[1] + out[1] * .03], out, y - .55, 1.1, .62, 'targa-ovale', null, (g, w, h) => {
        g.fillStyle = '#8a6a48'
        g.beginPath()
        g.ellipse(w / 2, h / 2, w * .49, h * .49, 0, 0, 2 * Math.PI)
        g.fill()
        g.fillStyle = '#d8c7a4'
        g.beginPath()
        g.ellipse(w / 2, h / 2, w * .42, h * .41, 0, 0, 2 * Math.PI)
        g.fill()
      }, 128)
    }
    // Lantern on the corner of the palazzo that closes the little square to the south (C3D-DC17773D, foto 17, 18).
    {
      const c: P2 = [53.65, -101.91]
      lanternaABraccio(k, c, [-.221, .975], ground(...c) + 4.5, { arm: .75, radius: 14 })
    }
    // Lantern at the height of the first-floor balcony on the facade of the little square (C3D-DC17773D, foto 8).
    {
      const a: P2 = [40.49, -114.69], b: P2 = [32.42, -127.21], out: P2 = [.84, .54], p = along(a, b, 8)
      lanternaABraccio(k, p, out, ground(...p) + 4.6, { arm: .75, radius: 14 })
    }
    // Lantern on the west corner of the narrow house, at the height of its second floor (C3D-61476AA8, foto 16).
    {
      const p: P2 = [70.3, 28.4]
      lanternaABraccio(k, p, [-.97, .24], ground(...p) + 6.2, { arm: .7, radius: 14 })
    }
    // Three green cabinets against the round head of via Salfi, and a no-entry sign on a post (C3D-61476AA8, foto 5, 6, 8).
    {
      for (const x of [62.7, 63.35, 64]) {
        const z = 10.9, y = ground(x, z)
        k.add('armadio', new THREE.BoxGeometry(.5, 1.25, .32), new THREE.Matrix4().setPosition(x, y + .63, z))
        fence.push({ ring: [[x - .25, z - .16], [x + .25, z - .16], [x + .25, z + .16], [x - .25, z + .16]], top: y + 1.25 })
      }
      const x = 65.3, z = 12.6, y = ground(x, z)
      k.add('ferro', new THREE.CylinderGeometry(.03, .03, 2.3, 6), new THREE.Matrix4().setPosition(x, y + 1.15, z))
      k.add('rosso', new THREE.CylinderGeometry(.22, .22, .03, 14).rotateX(Math.PI / 2), new THREE.Matrix4().setPosition(x, y + 2.3, z + .03))
      k.add('bianco', new THREE.BoxGeometry(.3, .07, .035), new THREE.Matrix4().setPosition(x, y + 2.3, z + .05))
    }
    // A lamp on a bracket on the round head, over the cabinets, and the drain grate across the lane before it (C3D-61476AA8, foto 4, 8).
    {
      const p: P2 = [62.02, 9.3]
      lanternaABraccio(k, p, [-1, 0], ground(...p) + 4.8, { arm: .6, radius: 12 })
      for (let x = 61.7; x < 64.6; x += .12) k.add('griglia', new THREE.BoxGeometry(.05, .02, .5), new THREE.Matrix4().setPosition(x, ground(x, 13.3) + .02, 13.3))
      k.add('ferro', new THREE.BoxGeometry(3, .015, .56), new THREE.Matrix4().setPosition(63.15, ground(63.15, 13.3) + .008, 13.3))
    }
    // The ground floor of the palazzo grigio of Piazza Duomo: a lamp on a curved bracket on the pier beside the shutter, and a small arched
    // shrine in the wall over the brown door (C3D-61476AA8, foto 24).
    {
      // The bays of this front run from its end, as seen from the square: the pier beside the garage is 4.6 m from the start of the ring.
      const a: P2 = [70.79, 53.05], b: P2 = [80.05, 56.45], out = away(a, b), lamp = along(a, b, 4.6), shrine = (y: number) => ground(...along(a, b, .75)) + y
      lanternaABraccio(k, lamp, out, ground(...lamp) + 4.8, { arm: .5, radius: 12 })
      k.panel('nicchia', along(a, b, .52), along(a, b, .98), shrine(5.5), shrine(6.3), out, .05, .2)
      k.panel('conci', along(a, b, .44), along(a, b, 1.06), shrine(5.4), shrine(5.5), out, .07)
    }
    // Wrought-iron lanterns on brackets on the right wall going up the Corso, about every eight metres (C3D-60BA0E48, foto 5; spacing stimato).
    {
      const a: P2 = [-6.5, -170.7], b: P2 = [-25.4, -184.3], out = away(a, b, -1)
      for (const s of [3.5, 11, 18.5]) {
        const p = along(a, b, s)
        lanternaABraccio(k, p, out, ground(...p) + 4.6, { arm: .7, radius: 14 })
      }
    }
    // The long sign of dark wood over the third opening of the east side of the Corso, after the door with the number 124: red italic letters
    // (C3D-2F5667D9, foto 4; the position along the wall is the third of seven equal bays).
    {
      const a: P2 = [66.3, -75.4], b: P2 = [76, -51.3], out = away(a, b, -1), p = along(a, b, 9.25)
      poster(signs, [p[0] + out[0] * .16, p[1] + out[1] * .16], out, ground(...p) + 3.55, 3.1, .95, 'corso-120', '#34261f', (g, w, h) => {
        g.fillStyle = '#c23a2c'
        g.font = `italic ${Math.round(h * .52)}px Georgia, serif`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('Corso 120', w / 2, h * .52, w * .8)
      }, 256)
    }
    // A raised strip of cobbles, three metres wide, along the foot of the ruin: one step up with a stone kerb, a terracotta planter with a yucca
    // at its head, and iron bollards along the kerb at the far end (C3D-DC17773D, foto 11).
    {
      const a: P2 = [37.8, -103.2], b: P2 = [45.3, -107.3], out = away(a, b, -1), w = 3.1
      const P = (s: number, d: number): P2 => { const p = along(a, b, s); return [p[0] + out[0] * d, p[1] + out[1] * d] }
      const ring = [P(-.2, 0), P(8.7, 0), P(8.7, w), P(-.2, w)], top = (p: P2): P3 => [p[0], ground(...p) + .17, p[1]]
      k.walkable('ciottolo', fence, top(ring[0]), top(ring[1]), top(ring[2]))
      k.walkable('ciottolo', fence, top(ring[0]), top(ring[2]), top(ring[3]))
      for (let i = 1; i < 4; i++) {
        const p = ring[i], q = ring[(i + 1) % 4], n: P3 = [q[1] - p[1], 0, p[0] - q[0]], up = (r: P2): P3 => top(r), low = (r: P2): P3 => [r[0], ground(...r) - .3, r[1]]
        k.face('cordolo', n, low(p), low(q), up(q), up(p))
      }
      const planter = P(7.4, 1.5), py = ground(...planter) + .17
      k.add('coccio', new THREE.BoxGeometry(1.1, .5, .42).rotateY(Math.atan2(a[1] - b[1], b[0] - a[0])), new THREE.Matrix4().setPosition(planter[0], py + .25, planter[1]))
      k.add('foglie', new THREE.CylinderGeometry(.04, .05, .9, 6), new THREE.Matrix4().setPosition(planter[0], py + .95, planter[1]))
      for (let i = 0; i < 10; i++) {
        const lean = .7 + (i % 3) * .15, len = .75 + (i % 4) * .08
        k.add('foglie', new THREE.ConeGeometry(.03, len, 4).translate(0, len / 2, 0).rotateZ(lean).rotateY(i * 2.2), new THREE.Matrix4().setPosition(planter[0], py + 1.4, planter[1]))
      }
      fence.push({ ring: [P(6.85, 1.29), P(7.95, 1.29), P(7.95, 1.71), P(6.85, 1.71)], top: py + .5 })
      for (const s of [.7, 2.2, 3.7]) {
        const p = P(s, w - .12), y = ground(...p) + .17
        k.add('ferro', new THREE.CylinderGeometry(.045, .055, .95, 8), new THREE.Matrix4().setPosition(p[0], y + .475, p[1]))
        k.add('ferro', new THREE.SphereGeometry(.07, 8, 6), new THREE.Matrix4().setPosition(p[0], y + .98, p[1]))
        fence.push({ ring: [[p[0] - .08, p[1] - .08], [p[0] + .08, p[1] - .08], [p[0] + .08, p[1] + .08], [p[0] - .08, p[1] + .08]], top: y + 1.05 })
      }
    }
    // Two old painted signs over the shutters of the shops on the wall of the lane (C3D-DC17773D, foto 8): the paint has faded to a few
    // ochre strokes that do not read as words, on plaster that has lost patches. They stand where the signs of the shops are.
    {
      const a: P2 = [40.5, -114.7], b: P2 = [32.4, -127.2], out = away(a, b, -1), rand = random(8821)
      for (const [s, key] of [[2.45, 'insegna-vecchia-1'], [7.4, 'insegna-vecchia-2']] as [number, string][]) {
        const p = along(a, b, s)
        poster(signs, [p[0] + out[0] * .1, p[1] + out[1] * .1], out, ground(...p) + 3.95, 2.9, .78, key, '#b9aa8c', (g, w, h) => {
          g.fillStyle = '#a99a7c'; g.fillRect(0, 0, w, h)
          g.strokeStyle = '#8b7d62'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10)
          g.fillStyle = 'rgba(170,120,60,.55)'
          let x = w * .12
          while (x < w * .86) { const lw = w * (.02 + rand() * .035); g.fillRect(x, h * (.3 + rand() * .06), lw, h * (.32 + rand() * .1)); x += lw + w * .012 }
          g.fillStyle = 'rgba(205,195,170,.5)'
          for (let i = 0; i < 6; i++) g.fillRect(rand() * w * .9, rand() * h * .7, w * (.03 + rand() * .06), h * (.1 + rand() * .2))
          g.strokeStyle = 'rgba(70,60,48,.35)'; g.lineWidth = 1.5
          for (let i = 0; i < 3; i++) { let x = rand() * w; g.beginPath(); g.moveTo(x, 0); for (let y = h / 4; y <= h; y += h / 4) g.lineTo(x += (rand() - .5) * w * .02, y); g.stroke() }
        }, 256)
      }
    }
    // The shop at the left of the arch of the palazzo grigio: a frame of pink wood with a board in the middle, script lettering and a painted
    // panel on each side (C3D-61476AA8, foto 24).
    {
      const a: P2 = [70.79, 53.05], b: P2 = [80.05, 56.45], out = away(a, b), p = along(a, b, 6.8), y = ground(...p)
      poster(signs, [p[0] + out[0] * .12, p[1] + out[1] * .12], out, y + 3.55, 3.1, .66, 'bottega-arte', '#c4907c', (g, w, h) => {
        g.fillStyle = '#c4907c'; g.fillRect(0, 0, w, h)
        g.fillStyle = '#e9dcc4'; g.fillRect(w * .26, h * .12, w * .48, h * .76)
        g.fillStyle = '#d9cbb0'; for (const x of [.04, .78]) g.fillRect(w * x, h * .14, w * .18, h * .72)
        g.fillStyle = '#5a4a3c'; g.font = `italic ${Math.round(h * .3)}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
        g.fillText('Bottega', w * .47, h * .35, w * .4); g.fillText('d’Arte', w * .47, h * .7, w * .4)
        g.fillStyle = '#6f8fa6'; g.beginPath(); g.ellipse(w * .13, h * .5, w * .06, h * .28, 0, 0, 7); g.fill()
        g.fillStyle = '#c9a23c'; g.fillRect(w * .82, h * .32, w * .1, h * .36)
      }, 256)
      for (const d of [-1.52, 1.52]) {
        const q = along(a, b, 6.8 + d)
        k.panel('rosa', along(a, b, 6.7 + d), along(a, b, 6.9 + d), ground(...q) + .05, ground(...q) + 3.45, out, .1)
      }
    }
    // Lantern above the portal of the narrow house of Piazza San Giovanni (C3D-60BA0E48, foto 16).
    {
      const a: P2 = [6.47, -196.01], b: P2 = [22.13, -204.1], p = along(a, b, 2.2)
      lanternaABraccio(k, p, [.46, .89], ground(...p) + 4.7, { arm: .7, radius: 14 })
    }
    // The lot left by the demolition, in front of the blank wall: grass, blocks of pale stone and a fence of orange netting on steel posts
    // along the two sides that give on the street (C3D-DC17773D, foto 1-4).
    {
      const lot: P2[] = [[41.4, -121.5], [45.1, -114.35], [59.7, -122.04], [55.17, -128.97], [55, -129.6]]
      const inside = ([x, z]: P2) => lot.reduce((o, a, i) => { const b = lot[(i + 1) % lot.length]; return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !o : o }, false)
      const top = (x: number, z: number): P3 => [x, ground(x, z) + .05, z]
      for (let x = 40; x < 61; x++) for (let z = -131; z < -113; z++) if (inside([x + .5, z + .5])) k.face('erba', [0, 1, 0], top(x, z), top(x + 1, z), top(x + 1, z + 1), top(x, z + 1))
      const rand = random(3301)
      for (let i = 0, made = 0; i < 200 && made < 9; i++) {
        const x = 43 + rand() * 15, z = -130 + rand() * 15
        if (!inside([x, z]) || !inside([x - 1, z - 1]) || !inside([x + 1, z + 1])) continue
        made++
        const w = .6 + rand() * .7, h = .3 + rand() * .3, d = .4 + rand() * .4
        k.add('blocco', new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeRotationY(rand() * 3).setPosition(x, ground(x, z) + h / 2, z))
      }
      for (const [a, b] of [[[55, -129.6], [41.4, -121.5]], [[41.4, -121.5], [45.1, -114.35]]] as [P2, P2][]) {
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(length / 2.4)
        for (let i = 0; i <= n; i++) {
          const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n
          k.add('ferro', new THREE.BoxGeometry(.05, 1.4, .05), new THREE.Matrix4().setPosition(x, ground(x, z) + .7, z))
          if (i) {
            const u = a[0] + (b[0] - a[0]) * (i - 1) / n, v = a[1] + (b[1] - a[1]) * (i - 1) / n
            k.face('rete', [-(b[1] - a[1]), 0, b[0] - a[0]], [u, ground(u, v) + .12, v], [x, ground(x, z) + .12, z], [x, ground(x, z) + 1.25, z], [u, ground(u, v) + 1.25, v])
            fence.push({ ring: [[u - .05, v - .05], [x - .05, z - .05], [x + .05, z + .05], [u + .05, v + .05]], top: ground(x, z) + 1.3 })
          }
        }
      }
    }
    // The blank wall of the lot: irregular stone, grey-beige, with the plaster of the rooms that leaned against it left in patches with torn edges,
    // of very different sizes (some two floors high, grey, cream and one nearly white), and the pockets of the floor beams as short dark strips
    // (C3D-DC17773D, foto 3-5; the measures are estimated on the photographs).
    {
      const a: P2 = [59.7, -122], b: P2 = [45.9, -114.8], out = away(a, b, -1), rand = random(4471)
      const foot = Math.min(ground(...a), ground(...b)) - .2
      const at = (s: number, y: number, lift: number): P3 => { const p = along(a, b, s); return [p[0] + out[0] * lift, foot + y, p[1] + out[1] * lift] }
      const wall = (m: string, s0: number, s1: number, y0: number, y1: number, lift: number) =>
        k.panel(m, along(a, b, s0), along(a, b, s1), foot + y0, foot + y1, out, lift)
      // A rectangle whose edges are broken every half metre, filled with triangles on the plane of the wall.
      const patch = (m: string, s0: number, s1: number, y0: number, y1: number, lift: number, torn = .13) => {
        const contour: THREE.Vector2[] = [], jig = () => (rand() - .5) * 2 * torn
        const edge = (x0: number, z0: number, x1: number, z1: number) => {
          const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / .5))
          for (let i = 0; i < n; i++) contour.push(new THREE.Vector2(x0 + (x1 - x0) * i / n + jig(), z0 + (z1 - z0) * i / n + jig()))
        }
        edge(s0, y0, s1, y0); edge(s1, y0, s1, y1); edge(s1, y1, s0, y1); edge(s0, y1, s0, y0)
        for (const [i, j, l] of THREE.ShapeUtils.triangulateShape(contour, [])) k.face(m, [out[0], 0, out[1]], at(contour[i].x, contour[i].y, lift), at(contour[j].x, contour[j].y, lift), at(contour[l].x, contour[l].y, lift))
      }
      wall('sasso', 0, 15.6, -.3, 18, .035)
      for (const [m, s0, s1, y0, y1] of [
        ['calce1', .4, 2.7, 5, 7.7], ['calce2', .7, 2.2, 9.7, 12.6], ['calce1', 1.2, 2.9, 14.3, 16.5],
        ['calce1', 3.6, 6.9, 4.8, 10.7], ['calce2', 4.4, 6.3, 11.3, 13.5], ['calce1', 3.9, 5.7, 14.6, 17.3],
        ['calce2', 7.5, 9.4, 5.5, 7.3], ['calce1', 7.3, 10.3, 8.3, 12.7], ['calce3', 11, 13.7, 7.4, 11.3], ['calce1', 11.5, 14.7, 12.1, 14.7],
        ['calce2', 12.2, 15.3, 4.6, 6.5], ['calce2', 13.3, 15.5, 15.3, 17.7], ['calce1', 7.9, 9.7, 13.6, 16.7], ['calce2', 9.7, 10.5, 14.7, 15.7], ['calce1', 6.9, 7.7, 9, 9.9],
      ] as [string, number, number, number, number][]) patch(m, s0, s1, y0, y1, m === 'calce3' ? .055 : .045)
      for (const [y, strips] of [[4.7, [[.2, 2.4], [6.2, 9.8], [13.4, 15.4]]], [9.3, [[2.2, 5], [9.9, 11.2], [14, 15.4]]], [13.8, [[.6, 3.1], [7, 8.4], [11.5, 14.2]]], [17.7, [[1, 4.2], [8.3, 12.2]]]] as [number, number[][]][])
        for (const [s0, s1] of strips) wall('trave', s0, s1, y, y + .14, .06)
    }
    // Two carved roundels beside the arch of the palazzo at the end of via Bombini, at the height of its haunches (C3D-DC17773D, foto 1).
    {
      const a: P2 = [55.4, -133.6], b: P2 = [65.9, -140.2], out = away(a, b, -1), az = azimuth(out)
      for (const s of [2.05, 4.95]) {
        const p = along(a, b, s), f = frame(p[0], p[1], az)
        k.add('conci', new THREE.CylinderGeometry(.36, .36, .08, 20).rotateX(Math.PI / 2), f.matrix(.04, ground(...p) + 4.35, 0))
        k.add('nicchia', new THREE.CylinderGeometry(.27, .27, .1, 20).rotateX(Math.PI / 2), f.matrix(.05, ground(...p) + 4.35, 0))
      }
    }
    // The ruined ground floor of the house at the end of the little square: stone and brick where the plaster has gone, two rusty grates and
    // a roof of corrugated sheet over half of it, and a large rust-coloured drainpipe on its corner (C3D-DC17773D, foto 11, 12).
    {
      const a: P2 = [37.8, -103.2], b: P2 = [45.3, -107.3], out = away(a, b, -1), foot = Math.min(ground(...a), ground(...b)) - .2
      const wall = (m: string, s0: number, s1: number, y0: number, y1: number, lift: number) => k.panel(m, along(a, b, s0), along(a, b, s1), foot + y0, foot + y1, out, lift)
      wall('sasso', 0, 5.2, -.3, 3.4, .04)
      wall('mattoni', 5.2, 8.5, -.3, 3.4, .04)
      wall('sasso', 5.2, 6.4, 1.6, 3.4, .045)
      for (const s of [1.1, 3.3]) {
        wall('ruggine', s, s + 1, .7, 2.1, .06)
        for (let i = 1; i < 5; i++) { wall('trave', s + i * .2 - .01, s + i * .2 + .01, .7, 2.1, .075); wall('trave', s, s + 1, .7 + i * .28, .72 + i * .28, .075) }
      }
      const top = foot + 3.6, q = [along(a, b, 5.2), along(a, b, 8.4)], far = q.map(([x, z]): P2 => [x + out[0] * 1.35, z + out[1] * 1.35])
      k.face('lamiera', [0, 1, .3], [q[0][0], top, q[0][1]], [q[1][0], top, q[1][1]], [far[1][0], top - .45, far[1][1]], [far[0][0], top - .45, far[0][1]])
      k.face('lamiera', [0, -1, -.3], [q[0][0], top, q[0][1]], [q[1][0], top, q[1][1]], [far[1][0], top - .45, far[1][1]], [far[0][0], top - .45, far[0][1]])
      const corner: P2 = [b[0] + out[0] * .1 + .08, b[1] + out[1] * .1 - .05], base = ground(...corner)
      k.add('ruggine', new THREE.CylinderGeometry(.11, .11, 250.2 - base, 8), new THREE.Matrix4().setPosition(corner[0], (base + 250.2) / 2, corner[1]))
    }
    // The back of the open ground at the top of the Corso: the wall of the collapsed house is rubble up to the first floor, with three white
    // drainpipes, and a slender buttress leans on its left end (C3D-60BA0E48, foto 2, 6).
    {
      const a: P2 = [-13.6, -196.8], b: P2 = [-8.4, -200.1], out = away(a, b, -1), foot = Math.min(ground(...a), ground(...b)) - .2
      k.panel('sasso', a, b, foot - .2, foot + 4.2, out, .04)
      const pipe = (s: number, y: number) => { const p = along(a, b, s); k.add('pvc', new THREE.CylinderGeometry(.05, .05, y, 8), new THREE.Matrix4().setPosition(p[0] + out[0] * .09, ground(...p) - .2 + y / 2, p[1] + out[1] * .09)) }
      pipe(1.1, 9.2); pipe(4.6, 9.2); pipe(5.6, 9.2)
      const f = frame(...along(a, b, -.45), azimuth(out))
      k.add('calce', new THREE.BoxGeometry(.85, 6.4, .6), f.matrix(.3, ground(...along(a, b, -.45)) + 3, 0))
      // Lamp over the rubble, on a bracket.
      lanternaABraccio(k, along(a, b, 4), out, foot + 4.2, { arm: .5, radius: 9 })
    }
    // Long yellow wall of the lane towards Via Santa Lucia: balconies on brackets with an iron rail at the first and second floor, a lamp past
    // the end of the lower one (C3D-60BA0E48, foto 8; the upper one stimato). The slabs are level while the lane climbs: the lower clears the ground by about 2.7 m at its far end.
    {
      const a: P2 = [8.2, -151.2], b: P2 = [0.3, -141.4], out = away(a, b, -1), depth = .85, s0 = .1, s1 = 6.35
      const at = (s: number, o: number): P2 => { const [x, z] = along(a, b, s); return [x + out[0] * o, z + out[1] * o] }
      for (const y of [ground(...a) + 3.6, ground(...a) + 7.3]) {
        const slab = [at(s0, 0), at(s1, 0), at(s1, depth), at(s0, depth)]
        k.walls('cordolo', slab, y - .16, y)
        k.cap('cordolo', slab, y)
        k.cap('cordolo', slab, y - .16, [], true)
        fence.push({ ring: slab, top: y, overhead: true })
        const box = (s: number, o: number, w: number, d: number, y0: number, y1: number, m = 'ferro') => {
          const [x, z] = at(s, o), u = along([0, 0], [b[0] - a[0], b[1] - a[1]], w / 2), v = [out[0] * d / 2, out[1] * d / 2]
          k.prism(m, [[x - u[0] - v[0], z - u[1] - v[1]], [x + u[0] - v[0], z + u[1] - v[1]], [x + u[0] + v[0], z + u[1] + v[1]], [x - u[0] + v[0], z - u[1] + v[1]]], y0, y1)
        }
        for (let s = s0 + .4; s < s1; s += 1.5) box(s, .2, .1, .36, y - .36, y - .16, 'ferro')
        const top = y + 1
        box((s0 + s1) / 2, depth - .02, s1 - s0, .04, top - .04, top)
        box((s0 + s1) / 2, depth - .02, s1 - s0, .03, y + .08, y + .11)
        for (const s of [s0, s1]) box(s, depth / 2, .04, depth, top - .04, top)
        const gap = mobile ? .28 : .14
        for (let s = s0 + .06; s < s1; s += gap) box(s, depth - .02, .02, .02, y + .1, top - .04)
        for (const s of [s0 + .02, s1 - .02]) for (let o = gap; o < depth; o += gap) box(s, o, .02, .02, y + .1, top - .04)
        if (y < ground(...a) + 5) lanternaABraccio(k, at(s1 + .4, 0), out, y - .2, { arm: .7, radius: 12 })
      }
    }
    // Stone flight up to the door of the narrow house beside the palazzo of Piazza San Giovanni, with a whitewashed parapet on its left
    // (C3D-60BA0E48, foto 16). Eight steps and the width of the door are stimati.
    {
      const a: P2 = [4, -194.6], b: P2 = [6.5, -196], out = away(a, b, -1), steps = 8, rise = .16, tread = .3, sl = 1.55, sr = 2.85
      const at = (s: number, o: number): P2 => { const [x, z] = along(a, b, s); return [x + out[0] * o, z + out[1] * o] }
      const base = ground(...at((sl + sr) / 2, steps * tread)), y = (i: number) => base + (i + 1) * rise
      const low = (x: number, z: number) => ground(x, z) - .25
      for (let i = 0; i < steps; i++) {
        const o0 = (steps - 1 - i) * tread, o1 = o0 + tread, ring = [at(sl, o0), at(sr, o0), at(sr, o1), at(sl, o1)]
        k.prism(i < 2 ? 'blocco' : 'ciottolo', ring, low, y(i))
        fence.push({ ring, top: y(i), tread: true })
        const wall = [at(sl - .2, o0), at(sl, o0), at(sl, o1), at(sl - .2, o1)]
        fence.push({ ring: wall, top: y(i) + .9 })
      }
      const thr = y(steps - 1), slope = (o: number) => base + (steps * tread - o) * rise / tread + rise + .8, lo = steps * tread + .05
      const at3 = (s: number, o: number, h: number): P3 => { const [x, z] = at(s, o); return [x, h, z] }, sw = sl - .2
      const toward: P3 = [at(sl, 0)[0] - at(sw, 0)[0], 0, at(sl, 0)[1] - at(sw, 0)[1]], flat: P3 = [-toward[0], 0, -toward[2]]
      k.face('bianco', toward, at3(sl, lo, base - .35), at3(sl, 0, base - .35), at3(sl, 0, slope(0)), at3(sl, lo, slope(lo)))
      k.face('bianco', flat, at3(sw, lo, base - .35), at3(sw, 0, base - .35), at3(sw, 0, slope(0)), at3(sw, lo, slope(lo)))
      k.face('bianco', [0, 1, 0], at3(sw, lo, slope(lo)), at3(sl, lo, slope(lo)), at3(sl, 0, slope(0)), at3(sw, 0, slope(0)))
      k.face('bianco', [out[0], 0, out[1]], at3(sw, lo, base - .35), at3(sl, lo, base - .35), at3(sl, lo, slope(lo)), at3(sw, lo, slope(lo)))
      const [px, pz] = at((sl + sw) / 2, lo - .1)
      k.add('bianco', new THREE.CylinderGeometry(.09, .12, .5, 8), new THREE.Matrix4().setPosition(px, slope(lo) + .2, pz))
      k.add('bianco', new THREE.SphereGeometry(.11, 8, 6), new THREE.Matrix4().setPosition(px, slope(lo) + .5, pz))
      k.panel('bianco', at(sl, 0), at(sr, 0), thr, thr + 2.25, out, .03)
      k.panel('fessura', at(1.75, 0), at(2.65, 0), thr, thr + 2.05, out, .06)
    }
    // Terrace on the Corso in front of the long worn palazzo: a wall about 3.5 m high with a plank gate, a narrow bricked-up door and a shop
    // at the far end, and above it an iron railing with plants in pots (C3D-60BA0E48, foto 9, 10).
    {
      const b: P2 = [6.3, -156.2], a: P2 = [-1.85, -162.1], ring: P2[] = [a, b, [1.5, -148.5], [-5.5, -152.45], [-5.5, -156.1]], deck = 239.2
      const low = (x: number, z: number) => ground(x, z) - .3, rand = random(908)
      k.walls('terrazzo', ring, low, deck)
      k.cap('lastrico', ring, deck)
      const sides: [P2, P2][] = [[b, a], [ring[2], b]], out = away(b, a, -1)
      for (const [p, q] of sides) {
        const n = away(p, q, -1), l = Math.hypot(q[0] - p[0], q[1] - p[1]), turn = Math.atan2(p[1] - q[1], q[0] - p[0])
        const bar = (m: string, s: number, y: number, size: [number, number, number], off = 0) => { const [x, z] = along(p, q, s); k.add(m, new THREE.BoxGeometry(...size), new THREE.Matrix4().makeRotationY(turn).setPosition(x + n[0] * off, y, z + n[1] * off)) }
        bar('cornice', l / 2, deck - .06, [l + .2, .22, .5], 0)
        for (const y of [.1, .92]) bar('ferro', l / 2, deck + y, [l, .04, .05], -.05)
        for (let s = .07; s < l; s += .15) bar('ferro', s, deck + .5, [.022, .84, .022], -.05)
        for (let s = .05; s < l + .1; s += l / Math.round(l / 2.6)) bar('ferro', s, deck + .55, [.09, 1.1, .09], -.05)
        for (let s = .8; s < l - .4; s += .9 + rand() * 1.1) {
          const [x, z] = along(p, q, s), size = .13 + rand() * .12, at = (dx: number, y: number, dz: number) => new THREE.Matrix4().setPosition(x - n[0] * .4 + dx, deck + y, z - n[1] * .4 + dz)
          k.add('coccio', new THREE.CylinderGeometry(.2, .14, .34, 8), at(0, .17, 0))
          for (let i = 0; i < 6; i++) k.add('foglie', new THREE.IcosahedronGeometry(size, 0).rotateY(rand() * 3).scale(1, .8 + rand(), 1), at((rand() - .5) * .45, .42 + i * size * .55, (rand() - .5) * .45))
        }
      }
      let foot = 0
      const panel = (m: string, s0: number, s1: number, y0: number, y1: number, lift: number) => k.panel(m, along(b, a, s0), along(b, a, s1), foot + y0, foot + y1, out, lift)
      const stand = (s0: number, s1: number) => { foot = Math.min(ground(...along(b, a, s0)), ground(...along(b, a, s1))) }
      stand(.5, 3.9)
      panel('giallo', .5, 3.9, -.2, 3.05, .03)
      panel('assi', .85, 3.55, 0, 2.3, .05)
      for (let s = .85; s < 3.5; s += .27) panel('fessura', s, s + .025, 0, 2.3, .06)
      panel('fessura', .85, 3.55, 2.36, 2.72, .05)
      for (let s = .9; s < 3.55; s += .13) panel('assi', s, s + .035, 2.36, 2.72, .065)
      stand(4.5, 5.5)
      panel('assi', 4.5, 5.5, .05, 2.35, .05)
      for (const s of [4.8, 5.17]) panel('fessura', s, s + .025, .05, 2.35, .06)
      stand(7.1, 9.75)
      panel('bianco', 7.1, 9.75, -.2, 3.05, .03)
      panel('serranda', 7.5, 9.35, 0, 2.25, .05)
      for (let y = .12; y < 2.2; y += .16) panel('fessura', 7.5, 9.35, y, y + .012, .055)
      const [x, z] = along(b, a, 8.43)
      poster(signs, [x + out[0] * .07, z + out[1] * .07], out, foot + 2.63, 1.9, .42, 'arte-in-corso', '#e9e6dc', (g, w, h) => {
        g.fillStyle = '#3a2f2c'
        g.font = `italic ${Math.round(h * .5)}px Georgia, serif`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('L’Arte in corso', w / 2, h * .53)
      }, 256)
      fence.push({ ring, top: deck + .95 })
    }
    const body = k.build({ terrazzo: paint(0xb5aa90, 'plaster'), lastrico: paint(0x8f897c, 'stone'), cornice: paint(0xa39c8c, 'stone'), giallo: paint(0xd2bd7a, 'plaster'), assi: paint(0x6d665c, 'smooth'), fessura: paint(0x2c2926, 'smooth'), serranda: paint(0x9aa0a0, 'smooth'), coccio: paint(0x9c5a3c, 'smooth'), foglie: paint(0x4c6136, 'smooth'), erba: paint(0x66763a, 'smooth'), blocco: paint(0xcfc6b0, 'stone'), conci: paint(0xbdb39c, 'stone'), ciottolo: paint(0x8a8376, 'stone'), cordolo: paint(0x9c9484, 'stone'), rosa: paint(0xc4907c, 'smooth'), mattoni: paint(0x8c6a58, 'stone'), pvc: paint(0xd9d5ca, 'smooth'), ruggine: paint(0x6b4e3e, 'smooth'), lamiera: paint(0x6a5b50, 'smooth'), nicchia: paint(0x8b806c, 'stone'), sasso: paint(0xc9bfa8, 'stone'), calce: paint(0xc9bca3, 'plaster'), calce1: paint(0xe9e3d3), calce2: paint(0xf3e9cf), calce3: paint(0xfcfaf3), trave: paint(0x6a5c4c, 'smooth'), rete: netting(), armadio: paint(0x3b7a5a, 'smooth'), rosso: paint(0xb8302a, 'smooth'), bianco: paint(0xeeeae0, 'smooth'), ferro: paint(0x2b2a28, 'smooth'), griglia: paint(0x45423d, 'smooth'), vetro: new THREE.MeshLambertMaterial({ color: 0xe9ca89, emissive: 0x49310f }) })
    nearby(body, mobile ? 150 : 400)
    object.add(body)
    object.add(signs)
    nearby(signs, mobile ? 120 : 260)
    return { object, obstacles: fence }
  },
} satisfies Place
