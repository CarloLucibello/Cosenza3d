import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Scene } from 'three'
import { sampleGrid } from '../src/geo.ts'
import { roadSurface } from '../src/roadSurface.ts'
import { banksAlongRoads, verges } from '../src/scarpate.ts'
import { gradeRoads } from '../src/sedeStradale.ts'

const road=[[[-1020,-500],[-980,-500]],7]
const streets=roadSurface([road],{styles:['street'],crossings:[]})
const free=()=>true
function lattice(tilt) {
  const heights=Float32Array.from({length:77},(_,i)=>200+.5*(i%11-5)+tilt*5*(Math.floor(i/11)-3))
  return {x:-1025,z:-515,cols:11,rows:7,step:5,heights,owner:new Uint8Array(heights.length)}
}

test('la sede stradale segue la salita ma riduce la pendenza trasversale',()=>{
  const grid=lattice(.4), ground=sampleGrid(grid.heights,grid)
  const before=grid.heights.slice()
  gradeRoads(grid,[road],['street'])
  const opposite=lattice(.4)
  gradeRoads(opposite,[[[...road[0]].reverse(),road[1]]],['street'])
  assert.deepEqual(grid.heights,opposite.heights)
  assert.ok(ground(-1000,-496.5)-ground(-1000,-503.5)<1.4)
  assert.equal(ground(-990,-500)-ground(-1010,-500),2)
  assert.equal(ground(-1000,-490),204)
  assert.ok(grid.heights.every((v,i)=>Math.abs(v-before[i])<=1.601))
})

test('la correzione risparmia il piano regolare, le vie pedonali e gli argini',()=>{
  for (const [kind,tilt] of [['avenue',.02],['base',.6],['steps',.6],['paving',.6],['aisle',.6],['bus',.6]]) {
    const grid=lattice(tilt), before=grid.heights.slice()
    gradeRoads(grid,[road],[kind])
    assert.deepEqual(grid.heights,before)
  }
  const grid=lattice(.4)
  grid.owner[27]=1
  gradeRoads(grid,[road],['street'])
  assert.equal(grid.heights[27],198)
  assert.ok(grid.heights[28]>198)
})

test('una rampa anomala fra due tratti in salita viene raccordata',()=>{
  const grid=lattice(0),ground=sampleGrid(grid.heights,grid)
  for (let k=0;k<grid.heights.length;k++) if (k%11>=6) grid.heights[k]+=2
  const rise=()=>ground(-995,-500)-ground(-1000,-500)
  assert.equal(rise(),2.5)
  gradeRoads(grid,[road],['street'])
  assert.ok(rise()>0 && rise()<=1.2)
})

test('la quota corretta coincide con quella riaperta dal file delle collisioni',()=>{
  const grid=lattice(.4)
  for (let k=0;k<grid.heights.length;k++) grid.heights[k]+=141.6
  gradeRoads(grid,[road],['street'])
  for (const h of grid.heights) assert.equal(h,Math.fround(Math.round(h*1000)/1000))
})

test('una successione di gobbe si attenua anche sotto il limite di pendenza',()=>{
  const grid=lattice(0),ground=sampleGrid(grid.heights,grid)
  for (let k=0;k<grid.heights.length;k++) grid.heights[k]+=k%11%2*.4
  const bump=()=>ground(-1000,-500)-(ground(-1005,-500)+ground(-995,-500))/2
  assert.ok(bump()>.39)
  gradeRoads(grid,[road],['street'])
  assert.ok(Math.abs(bump())<.2)
})

test('muri e barriere si interrompono agli ostacoli e prima degli incroci',()=>{
  const ground=(_,z)=>200+Math.sign(z+500)*Math.max(0,Math.abs(z+500)-4)
  const section={road,ground,free,streets}
  assert.equal(verges({...section,ground:()=>200}).length,0)
  assert.equal(verges({...section,free:()=>false}).length,0)
  const joining=roadSurface([road,[[[-1000,-530],[-1000,-470]],6]],{styles:['street','street'],crossings:[]})
  const runs=verges({...section,streets:joining})
  assert.equal(runs.length,4)
  assert.ok(runs.every(run=>run.every(p=>Math.abs(p.x+1000)>4.5)))
  const scene=new Scene()
  const obstacles=banksAlongRoads(scene,[road],{ground,streets,free},true)
  assert.equal(obstacles.length,32)
  for (const mesh of scene.children) {
    const {boundingBox:box}=mesh.geometry
    const tops=obstacles.filter(({ring:[a,,b]})=>{
      const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
      return x>=box.min.x && x<=box.max.x && z>=box.min.z && z<=box.max.z
    })
    assert.ok(Math.abs(Math.max(...tops.map(o=>o.top))-box.max.y)<.001)
  }
  assert.ok(scene.children.length>0)
})
