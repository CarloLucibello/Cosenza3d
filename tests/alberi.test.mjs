import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crown, reference } from '../src/chioma.ts'
import { mipmaps, tileRect } from '../src/foglie.ts'
import { gridOf } from '../src/vegetation.ts'

test('le chiome vicine restano nei limiti di triangoli, computer e telefono', () => {
  for (let kind=0;kind<7;kind++) {
    for (const [detail,limit] of [[1,3000],[.55,700]]) {
      const c=crown(kind,detail), tris=c.index.length/3, vertices=c.position.length/3
      assert.ok(tris<=limit,`tipo ${kind} dettaglio ${detail}: ${tris} triangoli`)
      assert.ok(c.index.every(i=>i>=0 && i<vertices))
      assert.ok(c.part.every(p=>p===0 || p===1 || p===2))
      assert.ok(c.position.every(Number.isFinite) && c.anchor.every(Number.isFinite))
      // The crown stays within a small multiple of the reference size, or the instance scaling would not hold.
      const [H,W]=reference[kind]
      let top=0, wide=0
      for (let i=0;i<vertices;i++) { top=Math.max(top,c.position[i*3+1]); wide=Math.max(wide,Math.hypot(c.position[i*3],c.position[i*3+2])) }
      assert.ok(top<H*1.25 && wide<W*2.2,`tipo ${kind}: ${top.toFixed(1)} m alto, ${wide.toFixed(1)} m largo`)
    }
  }
})

test('le chiome sono le stesse a ogni chiamata e coprono la chioma di carte', () => {
  const a=crown(0,1), b=crown(0,1)
  assert.deepEqual(a.position,b.position)
  assert.ok(a.part.filter(p=>p===2).length/4>100,'servono almeno 100 carte')
})

test('i mipmap mantengono la copertura dell’alfa', () => {
  // 4 x 4 tiles of 16 px, each a few scattered 2 x 2 leaves of alpha 255.
  const side=64, data=new Uint8ClampedArray(side*side*4)
  let seed=7
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for (let k=0;k<260;k++) {
    const x=Math.floor(random()*(side-2)), y=Math.floor(random()*(side-2))
    for (let dy=0;dy<2;dy++) for (let dx=0;dx<2;dx++) { const i=((y+dy)*side+x+dx)*4; data[i]=40; data[i+1]=120; data[i+2]=30; data[i+3]=255 }
  }
  const share=level=>{ let n=0; for (let i=3;i<level.data.length;i+=4) if (level.data[i]>=128) n++; return n/(level.width*level.height) }
  const levels=mipmaps(data,side,side)
  assert.equal(levels.length,7)
  const base=share(levels[0])
  // Texels are 2 x 2 blocks of alpha 255, so the share can only jump in steps: it must not shrink, nor grow much.
  for (const l of [1,2]) assert.ok(share(levels[l])>base-.05 && share(levels[l])<base+.1,`livello ${l}: ${share(levels[l]).toFixed(2)} contro ${base.toFixed(2)}`)
  // Colours are not darkened by the transparent texels.
  const top=levels[2].data
  for (let i=0;i<top.length;i+=4) if (top[i+3]>200) assert.ok(top[i+1]>100,'verde diluito')
})

test('i riquadri dell’atlante stanno nelle loro caselle', () => {
  for (let tile=0;tile<16;tile++) {
    const [u0,v0,u1,v1]=tileRect(tile), col=tile%4, row=Math.floor(tile/4)
    assert.ok(u0>col/4 && u1<(col+1)/4 && v0>1-(row+1)/4 && v1<1-row/4 && u0<u1 && v0<v1)
  }
})

test('la griglia contiene ogni pianta una sola volta, dentro la sua scatola', () => {
  const stride=10, n=3000, data=new Float32Array(n*stride)
  let seed=3
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for (let i=0;i<n;i++) data.set([random()*2000-1000,200+random()*30,random()*3000-2000,Math.floor(random()*7),3+random()*20,1+random()*6,random(),.3,.4,.2],i*stride)
  const {data:sorted,cells,boxes}=gridOf(data)
  assert.equal(sorted.length,data.length)
  const seen=new Set()
  for (let c=0;c<cells.length;c+=2) {
    const b=c*3.5
    for (let i=cells[c];i<cells[c+1];i++) {
      const o=i*stride
      assert.ok(sorted[o]>=boxes[b] && sorted[o]<=boxes[b+3] && sorted[o+2]>=boxes[b+2] && sorted[o+2]<=boxes[b+5])
      seen.add(sorted[o+6])
    }
  }
  assert.equal(seen.size,new Set(Array.from({length:n},(_,i)=>data[i*stride+6])).size)
  const total=[...Array(cells.length/2).keys()].reduce((s,c)=>s+cells[2*c+1]-cells[2*c],0)
  assert.equal(total,n)
})

test('alberi.bin: gli alberi del 2024 stanno nell’area, fuori dalle carreggiate, con altezze e raggi plausibili', async () => {
  const { readFileSync } = await import('node:fs')
  const { readTrees } = await import('../scripts/alberi-dati.mjs')
  const trees = readTrees(readFileSync(new URL('../public/data/alberi.bin', import.meta.url)))
  assert.ok(trees.length > 45000 && trees.length < 120000, 'alberi: ' + trees.length)
  const kinds = new Set(trees.map(t => Math.floor(t[2] / 1000)))
  assert.ok([...kinds].every(k => k >= 0 && k <= 6) && kinds.has(0) && kinds.has(3))
  assert.ok(trees.every(t => t[2] % 1000 >= 25 && t[2] % 1000 <= 255 && t[3] >= 5 && t[3] <= 128))
  const inside = ([x, z]) => x > -3130 && x < 1410 && z > -4310 && z < 510
  assert.ok(trees.every(inside))
  // No trunk stands on the asphalt of a road: the placement of scripts/alberi.py moved or dropped those.
  const network = JSON.parse(readFileSync(new URL('../public/data/network.json', import.meta.url)))
  const cell = 40, index = new Map()
  for (const [path, width] of network.roads) {
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]]
      for (let u = Math.floor((Math.min(a[0], b[0]) - 20) / cell); u <= Math.floor((Math.max(a[0], b[0]) + 20) / cell); u++)
        for (let v = Math.floor((Math.min(a[1], b[1]) - 20) / cell); v <= Math.floor((Math.max(a[1], b[1]) + 20) / cell); v++) {
          const key = u + ',' + v
          if (!index.has(key)) index.set(key, [])
          index.get(key).push([a, b, width])
        }
    }
  }
  let onRoad = 0, sampled = 0
  for (const [x, z] of trees.filter((_, i) => i % 7 === 0)) {
    if (x < -1100 || x > 800 || z < -1800 || z > 800) continue
    sampled++
    for (const [a, b, width] of index.get(Math.floor(x / cell) + ',' + Math.floor(z / cell)) ?? []) {
      const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)))
      if (Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < width / 2 - .1) { onRoad++; break }
    }
  }
  assert.ok(sampled > 1000 && onRoad / sampled < .005, `${onRoad} su ${sampled} alberi sulla strada`)
})
