import * as THREE from 'three'

export type Spot={ matrix:THREE.Matrix4, paint?:number, model?:number }

// Instances are split in squares of this side, so that the frustum and the levels of detail can drop them.
export const sector=250

export function sectors(spots:Spot[],side=sector) {
  const groups=new Map<string,Spot[]>()
  for (const spot of spots) {
    const m=spot.matrix.elements, key=Math.floor(m[12]/side)+' '+Math.floor(m[14]/side)
    let group=groups.get(key)
    if (!group) groups.set(key,group=[])
    group.push(spot)
  }
  return [...groups.values()]
}

export function instances(scene:THREE.Object3D,name:string,geometry:THREE.BufferGeometry,material:THREE.Material,spots:Spot[]) {
  const mesh=new THREE.InstancedMesh(geometry,material,spots.length)
  mesh.name=name
  const color=new THREE.Color()
  spots.forEach(({matrix,paint:hex},i)=>{
    mesh.setMatrixAt(i,matrix)
    if (hex) mesh.setColorAt(i,color.setHex(hex))
  })
  mesh.computeBoundingSphere()
  mesh.computeBoundingBox()
  mesh.receiveShadow=true
  scene.add(mesh)
  return mesh
}
