import * as THREE from 'three'
import type { Obstacle } from '../geo.ts'
import { accendi } from '../lampade.ts'
import type { Place } from '../places.ts'
import { lanternaABraccio } from './fronti/braccio.ts'
import { along, away, azimuth, frame, Kit, nearby, paint, type P2, type P3 } from './kit.ts'
import { poster } from './ovest/insegne.ts'

// Largo Franco Dionesalvi is the re-entrant of the footprint 37ab3237bb5d477b-0:12 on the east side of the Corso: the Casa delle Culture
// with three arched doors and a continuous balcony on the east, the house at number 6 on the south, a blank wall with a window on the north
// (C3D-2F5667D9, foto 7-16; the GPS of the photographs is more than 20 m off). Measures are read in proportion to the doors and stimate.

const culture: [P2, P2] = [[86.7, -32.9], [85.9, -24.2]]     // three arches, balcony
const house6: [P2, P2] = [[85.9, -24.2], [75.9, -26.3]]      // the portal of number 6 stands 5.55 m from the first corner
const north: [P2, P2] = [[77.7, -34.7], [86.7, -32.9]]       // blank wall, marble tablet, barred window
const mouth: [P2, P2] = [[77.7, -34.7], [75.9, -26.3]]       // towards the Corso: two bollards and a chain
const shopWall: [P2, P2] = [[77, -46.5], [78.6, -39]]        // on the Corso, just before the largo

function bollard(k: Kit, ground: (x: number, z: number) => number, p: P2, obstacles: Obstacle[]) {
  const y = ground(...p)
  k.add('ghisa', new THREE.CylinderGeometry(.11, .13, .35, 10), new THREE.Matrix4().setPosition(p[0], y + .175, p[1]))
  k.add('ghisa', new THREE.CylinderGeometry(.07, .09, .42, 10), new THREE.Matrix4().setPosition(p[0], y + .55, p[1]))
  k.add('ghisa', new THREE.TorusGeometry(.085, .02, 6, 12).rotateX(Math.PI / 2), new THREE.Matrix4().setPosition(p[0], y + .72, p[1]))
  k.add('ghisa', new THREE.SphereGeometry(.1, 10, 8), new THREE.Matrix4().setPosition(p[0], y + .86, p[1]))
  obstacles.push({ ring: [[p[0] - .12, p[1] - .12], [p[0] + .12, p[1] - .12], [p[0] + .12, p[1] + .12], [p[0] - .12, p[1] + .12]], top: y + .96 })
}

