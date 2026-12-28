import { Color } from 'three'
import { box, tri, type Vec } from '../../buildings.ts'
import type { Front, Mason } from '../../corso/palazzo.ts'
import { random } from '../../geo.ts'

type Along = number | { right: number } | { ratio: number } | { bay: number, offset?: number }
type Height = [ref: 'street' | 'foot' | 'roof' | 'storey' | number, offset: number]
type Span = [Along, Along] | { centers: Along[], half: number }
type Strip = { kind: 'panel' | 'slab' | 'pipe', span: Span, low: Height, high: Height, out: number, color: string, computer?: boolean }
type Planter = { kind: 'planter', s: Along, floor: number, offset: number, inset: number, width: number, leaves: number }
type Cooler = { kind: 'cooler', s: Along, y: Height }
type Posts = { kind: 'posts', centers: Along[], low: Height, high: Height, out: number }
type Valance = { kind: 'valance', from: Along, step: number, count: number, low: Height, high: Height, out: number, colors: [string, string] }
type Dish = { kind: 'dish', s: Along, y: Height, bracket: string }
type Display = { kind: 'display', from: Along, y: Height, panels: [backing: string, objects: string][], sill: string }

type Detail = Strip | Planter | Cooler | Posts | Valance | Dish | Display
export type DetailList = (Detail | { kind: 'eachStorey', from?: number, details: Detail[] })[]
export type Levels = { street: number, foot: number, roof: number, first: number, floor: number, floors: number }

function along(f: Front, s: Along): number {
  if (typeof s === 'number') return s
  if ('right' in s) return f.length - s.right
  if ('ratio' in s) return f.length * s.ratio
  const widths = f.side.bayWidths
  if (!widths || widths[s.bay] === undefined) throw new RangeError(`Campata ${s.bay} senza misura`)
  const total = widths.reduce((sum, width) => sum + width, 0)
  if (!(total > 0)) throw new RangeError('Larghezza delle campate non valida')
  // Keep centimetre measurements when the only difference is rounding the surveyed length.
  const scale = Math.abs(f.length - total) <= .005 ? 1 : f.length / total
  const center = widths.slice(0, s.bay).reduce((sum, width) => sum + width, 0) + widths[s.bay] / 2
  return center * scale + (s.offset ?? 0)
}

function planter(m: Mason, f: Front, s: number, y: number, out: number, width: number, leaves: number) {
  const [nx, nz] = f.normals[0], angle = Math.atan2(-nx, nz), rand = random(Math.round(100 * s))
  const { details } = m.skin
  box(details, m.point(f, s, y, out), [width, .23, .32], angle, new Color('#845640'))
  const n = Math.ceil(width / (m.detail ? .17 : .44)), step = width / n
  for (let i = 0; i < n; i++) {
    const x = s - width / 2 + (i + .5) * step, h = leaves * (.56 + .51 * rand()), d = out + .13 * (rand() - .5)
    const tint = new Color(rand() < .4 ? '#405337' : rand() < .5 ? '#5c6936' : '#33462b')
    const base = m.point(f, x, y + .13, d), tip = m.point(f, x + step * (rand() - .5), y + .23 + h, d + .04)
    const ring = Array.from({ length: 5 }, (_, k) => {
      const a = k * Math.PI * .4
      return m.point(f, x + step * .91 * Math.cos(a), y + .24 + h * (.12 + rand() * .45), d + .27 * Math.sin(a))
    })
    ring.forEach((v, k) => {
      const w = ring[(k + 1) % ring.length], normal: Vec = [v[0] + w[0] - 2 * base[0], 0, v[2] + w[2] - 2 * base[2]]
      tri(details, [v, w, tip], tint, normal)
      tri(details, [v, w, base], tint, normal)
    })
  }
}

function cooler(m: Mason, f: Front, s: number, y: number) {
  m.slab(f, s - .37, s + .37, y, y + .49, .36, new Color('#d6d3c7'))
  if (!m.detail) return
  const grille = new Color('#706e69')
  for (let i = 1; i < 8; i++) m.panel(m.skin.details, f, s - .29, s + .12, y + .055 * i, y + .055 * i + .025, .37, grille)
}

