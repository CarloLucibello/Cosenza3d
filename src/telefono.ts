import type * as THREE from 'three'

let phone=false

/** Set once, before anything is painted: phones get smaller textures. */
export function setPhone(value:boolean) { phone=value }
export const onPhone=()=>phone

/** Side in pixels of a painted texture: `full` on desktop, `small` (half by default) on a phone. */
export const side=(full:number,small=full/2)=>phone?small:full

/** The canvas is only needed until the texture reaches the GPU: free its pixels then (iOS caps canvas memory). */
export function freeAfterUpload<T extends THREE.Texture>(texture:T,canvas:HTMLCanvasElement) {
  texture.onUpdate=()=>{ canvas.width=canvas.height=0 }
  return texture
}
