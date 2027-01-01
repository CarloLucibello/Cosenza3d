import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { Scene } from 'three'
import { classGrid, groundKinds, groundReader, isWoodland, wallDistance } from '../src/classi.ts'
import { coverReader, coveredGround, coverCourts, coverPolygons } from '../src/coperto.ts'
import { pack, unpack } from '../src/blocchi/formato.ts'
import { pavingReader } from '../src/piazzali.ts'
import { forest } from '../src/vegetation.ts'
import { roadReader } from '../src/erba.ts'
import { roadSurface } from '../src/roadSurface.ts'
import { lowGrowth } from '../src/verde-basso.ts'
import { readClasses } from '../scripts/suolo-leggi.mjs'

const json=name=>JSON.parse(readFileSync(new URL('../public/data/'+name,import.meta.url),'utf8'))
const classes=await readClasses()
const kindAt=groundReader(classes)

test('La fascia pedonale di viale Mancini esclude i ciuffi solo sul suo lato della ciclabile', () => {
  const {tables}=roadSurface([[[[0,-20],[0,20]],3]],{styles:['mancini'],crossings:[]})
  const blocked=roadReader(tables)
  assert.ok(blocked(-2.8,0,.9))
  assert.ok(!blocked(-3.1,0,.9))
  assert.ok(!blocked(2.8,0,.9))
})

test('I piazzali in masselli escludono gli alberi, l’aiuola a lato del Valentini-Majorana resta libera', () => {
  const mask=coveredGround(new Scene(),()=>0)
  coverCourts(mask)
  const paved=coverReader(mask)
  assert.ok(paved(-2195,-2202))
  assert.ok(paved(-2442,-2665))
  assert.ok(!paved(-2429.7,-2670.8))
})

test('Un piazzale attraversa i settori, lascia libera l’aiuola e condivide le tabelle con la strada', () => {
  const pieces=[{id:'p',kind:'masselli',axis:[1,0],ring:[[4,-8],[22,-8],[22,42],[4,42]],
    holes:[[[9,8],[14,8],[14,15],[9,15]]]}]
  const paving=pavingReader(pieces)
  const mask=coveredGround(new Scene(),()=>0)
  coverPolygons(mask,pieces,(x,z)=>paving(x,z)!==undefined)
  const covered=coverReader(mask)
  for (const [x,z,on] of [[5.5,-7.5,true],[15.5,35.5,true],[10.5,10.5,false],[3.5,19.5,false]]) {
    assert.equal(paving(x,z),on?'lastre':undefined)
    assert.equal(covered(x,z),on)
  }
  const street=[[[0,-10],[0,44]],6]
  const roads=roadSurface([street],{styles:['street'],crossings:[]},{sidewalk:()=>-Infinity,surface:paving},pieces)
  assert.ok(roads.clear(undefined,[10,20],.4,true))
  const {offsets,segments}=roads.tables
  const packed=pack({},new Map([['long:4',{numbers:Int32Array.from(offsets)}],['float:32',{numbers:segments}]]))
  const {streams}=unpack(packed)
  assert.deepEqual(streams['long:4'],Int32Array.from(offsets))
  assert.ok(offsets.some(address=>address<0))
  const onRoad=roadReader({offsets:streams['long:4'],segments:streams['float:32']})
  assert.ok(onRoad(1,16,.4))
  assert.ok(!onRoad(10,20,.4))
})

test('Un nuovo piazzale lascia immutati gli alberi fuori dal suo perimetro anche sul telefono',()=>{
  const trees=Array.from({length:40},(_,i)=>[i*5,10,112,30])
  const paved=x=>x<32
  for (const mobile of [false,true]) {
    const build=mask=>forest(trees,()=>0,mobile,()=>-Infinity,mask)
    const before=build()
    assert.ok(before.some(([x])=>paved(x)) && before.some(([x])=>!paved(x)))
    assert.deepEqual(build(paved),before.filter(([x])=>!paved(x)))
  }
})

test('Il verde basso segue il pendio, lascia aperti i vuoti e colloca la collisione sulla stessa siepe',()=>{
  const scene=new Scene(), ground=x=>x*.5+200
  const hedge={kind:'siepe',height:1.2,measured:true,ring:[[0,0],[12,0],[12,6],[0,6]],
    holes:[[[4,2],[8,2],[8,4],[4,4]]]}
  const overRoad={...hedge,ring:[[14,0],[18,0],[18,6],[14,6]],holes:[]}
  const plants=lowGrowth(scene,[hedge,overRoad],ground,x=>x<14,false)
  assert.deepEqual(plants.patches,[hedge])
  assert.ok(plants.contains(1,1) && !plants.contains(6,3) && !plants.contains(15,1))
  assert.equal(plants.hedges.length,1)
  assert.deepEqual(plants.hedges[0].ring,hedge.ring)
  assert.deepEqual(plants.hedges[0].holes,hedge.holes)
  const geom=scene.children[0].geometry
  assert.ok(Math.abs(geom.boundingBox.max.y-plants.hedges[0].top)<.001)
  assert.ok(geom.boundingBox.min.y<ground(0))
  const pos=geom.getAttribute('position'), index=geom.index
  for (let i=0;i<index.count;i+=3) {
    const [a,b,c]=[0,1,2].map(j=>index.getX(i+j))
    const x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3, z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3
    assert.ok(x<=4 || x>=8 || z<=2 || z>=4,'triangolo nel vuoto')
  }
  const verge=new Scene(), bed={...overRoad,kind:'bordura',measured:false,height:.6}
  const flowers=lowGrowth(verge,[bed],ground,()=>true,true)
  assert.deepEqual(flowers.patches,[bed])
  assert.equal(flowers.hedges.length,0)
  const foliage=verge.children[0].geometry
  assert.ok(foliage.attributes.uv.count>0)
  assert.ok(foliage.boundingBox.min.x>=14 && foliage.boundingBox.max.x<=18)
})

