import * as THREE from 'three'

/** Texture locale su computer. La build ne ricava anteprima e pagina KTX2. */
export function localPhoto(name: string) {
  const map = new THREE.Texture()
  map.name = name
  map.userData.local = true
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}
