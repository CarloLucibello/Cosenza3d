import * as THREE from 'three'
import { weather } from '../../../materials.ts'
import type { Obstacle } from '../../../geo.ts'
import type { Place } from '../../../places.ts'
import { facciata } from '../../facciata.ts'
import { frame, Kit, paint, type P2 } from '../../kit.ts'
import { arco, ionico, modanatura, type Face } from '../../profili.ts'
import { battente, castello, corpoRilevato, finestra, materiali } from './borgo.ts'

const navata = frame(...castello.p2(30.44, -.28), 48.14)

function foglie(f: Face, x: number, y: number, w: number, d: number, mobile: boolean) {
  f.oval('ombra', x, y, .21 * w, .19 * w, d, 8)
  for (const s of [-1, 1]) {
    const p = (a: number, b: number): P2 => [x + a * w * s, y + b * w]
    f.relief('pietra', [p(.04,-.06),p(.14,.07),p(.39,.01),p(.49,-.13),p(.32,-.06)], d + .025)
    if (!mobile) {
      f.oval('ombra', x + s * w * .32, y - .09 * w, w * .073, w * .065, d + .036, 8)
      f.oval('marmo', x + s * w * .32, y - .09 * w, w * .038, w * .034, d + .049, 8)
    }
  }
  f.oval('pietra', x, y + .05 * w, .12 * w, .14 * w, d + .04, 8)
  if (!mobile) {
    for (const s of [-1, 1]) {
      const u = x + s * .158 * w
      f.oval('ombra', u, y + .06 * w, .044 * w, .053 * w, d + .06, 8)
      f.oval('marmo', u, y + .06 * w, .022 * w, .031 * w, d + .08, 8)
    }
  }
  f.oval('marmo', x, y + .135 * w, .064 * w, .095 * w, d + .052, 8)
}

function nicchia(f: Face, x: number, y: number, h: number, mobile: boolean) {
  const r = .535, centro = y + h - r
  f.panel('ombra', x, y, 2 * r, h, .065, r)
  f.panel('calce', x, y + .08, .95, h - .64, .087)
  f.arch('pietra', x, centro, r, .094, .192, .037, 12)
  for (const s of [-1, 1]) f.block('pietra', x + s * .59, y, .116, h - r, .192)
  if (!mobile) {
    // Conchiglia della calotta con costole a ventaglio.
    const costa = (raggio: number, i: number): P2 => [x + raggio * Math.cos(i * Math.PI / 10), centro + raggio * Math.sin(i * Math.PI / 10)]
    for (let i = 0; i < 10; i++)
      f.relief('pietra', [costa(.11,i),costa(.48,i + .08),costa(.51,i + .48),costa(.44,i + .92)], .102)
    f.oval('marmo', x, centro, .16, .08, .15)
  }
  f.block('ombra', x, y - .15, 1.21, .16, .36)
  f.block('pietra', x, y - .083, 1.31, .092, .4)
  foglie(f, x, centro + r + .34, 1.4, .195, mobile)
  foglie(f, x, y - .29, .78, .23, mobile)
}

function portale(f: Face, mobile: boolean) {
  f.panel('ombra', 0, .39, 2.85, 5.26, .07, .85)
  f.panel('fondo', 0, .39, 2.22, 4.93, .12, .68)
  f.panel('legno', 0, .4, 2.06, 4.8, .14, .61)
  for (const s of [-1, 1]) {
    f.block('pietra', 1.24 * s, .42, .26, 4.21, .245)
    f.block('marmo', 1.34 * s, .42, .09, 4.19, .29)
    f.block('pietra', 1.24 * s, 4.54, .4, .11, .33)
    for (const y of [.57, 2.66]) battente(f, .51 * s, y, .84, 1.91, .158, mobile)
  }
  const bordo = arco(0, 4.61, 1.1, 14, 180, 0, .7), esterno = arco(0, 4.61, 1.4, 14, 180, 0, .94)
  for (let i = 1; i < bordo.length; i++) f.relief('pietra', [bordo[i-1],bordo[i],esterno[i],esterno[i-1]], .265, .08)
  foglie(f, 0, 5.78, 2.06, .3, mobile)
  f.panel('vetro', 0, 9.56, 1.84, 2.98, .075, .5)
  f.panel('blu', 0, 9.65, 1.63, 2.77, .098, .48)
  f.block('pietra', 0, 9.39, 2.04, .16, .31)
  for (const s of [-1, 1]) {
    f.block('pietra', s * .976, 9.5, .15, 2.53, .21)
    f.panel('bronzo', s * .38, 9.65, .035, 2.57, .128)
    for (const y of [9.97, 10.83, 12.02]) {
      const x = 1.31 * s
      f.oval('ombra', x, y, .137, .28, .158, 10)
      f.oval('pietra', x, y, .105, .225, .18, 10)
      foglie(f, x, y, .63, .215, mobile)
    }
  }
  const curva = arco(0, 12.03, .95, 10, 180, 0, .49)
  for (let i = 1; i < curva.length; i++) {
    const [a, u] = curva[i - 1], [b, v] = curva[i]
    f.relief('pietra', [[a,u],[b,v],[b,v+.19],[a,u+.19]], .22, .04)
  }
  for (const y of [10.47, 11.31]) f.panel('bronzo', 0, y, 1.7, .049, .13)
  if (!mobile) {
    // Bordo a rombi e tralci della vetrata, semplificati a piombo e vetro opaco.
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
      const x = s * .647, y = 9.91 + i*.35
      f.relief('vetro', [[x,y-.16],[x-.13,y],[x,y+.16],[x+.13,y]], .109)
    }
    for (const [x, y, rx, ry] of [[0,11.76,.26,.35],[0,11.1,.42,.55],[-.44,10.96,.21,.31],[.44,10.96,.21,.31],[0,10.18,.5,.21]]) {
      f.oval('bronzo', x, y, rx, ry, .115, 10)
      f.oval('vetro', x, y, rx-.018, ry-.024, .119, 10)
    }
  }
  foglie(f, 0, 12.75, 1.85, .26, mobile)
  foglie(f, 0, 9.28, 1.18, .35, mobile)
}

