// Reads public/data/alberi.bin, written by scripts/alberi.py: the trees of 2024 as [x, z, height_dm + 1000 * kind, crown radius_dm].
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'

export function readTrees(file) {
  const bytes=gunzipSync(file)
  if (bytes.toString('latin1',0,4)!=='ALB1') throw new Error('alberi.bin non valido')
  const n=bytes.readUInt32LE(4), dz=8+2*n, height=8+4*n, radius=height+n, kind=radius+n
  const trees=[]
  let x=0, z=0
  for (let i=0;i<n;i++) {
    x+=bytes.readInt16LE(8+2*i)
    z+=bytes.readInt16LE(dz+2*i)
    // Bit 3 of the kind byte marks a measured height, bit 4 carries the kinds from 8 on. A radius of 0: replaced by a row.
    const flags=bytes[kind+i]
    trees.push([x*.25,z*.25,bytes[height+i]+1000*((flags&7)+(flags&16?8:0)),Math.round(bytes[radius+i]*.5)])
  }
  return trees
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(readTrees(readFileSync(new URL('../public/data/alberi.bin',import.meta.url)))))
}
