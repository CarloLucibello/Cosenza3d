import * as THREE from 'three'
import { localPhoto } from './foto.ts'
import type { P2 } from './kit.ts'
import type { Face } from './profili.ts'

const LATO = 1024
/** Pieces of scripts/materiali/portali.mjs, in pixels of the board: x, y, width, height. */
export const riquadri = {
  'paola-porta': [4, 4, 248, 504],
  'paola-lunetta': [4, 516, 248, 120],
  'duomo-capitelli': [260, 516, 448, 364],
  'duomo-acanto': [716, 516, 96, 152],
} as const
export type Riquadro = keyof typeof riquadri

/** A point of a piece, from its top left corner (0, 0) to the bottom right one (1, 1), on the board. */
export const sulla = (nome: Riquadro, u: number, v: number): [number, number] => { const [x, y, w, h] = riquadri[nome]; return [(x + u * w) / LATO, 1 - (y + v * h) / LATO] }

/** Straightened photographs laid on a wall, for computers only. Every place has one mesh, whatever the number of pieces. */
export class Foto {
  private pos: number[] = []
  private nor: number[] = []
  private uv: number[] = []

  /** The piece fills the rectangle from x0 to x1 and from y0 to y1, `d` metres out of the wall. `profilo` cuts it to a shape. */
  stendi(nome: Riquadro, f: Face, x0: number, x1: number, y0: number, y1: number, d: number, profilo: P2[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
    const [px, py, w, h] = riquadri[nome], v = profilo.map(p => new THREE.Vector2(...p)), n = [f.out[0], 0, f.out[1]]
    for (const t of THREE.ShapeUtils.triangulateShape(v, [])) {
      const [a, b, c] = t.map(i => profilo[i]), giro = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? [a, b, c] : [a, c, b]
      for (const [x, y] of giro) {
        const [X, Z] = f.at(x, d)
        this.pos.push(X, y, Z); this.nor.push(...n)
        this.uv.push((px + (x - x0) / (x1 - x0) * w) / LATO, 1 - (py + (1 - (y - y0) / (y1 - y0)) * h) / LATO)
      }
    }
  }
  mesh() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: localPhoto('portali') }))
    mesh.receiveShadow = true
    return mesh
  }
}