test('La distanza dal muro si legge dai bit 3-6 senza toccare la classe', () => {
  assert.equal(wallDistance(4<<3),-.2)
  assert.equal(wallDistance(0),-1.8)
  assert.equal(wallDistance(5<<3|6),0)
  assert.equal(wallDistance(8<<3),.75)
  assert.equal(groundKinds[(8<<3|6|128)&7],'erba')
  assert.equal(wallDistance(9<<3|6),0)
  assert.equal(wallDistance(12<<3|7),.75)
})

test('Le classi coprono la città con le quote attese e ogni byte è valido', () => {
  const share=Object.fromEntries(groundKinds.map(k=>[k,0]))
  let woodland=0, invalid=0
  for (const byte of classes) {
    const kind=byte&7
    share[groundKinds[kind]]++
    if (isWoodland(byte)) {
      woodland++
      if (kind<5 || (byte&128) || ((byte>>3)&15)>12) invalid++
    }
  }
  for (const k of groundKinds) share[k]/=classes.length
  assert.ok(share.ignoto>.05 && share.ignoto<.15,'case '+share.ignoto)
  assert.ok(share.erba>.2 && share.incolto>.1 && share.asfalto>.1,JSON.stringify(share))
  assert.ok(share.lastre<.05 && share.ghiaia<.05)
  assert.ok(woodland>0)
  assert.equal(invalid,0,'sottobosco fuori dal suolo naturale')
})

test('Al centro delle case grandi il quadrato è fuori vista, sulle strade larghe è pavimentato', () => {
  const area=ring=>Math.abs(ring.reduce((sum,[x,z],i)=>sum+x*ring[(i+1)%ring.length][1]-ring[(i+1)%ring.length][0]*z,0))/2
  const centre=ring=>[ring.reduce((s,p)=>s+p[0],0)/ring.length,ring.reduce((s,p)=>s+p[1],0)/ring.length]
  const big=json('collegamento.json').buildings.filter(b=>!b.holes?.length && area(b.ring)>400)
  const hits=big.filter(b=>kindAt(...centre(b.ring))==='ignoto').length
  assert.ok(big.length>50 && hits/big.length>.85,`${hits}/${big.length}`)
  const wide=json('collegamento.json').network.roads.filter(([,w])=>w>=8)
  let paved=0, total=0
  for (const [path] of wide) for (let i=1;i<path.length;i++) {
    total++
    if (['asfalto','lastre','cemento'].includes(kindAt((path[i][0]+path[i-1][0])/2,(path[i][1]+path[i-1][1])/2))) paved++
  }
  assert.ok(total>100 && paved/total>.85,`${paved}/${total}`)
})

test('Il raster ha le dimensioni di classGrid e lascia "ignoto" fuori', () => {
  assert.equal(classes.length,classGrid.columns*classGrid.rows)
  assert.equal(kindAt(classGrid.west-10,classGrid.north-10),'ignoto')
})

test('Sui pendii oltre 25° non ci sono asfalto, lastre o cemento se non sotto strade e muri di sostegno', t => {
  // The ground of the game over `city`, every metre, as scripts/suolo.mjs writes it.
  const folder=mkdtempSync(tmpdir()+'/suolo-'), file=folder+'/quote.f32'
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const {left,north,cols,rows}=JSON.parse(execFileSync('node',['--experimental-strip-types',new URL('../scripts/suolo.mjs',import.meta.url).pathname,file]).toString().trim().split('\n').at(-1))
  const bytes=readFileSync(file), heights=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
  let steep=0, paved=0
  for (let z=north+30;z<north+rows-30;z+=6) for (let x=left+30;x<left+cols-30;x+=6) {
    const at=(dx,dz)=>heights[(z+dz-north)*cols+(x+dx-left)]
    const slope=Math.atan(Math.hypot(at(3,0)-at(-3,0),at(0,3)-at(0,-3))/6)*180/Math.PI
    if (slope<25) continue
    steep++
    if (['asfalto','lastre','cemento'].includes(kindAt(x,z))) paved++
  }
  assert.ok(steep>10000 && paved/steep<.05,`${paved}/${steep}`)
})