function facciataBarocca(k: Kit, mobile: boolean) {
  const f = facciata(k, navata.p2(-5.9, 0), navata.p2(5.9, 0), 486)
  for (const [y, h] of [[0, 7.92], [7.92, 6.66]]) {
    const p: P2[] = [[0,0],[1.69,0],[2.07,.05],[2.52,.23],[2.63,.4],[3.29,.4],[3.29,.13],[3.5,0],[4.96,0],[5.05,.17],[5.76,.17],[5.9,0]]
    const via = [...p.slice(1).reverse().map(([x,d]) => f.at(-x, d)), ...p.map(([x,d]) => f.at(x,d))]
    const a = 486 + y + h
    modanatura(k, 'pietra', via, [[0,a-1.09],[.19,a-1.06],[.14,a-.94],[.08,a-.91],[.08,a-.51],
      [.17,a-.47],[.16,a-.37],[.35,a-.27],[.43,a-.17],[.43,a-.06],[0,a-.06]])
    modanatura(k, y ? 'coppi' : 'costa', via, [[0,a-.08],[.48,a-.08],[.48,a],[0,a+.07]])
    const zoccolo = y ? [via] : [[...via.slice(0,p.length-1), f.at(-1.42)], [f.at(1.42), ...via.slice(p.length)]]
    for (const lato of zoccolo)
      modanatura(k, 'ombra', lato, [[0,y+486.05],[.16,y+486.05],[.16,y+486.79],[.2,y+486.82],[.19,y+486.9],[0,y+486.93]])
    for (const s of [-1, 1]) {
      for (const [x, d] of [[2.93, .43], [5.4, .21]]) {
        f.block('pietra', s * x, y + .18, .74, h - 1.26, d)
        f.block('pietra', s * x, y + .75, .79, .13, d + .09)
        f.block('pietra', s * x, y + h - 1.96, .8, .1, d + .076)
        ionico(k, f, 'pietra', s * x, y + h - 1.78, .61, .68, d + .146, !mobile)
        foglie(f, s * x, y + h - 1.74, .82, d + .177, mobile)
      }
      nicchia(f, 4.12 * s, y ? 9.75 : 2.51, y ? 2.41 : 2.78, mobile)
    }
  }
  portale(f, mobile)
}

function tiburio(k: Kit, obstacles: Obstacle[]) {
  const vertici = Array.from({ length: 8 }, (_, i) => {
    const w = Math.PI * (i + .5) / 4
    return navata.p2(.14 + 4.08 * Math.cos(w), -16.88 + 4.08 * Math.sin(w))
  })
  k.walls('calce', vertici, 498.05, 502.67)
  k.band('costa', vertici, 502.57, 502.69, .19)
  k.band('pietra', vertici, 500.43, 500.53, .068)
  for (let i = 0; i < 8; i++) {
    const a = vertici[i], b = vertici[(i + 1) % 8]
    k.face('coppi', [0,1,0], [a[0],502.66,a[1]], [b[0],502.66,b[1]], navata.p3(.14,505.07,-16.88))
    if (i % 2) {
      const f = facciata(k, b, a, 0)
      f.block('pietra', 0, 500.61, .8, 1.44, .093)
      f.panel('legno', 0, 500.75, .67, 1.24, .12)
    }
  }
  obstacles.push({ ring: vertici, top: 505.07 })
}

export default {
  name: 'Chiesa di Santa Maria del Rosario a Rende',
  replace: ['0854daf85efa4fe7-1'],
  build(ground, buildings, mobile) {
    const k = new Kit(), obstacles: Obstacle[] = []
    for (const b of buildings) if (b.id.startsWith('0854daf85efa4fe7-1:')) {
      const { ostacolo } = corpoRilevato(k, b, ground, 'calce')
      obstacles.push(ostacolo)
      if (!b.id.endsWith(':3')) continue
      for (const i of [1,3,5]) {
        const lato = facciata(k, b.ring[i], b.ring[i+1], 0)
        for (const x of i === 5 ? [0] : [-2.4,2.4]) finestra(lato,x,493.95,1.12,2.4,mobile)
      }
    }
    const parete = navata.rect(-5.9, 5.9, -.79, .043)
    k.prism('pietra', parete, 482, 500.54, 'coppi')
    obstacles.push({ ring: parete, top: 500.58 })
    facciataBarocca(k, mobile)
    tiburio(k, obstacles)
    for (let i = 0; i < 4; i++) {
      const ring = navata.rect(-1.78, 1.78, 0, 1.81 - i * .32), top = 485.91 + .18 * i
      k.prism('pietra', ring, i ? top - .18 : 484.96, top, 'marmo')
      obstacles.push({ ring, top, tread: true })
    }
    return { object:k.build({ ...materiali(), pietra: weather(new THREE.MeshLambertMaterial({color:0xcfb6a2}),'travertino'), calce: paint(0xc3b5ad), noce: paint(0x733e29,'smooth'),
      bronzo: paint(0xb29b77,'smooth'), blu: paint(0x25394b,'smooth') }), obstacles }
  },
} satisfies Place
