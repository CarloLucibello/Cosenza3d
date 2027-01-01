import * as THREE from 'three'
import { shapeOf, type BuildingPart } from '../../../buildings.ts'
import type { Ground } from '../../../geo.ts'
import { lift, planeHeight, roofBreaks } from '../../../roofs.ts'
import { weather } from '../../../materials.ts'
import { frame, paint, type Kit, type P2, type P3 } from '../../kit.ts'
import type { Face } from '../../profili.ts'

// Asse del fronte del castello, origine sotto la chiave del portale. La piazza è a destra, 11 m più in basso.
export const castello = frame(-6743.3, -4564.24, 58.62)
export const tufo = (color: number) => weather(new THREE.MeshLambertMaterial({ color }), 'conci')
export const ferro = (color: number) => paint(color, 'smooth')

export function materiali() {
  return {
    calce: paint(0xc0b7ad), pietra: tufo(0xc7b8a8), ombra: tufo(0x908579),
    coppi: paint(0xaa7153, 'tiles'), costa: paint(0x978779), vetro: ferro(0x41505b),
    fondo: ferro(0x261f20), legno: ferro(0x5c3726), ferro: ferro(0x3c3934), marmo: paint(0xe4daca),
  }
}

export function finestra(f: Face, x: number, y: number, w: number, h: number, mobile: boolean, tenda = false) {
  f.panel('ombra', x, y - .12, w + .37, h + .33, .035)
  f.panel('pietra', x, y - .06, w + .30, h + .24, .047)
  f.panel('fondo', x, y, w, h, .065)
  for (const s of [-1, 1]) {
    const u = x + s * (w * .22)
    f.panel(tenda ? 'marmo' : 'vetro', u, y + .14, w * .37, h - .26, .08)
    if (!mobile) {
      f.panel('legno', x + s * (w / 2 - .07), y, .06, h, .094)
      f.block('pietra', x + s * (w / 2 + .068), y, .135, h + .12, .155, .04)
    }
  }
  f.block('pietra', x, y - .09, w + .38, .11, .26)
  if (h > 2.45) {
    f.panel('ferro', x, y + .91, w, .055, .16)
    if (!mobile) for (let n = -4; n <= 4; n++) f.panel('ferro', x + n * w / 10, y, .027, .93, .155)
  }
}

export function battente(f: Face, x: number, y: number, w: number, h: number, d: number, mobile: boolean) {
  const contorno = (rientro: number): [number, number][] => {
    const a = w / 2 - rientro, b = h / 2 - rientro
    return [[x-a,y+.5*h-b+.19],[x-.58*a,y+.5*h-b+.15],[x,y+.5*h-b],
      [x+.58*a,y+.5*h-b+.15],[x+a,y+.5*h-b+.19],[x+a,y+.5*h+b-.19],
      [x+.58*a,y+.5*h+b-.15],[x,y+.5*h+b],[x-.58*a,y+.5*h+b-.15],[x-a,y+.5*h+b-.19]]
  }
  f.panel('fondo', x, y, w, h, d)
  f.panel('noce', x, y+.024, w-.05, h-.05, d+.009)
  const bordo = contorno(.081)
  f.relief('fondo', bordo, d+.016)
  f.relief('legno', contorno(.112), d+.034)
  if (mobile) return
  f.relief('fondo', contorno(.145), d+.046)
  f.relief('noce', contorno(.174), d+.061, d+.031)
  for (const t of [.165, h-.165]) f.oval('legno', x,t+y,.056,.046,d+.052,8)
}

// Le parti del Rosario e delle case seguono i piani inclinati del rilievo, anche ai cambi di falda.
export function corpoRilevato(k: Kit, b: BuildingPart, ground: Ground, parete: string) {
  const { bottom, eave, top, planes, faces } = shapeOf(b, ground)
  const quota = (x: number, z: number) => eave + lift(planes, [x,z])
  for (const { triangle, plane } of faces)
    k.face('coppi', [0,1,0], ...triangle.map(([x,z]): P3 => [x, eave + planeHeight(plane,[x,z]), z]))
  for (let i = 0; i < b.ring.length; i++) {
    const a = b.ring[i], d = b.ring[(i+1) % b.ring.length]
    const tagli = roofBreaks(a,d,planes).map((t): P2 => [a[0]+(d[0]-a[0])*t,a[1]+(d[1]-a[1])*t])
    for (let j = 1; j < tagli.length; j++) k.wall(parete, tagli[j-1], tagli[j], bottom, quota, -1)
  }
  return { quota, ostacolo: { ring: b.ring, top, edificio: b.edificio } }
}
