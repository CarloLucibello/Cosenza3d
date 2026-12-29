import assert from 'node:assert/strict'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { Mesh, MeshBasicMaterial, Raycaster, Scene, Vector3 } from 'three'
import { addBuildings, makeBatch, tri } from '../src/buildings.ts'
import { Blocks } from '../src/blocchi/flusso.ts'
import { beginnings, unpack } from '../src/blocchi/formato.ts'
import { trim, writeBlocks } from '../src/blocchi/scrivi.ts'
import { compact } from '../src/compact.ts'
import { pack } from '../src/prospetto.ts'
import { rilievi } from '../src/rilievi.ts'

test('Il portone ad arco e la loggia arretrano rispetto al muro in entrambi i versi del contorno',()=>{
  const width=3, split=123.625, low=-4.5, high=6.6
  for (const flip of [false,true]) {
    const code=pack({width,storey:3.3,floors:2,groundHeight:3.625,ground:'Q',column:'W',top:'L',seed:25,sign:0,
      plinthHeight:.6,material:0,shutter:0,shutterColor:0,frame:1,balcony:0,size:0,sill:1,hood:0,plinth:0,cornice:0,
      exceptions:[],pilasters:false,family:0,dirt:0,flip,first:true,last:true,bands:false})
    const batch={...makeBatch(),bay:[]}, uv=[[0,low],[width,low],[width,high],[0,high]]
    const points=uv.map(([x,y])=>[x,split+y,0]), facing=flip?-1:1
    for (const ids of [[0,1,2],[0,2,3]])
      tri(batch,ids.map(i=>points[i]),{r:.5,g:.5,b:.5},[0,0,facing],ids.map(i=>uv[i]),code)
    const detail=rilievi(batch)
    const [walls,reveals]=detail.map(g=>new Mesh(g,new MeshBasicMaterial()))
    const ray=(x,y)=>new Raycaster(new Vector3(x,split+y,3*facing),new Vector3(0,0,-facing))
      .intersectObjects([walls,reveals])[0]?.point.z*facing
    // At the same height, the arch lets the ray reach the door only near its centre.
    assert.ok(Math.abs(ray(1.5,-1.23)+.2)<.00001)
    assert.ok(Math.abs(ray(.8,-1.23))<.00001)
    assert.ok(Math.abs(ray(1.5,4.2)+1.372)<.00001)
    assert.ok(Math.abs(ray(.2,4.2))<.00001)
    // The sill breaks the wall plane on the outside, above the ground floor.
    assert.ok(Math.abs(ray(1.5,.95)-.06)<.00001)
  }
})

test('Il prospetto piatto rimane visibile durante entrambi i passaggi ai blocchi vicini',async()=>{
  const scene=new Scene()
  addBuildings(scene,[{id:'fronte',ring:[[0,0],[18,0],[18,12],[0,12]],h:15,source:'LiDAR',roof:[[0,0,135]],
    profile:{era:11,use:'residential',floors:4,wall:'#ddd3bc'}}],()=>120,true)
  trim(scene)
  await compact(scene)
  const {index,files}=await writeBlocks(scene,()=>({bytes:new Uint8Array(),extension:'png'}))
  const staged=new Map()
  const {promise:sector,resolve:showSector}=Promise.withResolvers()
  const {promise:opening,resolve:showOpening}=Promise.withResolvers()
  const get=file=>unpack(files.get(file),beginnings)
  for (const {file} of index.blocks) {
    const names=get(file).header.meshes.map(m=>m.name)
    if (names.includes('Prospetti di settore')) staged.set(file,sector)
    if (names.includes('Prospetti forati')) staged.set(file,opening)
  }
  assert.equal(staged.size,2)
  const requested=new Set(), game=new Scene(), blocks=new Blocks(game,index,index.materials.map(()=>new MeshBasicMaterial()),async file=>{
    requested.add(file)
    await staged.get(file)
    return get(file)
  },{ask:150,drop:350})
  const eye=new Vector3(9,123,-190), names=now=>{
    blocks.seen(eye,now)
    return game.children.filter(m=>m.visible && /^(Prospetti|Rilievi delle aperture)/.test(m.name)).map(m=>m.name).sort()
  }
  await blocks.open(Promise.resolve(get(index.blocks[0].file)))
  blocks.update(eye)
  await setImmediate()
  assert.ok([...staged.keys()].every(file=>!requested.has(file)))
  eye.z=-3
  blocks.update(eye)
  await setImmediate()
  assert.deepEqual(names(0),['Prospetti'])
  showSector()
  await setImmediate()
  assert.deepEqual(names(20),['Prospetti'])
  assert.deepEqual(names(180),['Prospetti','Prospetti di settore'])
  assert.deepEqual(names(341),['Prospetti di settore'])
  showOpening()
  await setImmediate()
  assert.deepEqual(names(360),['Prospetti di settore'])
  assert.deepEqual(names(520),['Prospetti di settore','Prospetti forati','Rilievi delle aperture'])
  assert.deepEqual(names(681),['Prospetti forati','Rilievi delle aperture'])
  eye.z=-210
  blocks.update(eye)
  assert.deepEqual(names(700),['Prospetti'])
  assert.ok(game.children.every(m=>!['Rilievi delle aperture','Prospetti forati','Prospetti di settore'].includes(m.name)))
})
