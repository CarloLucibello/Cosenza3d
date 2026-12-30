import * as THREE from 'three'
import type { Ground, Obstacle } from '../geo.ts'
import type { Place } from '../places.ts'
import { Kit } from './kit.ts'
import { materials, plane, square, stoneUV } from '../corso/bilotti.ts'
import { arredo } from '../corso/bilotti-arredo.ts'

function build(ground: Ground, _: unknown, mobile = false) {
  const k = new Kit(), obstacles: Obstacle[] = [], h = plane(ground)
  square(k, ground, h, obstacles, mobile)
  arredo(k, ground, h, obstacles, mobile)
  const object = k.build(materials(mobile))
  if (!mobile) {
    stoneUV(object.getObjectByName('apron') as THREE.Mesh)
    const cobbles = object.getObjectByName('cobbles') as THREE.Mesh
    const { position, uv } = cobbles.geometry.attributes
    for (let i = 0; i < position.count; i++) uv.setXY(i, (position.getX(i) + 568) / 2.4, (position.getZ(i) + 1380) / 2.4)
  }
  object.traverse(o => { if (o instanceof THREE.Mesh && (o.material as THREE.Material).transparent) o.castShadow = false })
  const joints = object.getObjectByName('seat-joint')!
  joints.userData.range = mobile ? 65 : 120
  joints.castShadow = false
  return { object, obstacles }
}

export default { name: 'piazza-bilotti', replace: ['e17a4fef65ea4463-0', '0e360134fbfd4a14-0'], build } satisfies Place
