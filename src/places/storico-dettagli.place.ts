import * as THREE from 'three'
import type { Place } from '../places.ts'
import { random } from '../geo.ts'
import { freeAfterUpload } from '../telefono.ts'
import { Kit, paint, type P2, type P3 } from './kit.ts'
import { lanternaABraccio } from './fronti/braccio.ts'
import { dipintoCorteo, dipintoVicolo } from './fronti/dipinti.ts'
import { poster } from './ovest/insegne.ts'

/** Orange plastic netting: a lattice of thin strands, cut out so that what lies behind shows through. */
function netting() {
  if (typeof document === 'undefined') return new THREE.MeshLambertMaterial({ color: 0xe8621a, transparent: true, opacity: .5, side: THREE.DoubleSide })
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d')!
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
    const k = new Kit(), object = new THREE.Group(), signs = new THREE.Group(), fence: { ring: P2[], top: number }[] = []
    // Point along a wall from a to b, and the unit vector pointing away from it.
    const along = (a: P2, b: P2, s: number): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l] }
    const away = (a: P2, b: P2, flip = 1): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l * flip, (a[0] - b[0]) / l * flip] }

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
    const body = k.build({ terrazzo: paint(0xb5aa90, 'plaster'), lastrico: paint(0x8f897c, 'stone'), cornice: paint(0xa39c8c, 'stone'), giallo: paint(0xd2bd7a, 'plaster'), assi: paint(0x6d665c, 'smooth'), fessura: paint(0x2c2926, 'smooth'), serranda: paint(0x9aa0a0, 'smooth'), coccio: paint(0x9c5a3c, 'smooth'), foglie: paint(0x4c6136, 'smooth'), erba: paint(0x66763a, 'smooth'), blocco: paint(0xcfc6b0, 'stone'), rete: netting(), armadio: paint(0x3b7a5a, 'smooth'), rosso: paint(0xb8302a, 'smooth'), bianco: paint(0xeeeae0, 'smooth'), ferro: paint(0x2b2a28, 'smooth'), vetro: new THREE.MeshLambertMaterial({ color: 0xe9ca89, emissive: 0x49310f }) })
    for (const m of body.children) m.userData.range = mobile ? 150 : 400
    object.add(body)
    object.add(signs)
    for (const sign of signs.children) sign.userData.range = mobile ? 120 : 260
    // The lane needs one solid piece for the model to count: the base of the corner lantern.
    const c: P2 = [53.65, -101.91], y = ground(...c)
    return { object, obstacles: [{ ring: [[c[0] - .1, c[1] - .1], [c[0] + .1, c[1] - .1], [c[0] + .1, c[1] + .1], [c[0] - .1, c[1] + .1]], top: y + .3 }, ...fence] }
  },
} satisfies Place
