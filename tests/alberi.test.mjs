import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DirectionalLight, PerspectiveCamera, Scene, Texture } from 'three'
import { city, contains } from '../src/areas.ts'
import { crown, reference } from '../src/chioma.ts'
import { mipmaps, tileRect } from '../src/foglie.ts'
import { forest, gridOf, kinds, trunks, vegetation } from '../src/vegetation.ts'

test('le chiome vicine restano nei limiti di triangoli, computer e telefono', () => {
  for (const kind of Object.values(kinds)) {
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

test('la conifera dei filari si assottiglia fino alla punta e ferma chi cammina', () => {
  const [H,W]=reference[kinds.conifer]
  for (const detail of [1,.55]) {
    const {position,part}=crown(kinds.conifer,detail)
    const widest=(from,to)=>Math.max(...part.map((p,i)=>p && position[i*3+1]>=from*H && position[i*3+1]<to*H ? Math.hypot(position[i*3],position[i*3+2]) : 0))
    assert.ok(widest(.2,.45)>.85*W && widest(.6,.75)<.75*W && widest(.85,1.1)<.4*W, `dettaglio ${detail}`)
  }
  assert.equal(trunks([[0,0,0,kinds.conifer]]).length,1)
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

function forestView(mobile,distances) {
  const scene=new Scene(), camera=new PerspectiveCamera(60,1,.4,4000)
  const trees=distances.flatMap(d=>[0,0,-d,0,10,4,.5,.3,.4,.2])
  vegetation(scene,Float32Array.from(trees),mobile,new Texture())
  const {near,lobe,mid,far}=scene.getObjectByName('Alberi').userData.sets
  const draw=(z,shadows=false)=>{
    camera.position.z=z
    camera.updateMatrixWorld()
    scene.onBeforeRender({shadowMap:{needsUpdate:shadows}},scene,camera)
  }
  return {scene,draw,close:near.get(0),lobe,mid,far}
}

test('i due livelli si dividono la stessa fascia anche fra due aggiornamenti delle piante',()=>{
  for (const mobile of [false,true]) {
    const step=mobile?9:4
    const bands=mobile?[[34,'close','mid'],[168,'mid','far']]:[[60,'close','lobe'],[200,'lobe','mid'],[480,'mid','far']]
    for (const [distance,a,b] of bands) {
      const view=forestView(mobile,[distance])
      const high=view[a],low=view[b]
      const band=s=>[s.geometry.attributes.transition.getX(0),s.geometry.attributes.transition.getY(0)]
      view.draw(0)
      const [start,end]=band(high)
      assert.ok(start<distance && distance<end)
      for (const z of [end-distance+step-.1,start-distance-step+.1]) {
        view.draw(z)
        assert.deepEqual([high.count,low.count],[1,1])
        assert.deepEqual(band(high),[start,end])
        assert.deepEqual(band(low),[end,start])
        const version=high.buffer.version
        view.draw(z-Math.sign(z)*(step-.01))
        assert.equal(high.buffer.version,version)
      }
      view.draw(-distance+5)
      assert.deepEqual([view.close.count,view.lobe.count,view.mid.count,view.far.count],[1,0,0,0])
    }
  }
})

test('le ombre usano una sola copia e il fotogramma ripristina le due chiome in transizione',()=>{
  const {scene,draw,close,mid,far}=forestView(true,[34,168,1250])
  const counts=()=>[close.count,mid.count,far.count]
  draw(0)
  assert.deepEqual(counts(),[1,2,2])
  const view=far.mesh.geometry, {transition,offset}=view.attributes
  const i=offset.getZ(0)===-1250?0:1
  assert.ok(transition.getX(i)<1250 && transition.getY(i)>1250)
  draw(0,true)
  // The wide map fades out within 600 m: the farthest plant is left out.
  assert.deepEqual(counts(),[0,0,2])
  assert.notEqual(far.mesh.geometry,view)
  assert.equal(far.mesh.geometry.attributes.offset.data,offset.data)
  assert.equal(far.mesh.geometry.instanceCount,2)
  const light=new DirectionalLight(0)
  light.castShadow=light.shadow.needsUpdate=true
  light.shadow.camera.far=400
  light.shadow.camera.updateProjectionMatrix()
  scene.add(light)
  draw(0,true)
  assert.deepEqual(counts(),[0,1,1])
  assert.notEqual(mid.mesh.geometry,mid.geometry)
  draw(0)
  assert.deepEqual(counts(),[1,2,2])
  assert.equal(far.mesh.geometry,view)
  assert.equal(mid.mesh.geometry,mid.geometry)
  assert.equal(view.instanceCount,2)
  draw(1300)
  assert.deepEqual(counts(),[0,0,0])
})

test('nel bosco la sfumatura finisce al primo albero escluso dal livello vicino',()=>{
  const distances=Array.from({length:30},(_,i)=>30-i/2)
  const {draw,close,mid}=forestView(true,distances)
  draw(0)
  assert.equal(close.count,25)
  assert.equal(mid.count,distances.length)
  const {transition,offset}=close.geometry.attributes
  assert.equal(transition.getY(24),28)
  assert.equal(offset.getZ(24),-27.5)
  assert.equal(offset.getZ(0),-15.5)
  draw(1)
  assert.equal(transition.getY(24),29)
})

test('alberi.bin: gli alberi del 2024 stanno nell’area, fuori dalle carreggiate, con altezze e raggi plausibili', async () => {
  const { readFileSync } = await import('node:fs')
  const { readTrees } = await import('../scripts/alberi-dati.mjs')
  const trees = readTrees(readFileSync(new URL('../public/data/alberi.bin', import.meta.url)))
  assert.ok(trees.length > 45000 && trees.length < 120000, 'alberi: ' + trees.length)
  const kinds = new Set(trees.map(t => Math.floor(t[2] / 1000)))
  assert.ok([...kinds].every(k => k >= 0 && k <= 8 && k !== 7) && kinds.has(0) && kinds.has(3))
  assert.ok(trees.every(t => t[2] % 1000 >= 25 && t[2] % 1000 <= 255 && (t[3] === 0 || t[3] >= 5) && t[3] <= 128))
  const inside = ([x, z]) => contains(city, x, z, 10)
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

test('alberi.bin: dentro i contorni di alberi-rilievi.json ci sono la specie e le piante rilevate', async () => {
  const { readFileSync } = await import('node:fs')
  const { readTrees } = await import('../scripts/alberi-dati.mjs')
  const trees = readTrees(readFileSync(new URL('../public/data/alberi.bin', import.meta.url)))
  const within = (ring, x, z) => ring.reduce((odd, [ax, az], i) => {
    const [bx, bz] = ring.at(i - 1)
    return odd !== (az > z !== bz > z && x < ax + (z - az) * (bx - ax) / (bz - az))
  }, false)
  for (const { id, kind, ring, tratti, passo, altezza, raggio } of JSON.parse(readFileSync(new URL('../scripts/alberi-rilievi.json', import.meta.url)))) {
    const found = trees.filter(([x, z, , r]) => r && within(ring, x, z))
    assert.ok(found.length && found.every(([,, v]) => Math.floor(v / 1000) === kinds[kind]), id)
    if (!tratti) continue
    assert.equal(found.length, tratti.reduce((n, [a, b]) => n + Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / passo) + 1, 0), id)
    assert.ok(found.every(([,, v, r]) => altezza.includes(v % 1000 / 10) && r === Math.round(raggio * 10)), id)
    for (const end of tratti.flat()) assert.ok(found.some(([x, z]) => Math.hypot(x - end[0], z - end[1]) < .2), `${id}: manca ${end}`)
  }
  // A tree with no crown is one that a row replaced, and the game does not plant it.
  const rows = JSON.parse(readFileSync(new URL('../scripts/alberi-rilievi.json', import.meta.url))).filter(r => r.tratti)
  assert.ok(trees.filter(t => !t[3]).every(([x, z]) => rows.some(r => within(r.ring, x, z))))
  assert.equal(forest([[0, 0, 100, 0]], () => 0, false, () => -Infinity).length, 0)
})
