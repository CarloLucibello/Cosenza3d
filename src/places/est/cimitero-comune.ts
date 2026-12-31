import * as THREE from 'three'
import type { Obstacle } from '../../geo.ts'
import { random } from '../../geo.ts'
import { weather } from '../../materials.ts'
import { paint, type Kit, type P2, type P3 } from '../kit.ts'

export type Draw = { kit: Kit, obstacles: Obstacle[], ground: (x: number, z: number) => number, mobile: boolean }

/**
 * Materials by name, created when first used: `finish:rrggbb`. The finishes are those of `paint`, plus `loculi`, plaster
 * with a grid of niches. After the join of the district they cost one call per finish, whatever the colours.
 */
export function materials() {
  const made: Record<string, THREE.Material> = {}
  return new Proxy(made, {
    get(target, key) {
      if (typeof key !== 'string') return undefined
      if (!target[key]) {
        const [finish, hex] = key.split(':'), color = parseInt(hex, 16)
        target[key] = finish === 'loculi' ? loculi(color) : finish === 'gate' ? gate(color)
          : paint(color, (finish === 'hedge' ? 'smooth' : finish) as 'plaster' | 'stone' | 'roof' | 'smooth')
      }
      return target[key]
    }
  })
}

let niches: THREE.Texture | null | undefined
/** Marble slabs of a wall of niches, 6 by 8 in a square of 4.8 m, which is the repeat that `Kit` gives to textures. */
function nicheTexture() {
  if (niches !== undefined) return niches
  if (typeof document === 'undefined') return niches = null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d')!, rand = random(5821)
  g.fillStyle = '#aaa59c'
  g.fillRect(0, 0, 256, 256)
  const w = 256 / 6, h = 256 / 8
  for (let row = 0; row < 8; row++) for (let col = 0; col < 6; col++) {
    const l = 214 + Math.floor(rand() * 30)
    g.fillStyle = `rgb(${l},${l - 2},${l - 6})`
    g.fillRect(col * w + 1.5, row * h + 1.5, w - 3, h - 3)
    // A vase and a lamp at the foot of some slabs: dots of colour, never an inscription.
    if (rand() < .4) {
      g.fillStyle = ['#b6464c', '#d9a441', '#d8d4cc', '#5d7f5c', '#7d6aa0'][Math.floor(rand() * 5)]
      g.fillRect(col * w + w * (.3 + rand() * .4), row * h + h * .14, 3.5, 5)
    }
  }
  niches = new THREE.CanvasTexture(canvas)
  niches.wrapS = niches.wrapT = THREE.RepeatWrapping
  niches.colorSpace = THREE.SRGBColorSpace
  niches.anisotropy = 4
  return niches
}

function loculi(color: number) {
  const material = new THREE.MeshLambertMaterial({ color, map: nicheTexture() })
  return weather(material, 'plaster')
}

let lattice: THREE.Texture | null | undefined
/** Diamonds of wrought iron, 16 cm wide: ten by ten to a texture that repeats three times in the 4.8 m of `Kit`. A gate is a panel cut by the alpha test. */
function latticeTexture() {
  if (lattice !== undefined) return lattice
  if (typeof document === 'undefined') return lattice = null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d')!, step = 25.6
  g.strokeStyle = '#fff'
  g.lineWidth = 5
  for (let k = -10; k <= 20; k++) {
    g.beginPath(); g.moveTo(k * step, 0); g.lineTo(k * step + 256, 256); g.stroke()
    g.beginPath(); g.moveTo(k * step, 256); g.lineTo(k * step + 256, 0); g.stroke()
  }
  lattice = new THREE.CanvasTexture(canvas)
  lattice.wrapS = lattice.wrapT = THREE.RepeatWrapping
  lattice.repeat.set(3, 3)
  lattice.colorSpace = THREE.SRGBColorSpace
  lattice.anisotropy = 4
  return lattice
}

/** Gates cut out of a lattice. Without a canvas (in Node) they are solid. */
function gate(color: number) {
  const map = latticeTexture()
  return map ? new THREE.MeshLambertMaterial({ color, map, alphaTest: .34, side: THREE.DoubleSide }) : paint(color, 'smooth')
}

/** Deterministic numbers in [0, 1) from a name. */
export function rng(name: string) {
  let state = 2166136261
  for (let i = 0; i < name.length; i++) state = Math.imul(state ^ name.charCodeAt(i), 16777619)
  return random(state >>> 0)
}

export const base = (id: string) => id.split(':')[0]

export const signed = (ring: P2[]) => ring.reduce((s, a, i) => { const b = ring[(i + 1) % ring.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2

/** Outward direction of the side a-b of a ring, unit length on the ground. */
export function outward(ring: P2[], i: number): P2 {
  const a = ring[i], b = ring[(i + 1) % ring.length], s = signed(ring) > 0 ? 1 : -1, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(b[1] - a[1]) / l * s, (a[0] - b[0]) / l * s]
}

export function inside([x, z]: P2, ring: P2[]) {
  let c = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j]
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c
  }
  return c
}

export const mix = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** Pick from weighted choices. */
export function choose<T>(rand: () => number, list: [T, number][]) {
  const total = list.reduce((s, [, w]) => s + w, 0)
  let r = rand() * total
  for (const [v, w] of list) { r -= w; if (r < 0) return v }
  return list[list.length - 1][0]
}

export const hex = (c: number) => c.toString(16).padStart(6, '0')

/** Shade of a hex colour by a factor, to vary a palette. */
export function shade(color: number, k: number) {
  const c = new THREE.Color(color).multiplyScalar(k)
  return c.getHex()
}
