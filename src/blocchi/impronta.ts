/** A cache key that changes with the bytes of a file. */
export function digest(bytes:Uint8Array) {
  let a=0x811c9dc5, b=0x1000193
  for (const v of bytes) {
    a=Math.imul(a^v,0x01000193)
    b=Math.imul(b^v,0x5bd1e995)^(b>>>15)
  }
  return (a>>>0).toString(36).padStart(7,'0')+(b>>>0).toString(36).padStart(7,'0')
}
