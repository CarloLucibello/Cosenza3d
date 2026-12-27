import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Model=THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial|THREE.MeshPhongMaterial>

const standard=new THREE.Material(), identity=new THREE.Matrix4()
// Models whose centres fall in the same square of this side share their calls and leave the view together.
const squares=1000

function joinable(o:THREE.Object3D): o is Model {
  if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || !o.frustumCulled) return false
  const {material,userData:{range,beyond}}=o
  return range===undefined && beyond===undefined &&
    (material instanceof THREE.MeshLambertMaterial || material instanceof THREE.MeshPhongMaterial) && !material.transparent &&
    // A shader changed in any other way may read uniforms of its own.
    (material.onBeforeCompile===standard.onBeforeCompile || material.customProgramCacheKey().startsWith('weather-'))
}

// What two meshes must have in common to be drawn by one call. Colours may differ: they move to the vertices.
function look({geometry,material,castShadow,receiveShadow,renderOrder}:Model) {
  const {uuid,name,color,vertexColors,version,...rest}=material
  const settings=Object.entries(rest).map(([key,v])=>[key,v instanceof THREE.Texture?v.uuid:v])
  return material.customProgramCacheKey()+JSON.stringify([castShadow,receiveShadow,renderOrder,!!geometry.index,settings])
}

function join(meshes:Model[]) {
  const [{material:first,castShadow,receiveShadow,renderOrder}]=meshes
  const textured=Object.values(first).some(v=>v instanceof THREE.Texture)
  const painted=meshes.some(({material:m})=>m.vertexColors || !m.color.equals(first.color))
  const parts=meshes.map(({geometry,material,matrixWorld})=>{
    const part=new THREE.BufferGeometry().setIndex(geometry.index)
    for (const name of textured?['position','normal','uv']:['position','normal']) part.setAttribute(name,geometry.getAttribute(name).clone())
    if (!matrixWorld.equals(identity)) part.applyMatrix4(matrixWorld)
    if (painted) {
      const own=material.vertexColors?geometry.getAttribute('color'):undefined, color=new THREE.Color()
      const colors=new Float32Array(3*part.getAttribute('position').count)
      for (let i=0;i<colors.length;i+=3) {
        color.copy(material.color)
        if (own) color.setRGB(color.r*own.getX(i/3),color.g*own.getY(i/3),color.b*own.getZ(i/3))
        color.toArray(colors,i)
      }
      part.setAttribute('color',new THREE.BufferAttribute(colors,3))
    }
    return part
  })
  const {onBeforeCompile,customProgramCacheKey}=first
  const material=Object.assign(first.clone(),{onBeforeCompile,customProgramCacheKey,vertexColors:painted})
  if (painted) material.color.setRGB(1,1,1)
  return Object.assign(new THREE.Mesh(mergeGeometries(parts),material),{name:'Luoghi',castShadow,receiveShadow,renderOrder})
}

/** Replaces the meshes of nearby models that look alike with one mesh each: same triangles, far fewer draw calls. */
export function joinModels(scene:THREE.Object3D,side=squares) {
  const groups=new Map<string,Model[]>(), centre=new THREE.Vector3()
  scene.updateMatrixWorld()
  // A district with a range of its own has already joined its models.
  for (const model of scene.children.filter(o=>o instanceof THREE.Group && o.userData.range===undefined)) {
    new THREE.Box3().setFromObject(model).getCenter(centre)
    model.traverse(o=>{
      if (!joinable(o)) return
      const key=[Math.floor(centre.x/side),Math.floor(centre.z/side),look(o)].join()
      const group=groups.get(key)
      if (group) group.push(o)
      else groups.set(key,[o])
    })
  }
  for (const meshes of groups.values()) {
    if (meshes.length<2) continue
    scene.add(join(meshes))
    for (const mesh of meshes) mesh.removeFromParent()
  }
}