export default {
  name: 'largo-dionesalvi',
  replace: [],
  build: (ground, _, mobile) => {
    const k = new Kit(), signs = new THREE.Group(), obstacles: Obstacle[] = []

    // Casa delle Culture: two lamps on curved brackets on the piers between the arches, and on the balcony over each a candelabrum of three globes.
    {
      const [a, b] = culture, out = away(a, b, -1), az = azimuth(out), street = Math.min(ground(...a), ground(...b))
      for (const s of [2.91, 5.83]) {
        const p = along(a, b, s), f = frame(p[0], p[1], az), y = street + 4.05
        k.add('ferro', new THREE.BoxGeometry(.03, .5, .03), f.matrix(.02, y, 0))
        k.add('ferro', new THREE.BoxGeometry(.028, .028, .4), f.matrix(.2, y + .23, 0))
        k.add('ferro', new THREE.BoxGeometry(.02, .22, .02), f.matrix(.38, y + .13, 0))
        k.add('globo', new THREE.SphereGeometry(.15, 12, 9), f.matrix(.38, y - .06, 0))
        accendi('globe', f.p3(.38, y - .06, 0), { radius: 9, strength: .9 })
        // On the balcony rail, in the same axis, three globes on curved arms.
        const base = street + 5.1 + .14, c = frame(p[0] + out[0] * .86, p[1] + out[1] * .86, az)
        k.add('ferro', new THREE.CylinderGeometry(.025, .035, 1.5, 6), c.matrix(0, base + .75, 0))
        for (const [v, h] of [[0, 1.78], [-.34, 1.56], [.34, 1.56]] as [number, number][]) {
          k.add('ferro', new THREE.BoxGeometry(Math.abs(v) + .03, .02, .02), c.matrix(0, base + 1.5, v / 2))
          if (v) k.add('ferro', new THREE.BoxGeometry(.02, h - 1.5, .02), c.matrix(0, base + 1.5 + (h - 1.5) / 2, v))
          k.add('globo', new THREE.SphereGeometry(.13, 12, 9), c.matrix(0, base + h + .13, v))
          accendi('globe', c.p3(0, base + h + .13, v), { radius: 7, strength: .7 })
        }
      }
    }

    // House number 6: a plaque with the name of the largo to the right of the stone portal, and the sign of the electronic gate on a pole at
    // the corner that gives on the Corso.
    {
      const [a, b] = house6, out = away(a, b, -1), p = along(a, b, 7.35), y = ground(...p) + 2.45
      poster(signs, [p[0] + out[0] * .04, p[1] + out[1] * .04], out, y, .66, .4, 'targa-largo', '#cbc6b7', (g, w, h) => {
        g.strokeStyle = '#8c887c'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8)
        g.fillStyle = '#4a463e'; g.textAlign = 'center'; g.textBaseline = 'middle'
        g.font = `bold ${Math.round(h * .22)}px serif`; g.fillText('Largo', w / 2, h * .26)
        g.font = `bold ${Math.round(h * .2)}px serif`; g.fillText('Franco Dionesalvi', w / 2, h * .52, w * .9)
        g.font = `${Math.round(h * .12)}px serif`; g.fillText('già via Telesio', w / 2, h * .78, w * .8)
      }, 192)
      const pole: P2 = [76.5, -27.2], py = ground(...pole)
      k.add('ferro', new THREE.CylinderGeometry(.04, .04, 2.7, 6), new THREE.Matrix4().setPosition(pole[0], py + 1.35, pole[1]))
      obstacles.push({ ring: [[pole[0] - .06, pole[1] - .06], [pole[0] + .06, pole[1] - .06], [pole[0] + .06, pole[1] + .06], [pole[0] - .06, pole[1] + .06]], top: py + 2.7 })
      const face: P2 = [-.6, -.8]
      poster(signs, [pole[0] + face[0] * .06, pole[1] + face[1] * .06], face, py + 2.15, .62, .9, 'varco-elettronico', '#f4f4f0', (g, w, h) => {
        g.fillStyle = '#1f3f7a'; g.fillRect(0, 0, w, h * .16)
        g.fillStyle = '#f4f4f0'; g.font = `bold ${Math.round(h * .07)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
        g.fillText('POLIZIA MUNICIPALE', w / 2, h * .08, w * .92)
        g.fillStyle = '#c0282c'; g.font = `bold ${Math.round(h * .085)}px sans-serif`; g.fillText('ATTENZIONE', w / 2, h * .23, w * .9)
        g.fillStyle = '#222'; g.font = `${Math.round(h * .052)}px sans-serif`
        for (const [i, t] of ['ACCESSO REGOLATO', 'DA SISTEMA ELETTRONICO', 'VARCO ATTIVO H24'].entries()) g.fillText(t, w / 2, h * (.34 + i * .07), w * .92)
        g.strokeStyle = '#c0282c'; g.lineWidth = w * .05; g.beginPath(); g.arc(w / 2, h * .69, w * .2, 0, 7); g.stroke()
        g.beginPath(); g.moveTo(w * .36, h * .76); g.lineTo(w * .64, h * .62); g.stroke()
      }, 192)
    }

    // The blank north wall: a marble tablet on the left, and over the grated window on the right a lantern on a bracket.
    {
      const [a, b] = north, out = away(a, b, -1), p = along(a, b, 3.3), y = ground(...p) + 2.95
      poster(signs, [p[0] + out[0] * .04, p[1] + out[1] * .04], out, y, .8, 1.4, 'lapide-largo', '#d8d3c5', (g, w, h) => {
        g.strokeStyle = '#a9a496'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8)
        g.fillStyle = '#6a665c'
        for (let i = 0; i < 16; i++) g.fillRect(w * (.14 + (i % 3) * .03), h * (.1 + i * .05), w * (.72 - (i * 7 % 5) * .08), h * .014)
      }, 160)
      const lamp = along(a, b, 6.9)
      lanternaABraccio(k, lamp, out, ground(...lamp) + 3.3, { arm: .5, radius: 10 })
    }

    // The mouth of the largo: two cast-iron bollards with the ball on top, and a chain hung between them.
    {
      const [a, b] = mouth, p = along(a, b, 2.6), q = along(a, b, 5.6)
      bollard(k, ground, p, obstacles); bollard(k, ground, q, obstacles)
      const n = 14, link = (t: number): P3 => [p[0] + (q[0] - p[0]) * t, ground(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t) + .78 - .2 * 4 * t * (1 - t), p[1] + (q[1] - p[1]) * t]
      for (let i = 0; i < n; i++) {
        const u = link(i / n), v = link((i + 1) / n), len = Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]), dir = new THREE.Vector3(v[0] - u[0], v[1] - u[1], v[2] - u[2]).normalize()
        const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
        k.add('ghisa', new THREE.BoxGeometry(.03, len, .03), new THREE.Matrix4().makeRotationFromQuaternion(rot).setPosition((u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2))
      }
      obstacles.push({ ring: [[p[0] - .03, p[1] - .03], [q[0] - .03, q[1] - .03], [q[0] + .03, q[1] + .03], [p[0] + .03, p[1] + .03]], top: ground(...p) + .8 })
    }

    // The shop before the largo, on the east side of the Corso: a display of dark wood with a glazed front and a canopy of tiles.
    {
      const [a, b] = shopWall, out = away(a, b, -1), foot = Math.min(ground(...a), ground(...b)) - .1
      const wall = (m: string, s0: number, s1: number, y0: number, y1: number, lift: number) => k.panel(m, along(a, b, s0), along(a, b, s1), foot + y0, foot + y1, out, lift)
      wall('legno', 3.5, 7.3, .1, 3.2, .06)
      wall('vetro', 3.95, 6.85, .75, 2.85, .09)
      for (const s of [4.92, 5.9]) wall('legno', s - .04, s + .04, .75, 2.85, .11)
      wall('legno', 3.95, 6.85, 1.7, 1.78, .11)
      wall('legno', 3.3, 7.5, 3.2, 3.5, .1)
      const q = [along(a, b, 3.2), along(a, b, 7.6)], far = q.map(([x, z]): P2 => [x + out[0] * 1, z + out[1] * 1]), top = foot + 3.55
      k.face('coppi', [0, 1, .3], [q[0][0], top, q[0][1]], [q[1][0], top, q[1][1]], [far[1][0], top - .35, far[1][1]], [far[0][0], top - .35, far[0][1]])
      k.face('coppi', [0, -1, -.3], [q[0][0], top, q[0][1]], [q[1][0], top, q[1][1]], [far[1][0], top - .35, far[1][1]], [far[0][0], top - .35, far[0][1]])
    }

    const body = k.build({
      ferro: paint(0x2b2a28, 'smooth'), ghisa: paint(0x2a2826, 'smooth'), legno: paint(0x4a3324, 'smooth'), vetro: paint(0x3b4448, 'smooth'),
      coppi: paint(0x9a5d42, 'tiles'), globo: new THREE.MeshLambertMaterial({ color: 0xf2f0e6, emissive: 0x6a685e }),
    })
    nearby(body, mobile ? 150 : 400)
    body.add(signs)
    nearby(signs, mobile ? 120 : 260)
    return { object: body, obstacles }
  },
} satisfies Place
