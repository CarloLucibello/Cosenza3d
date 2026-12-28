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