function dish(m: Mason, f: Front, s: number, y: number, bracket: string) {
  const [nx, nz] = f.normals[0], rim = (i: number) => m.point(f, s + Math.cos(i * Math.PI / 6) * .31, y + Math.sin(i * Math.PI / 6) * .34, .44)
  m.slab(f, s - .05, s + .03, y - .38, y - .07, .42, new Color(bracket))
  const tint = new Color('#ebe6d6'), center = m.point(f, s, y, .31)
  for (let i = 0; i < 12; i++) tri(m.skin.details, [center, rim(i), rim(i + 1)], tint, [nx, 0, nz])
}

function display(m: Mason, f: Front, from: number, y: number, data: Display) {
  const sill = new Color(data.sill)
  for (const [i, [backing, objects]] of data.panels.entries()) {
    const x = from + i * 1.04
    m.panel(m.skin.glass, f, x, x + .91, y, y + 1.77, -.32, new Color(backing))
    m.panel(m.skin.details, f, x, x + .91, y, y + .11, -.27, sill)
    const tint = new Color(objects)
    for (let j = 0; j < 4; j++) {
      const s = x + .04 + .22 * j
      m.panel(m.skin.details, f, s, s + .17, y + .12, y + .32 + .09 * ((i + j) % 3), -.25, tint)
    }
  }
}

export function drawDetails(m: Mason, f: Front, levels: Levels, details: DetailList) {
  const { first, floor, floors } = levels
  const height = ([ref, offset]: Height, storey: number) =>
    (typeof ref === 'number' ? first + ref * floor : ref === 'storey' ? first + storey * floor : levels[ref]) + offset

  function draw(d: Detail, storey: number) {
    switch (d.kind) {
      case 'panel':
      case 'slab':
      case 'pipe': {
        if (d.computer && !m.detail) return
        const { span, out } = d, low = height(d.low, storey), high = height(d.high, storey), tint = new Color(d.color)
        const shape = (a: number, b: number) => {
          if (d.kind === 'panel') m.panel(m.skin.details, f, a, b, low, high, out, tint)
          else m.slab(f, a, b, low, high, out, tint)
        }
        if (Array.isArray(span)) shape(along(f, span[0]), along(f, span[1]))
        else for (const s of span.centers) {
          const center = along(f, s)
          shape(center - span.half, center + span.half)
        }
        break
      }
      case 'planter': {
        const { width, leaves, inset } = d
        const style = { ...f.look, ...f.side.storeys?.[d.floor] }
        const out = style.balconyOut !== undefined && Number.isFinite(style.balconyOut) && style.balconyOut >= 0
          ? style.balconyOut : style.rail === 'stone' ? .95 : 1.05
        planter(m, f, along(f, d.s), height([d.floor, d.offset], storey), out - inset, width, leaves)
        break
      }
      case 'cooler':
        cooler(m, f, along(f, d.s), height(d.y, storey))
        break
      case 'posts': {
        const low = height(d.low, storey), high = height(d.high, storey)
        for (const s of d.centers) {
          const [x, , z] = m.point(f, along(f, s), 0, d.out)
          m.post(x, z, low, high, f.normals[0])
        }
        break
      }
      case 'valance': {
        const start = along(f, d.from), low = height(d.low, storey), high = height(d.high, storey), tint = d.colors.map(value => new Color(value))
        for (let i = 0; i < d.count; i++) m.panel(m.skin.details, f, start + i * d.step, start + (i + 1) * d.step, low, high, d.out, tint[i % 2])
        break
      }
      case 'dish':
        if (m.detail) dish(m, f, along(f, d.s), height(d.y, storey), d.bracket)
        break
      case 'display':
        if (m.detail) display(m, f, along(f, d.from), height(d.y, storey), d)
        break
    }
  }

  for (const detail of details) {
    if (detail.kind === 'eachStorey') {
      for (let i = detail.from ?? 0; i < floors; i++) for (const item of detail.details) draw(item, i)
    } else draw(detail, 0)
  }
}
