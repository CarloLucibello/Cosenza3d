import * as THREE from 'three'

type Zone=THREE.Sphere|THREE.Box3
type Level={mesh:THREE.Object3D, zone:Zone, from:number, to:number}
export type Levels={all:()=>void, seen:(eye:THREE.Vector3)=>void}

/**
 * Meshes, or groups with a `zone`, shown only at some distances: closer than `userData.range` and from `userData.beyond` on. The distance is
 * measured from the bounding sphere of the mesh or from `userData.zone`, in world coordinates, which the versions of
 * one object share so that exactly one of them is visible.
 * The static shadow map is drawn with every level present: `castShadow` picks the version that casts.
 */
export function detailLevels(scene:THREE.Scene):Levels {
  const levels:Level[]=[]
  scene.updateMatrixWorld()
  scene.traverse(o=>{
    const {range:to=Infinity,beyond:from=-Infinity,zone}=o.userData as {range?:number,beyond?:number,zone?:Zone}
    if (to===Infinity && from===-Infinity) return
    if (zone) levels.push({mesh:o,from,to,zone})
    else if (o instanceof THREE.Mesh) {
      o.geometry.computeBoundingSphere()
      levels.push({mesh:o,from,to,zone:o.geometry.boundingSphere!.clone().applyMatrix4(o.matrixWorld)})
    }
  })
  return {
    // Only casters need to be present for the shadow map; the others would be drawn by the camera that sees nothing, if it is inside them.
    all() { for (const {mesh} of levels) mesh.visible=!(mesh instanceof THREE.Mesh) || mesh.castShadow },
    seen(eye) {
      for (const {mesh,zone,from,to} of levels) {
        const d=zone.distanceToPoint(eye)
        mesh.visible=d>=from && d<to
      }
    }
  }
}
