import * as THREE from 'three'
import type { Place } from '../places.ts'
import { Parts } from '../corso/sculture-forme.ts'

// On the street-level apron, between the café umbrellas and the west kerb.
const X = -604, Z = -1366.5, HEADING = 96

function bifrontale(p: Parts) {
  const marble = '#c49c90', ledge = .48
  p.box(2.4, .18, 1.1, '#88817a', [0, .09, 0]).box(2.22, .3, .85, '#ad8d83', [0, .33, 0])

  // The cut-out profile and successive planes of the relief are visible on both sides.
  const body = new THREE.Shape()
  body.moveTo(-.91, 0).lineTo(.65, 0)
  body.bezierCurveTo(.48, .8, .57, 1.21, .94, 1.66).lineTo(.57, 1.53)
  body.bezierCurveTo(.95, 2.06, .71, 2.86, 1.05, 3.71)
  body.bezierCurveTo(.38, 3.71, .12, 3.51, -.18, 3.17)
  body.quadraticCurveTo(-.6, 3.05, -.68, 2.71)
  body.bezierCurveTo(-1.23, 2.62, -1.06, 1.98, -.78, 1.73)
  body.bezierCurveTo(-.62, 1.23, -1.09, 1.04, -.91, 0)
  p.slab(body, .34, '#956e67', [0, ledge, 0])

  const crest = new THREE.Shape()
  crest.moveTo(-.12, 0).bezierCurveTo(.72, 1.85, -.44, 2.18, 1.05, 3.71)
  crest.bezierCurveTo(.58, 3.65, .12, 3.57, -.17, 3.16)
  crest.bezierCurveTo(.73, 3.01, -.2, 1.73, -.31, .02)
  const flank = new THREE.Shape()
  flank.moveTo(.49, .08).bezierCurveTo(.47, .8, .39, 1.83, .77, 2.21)
  flank.quadraticCurveTo(.3, 2.41, .47, 2.95)
  flank.bezierCurveTo(.05, 2.75, .51, 1.35, .02, .11)
  const curl = new THREE.Shape()
  curl.moveTo(-.82, .15).bezierCurveTo(-.97, 1.15, -.5, 1.3, -.65, 1.87)
  curl.bezierCurveTo(-1.03, 2.33, -.79, 2.83, -.28, 2.52)
  curl.bezierCurveTo(-.07, 2.9, .02, 2.5, .15, 2.64)
  curl.bezierCurveTo(-.08, 2.15, -.51, 2.67, -.49, 1.89)
  curl.bezierCurveTo(-.55, 1.47, -.35, .58, -.52, .12)
  p.slab(crest, .62, marble, [0, ledge, 0]).slab(flank, .48, '#b48c7e', [0, ledge, 0]).slab(curl, .55, marble, [0, ledge, 0])
}

export default {
  name: 'mab-bifrontale',
  replace: [],
  build: ground => {
    const y = ground(X, Z) + .06
    const pose = new THREE.Matrix4().makeRotationY(Math.PI - HEADING * Math.PI / 180).setPosition(X, y, Z)
    const p = new Parts(pose)
    bifrontale(p)
    const object = new THREE.Group()
    object.add(p.mesh('Bifrontale'))
    const ring = [[-1.2, -.55], [1.2, -.55], [1.2, .55], [-1.2, .55]].map(([u, v]): [number, number] => {
      const {x, z} = new THREE.Vector3(u, 0, v).applyMatrix4(pose)
      return [x, z]
    })
    return { object, obstacles: [{ ring, top: y + 4.19 }] }
  }
} satisfies Place
