import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { InstancedMesh, Scene, Vector3 } from 'three'
import { readSurroundings } from '../scripts/dintorni-dati.mjs'
import { classTile, cityTile, contains, valleyTile } from '../src/areas.ts'
import { surroundings } from '../src/dintorni.ts'
import { laneKinds, laneTable, lamplit, levelLanes, lightLanes, modelled, overLanes, relayTracks } from '../src/stradeLontane.ts'

const data=readSurroundings(readFileSync(new URL('../public/data/dintorni.bin',import.meta.url)))
const slope=(x,z)=>300+.21*x-.13*z

test('case e alberi oltre il limite restano fra i riquadri della città e il bordo della valle', () => {
  assert.ok(data.houses.length>15000 && data.trees.length>100000)
  for (const {parts:[{x,z,width,depth,height}]} of data.houses) {
    assert.ok(contains(valleyTile,x,z) && !contains(classTile,x,z,-20),`${x}, ${z}`)
    assert.ok(width>=depth && depth>=1 && width<400 && height>=2.5 && height<=45)
  }
  for (const [x,z,h,r] of data.trees) assert.ok(contains(valleyTile,x,z) && !contains(classTile,x,z,-5) && h>2 && h<16 && r>.9 && r<7)
})

test('le case oltre il limite poggiano sul terreno e hanno le facce verso l’esterno', () => {
  const house={parts:[{x:4000,z:0,width:20,depth:10,angle:.6,height:9}],roof:1,colour:[170,110,80]}
  for (const [roof,mobile] of [[0,false],[1,false],[2,false],[1,true]]) {
    const scene=new Scene()
    surroundings(scene,{houses:[{...house,roof}],trees:[]},slope,mobile)
    const centre=new Vector3(4000,slope(4000,0)+4,0), corners=[0,1,2].map(()=>new Vector3())
    for (const {geometry:{attributes:{position},index}} of scene.children) {
      let low=Infinity
      for (let i=0;i<index.count;i+=3) {
        corners.forEach((c,k)=>c.fromBufferAttribute(position,index.getX(i+k)))
        const [a,b,c]=corners, normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize(), middle=a.clone().add(b).add(c).divideScalar(3)
        assert.ok(normal.dot(middle.clone().sub(centre))>0,`tetto ${roof}, faccia ${i/3}`)
        low=Math.min(low,...corners.map(p=>p.y-slope(p.x,p.z)))
      }
      assert.ok(low<-1,'lo spigolo più basso entra nel terreno')
    }
  }
})

test('sul telefono le case intere e i volumi semplici si danno il cambio alla stessa distanza', () => {
  const scene=new Scene()
  surroundings(scene,data,slope,true)
  const houses=[]
  scene.traverse(m=>{ if (m!==scene && !(m instanceof InstancedMesh)) houses.push(m) })
  const near=houses.filter(m=>m.userData.range)
  assert.ok(near.some(m=>m.children.length) && near.some(m=>!m.children.length))
  for (const {userData:{zone,range}} of near) assert.equal(houses.filter(m=>m.userData.zone===zone && m.userData.beyond===range).length,1)
  // What the first block brings to every phone.
  const always=houses.filter(m=>m.geometry && !m.userData.range && !m.parent.userData.range).reduce((n,m)=>n+m.geometry.index.count/3,0)
  assert.ok(always<120000,`${always} triangoli sempre in memoria`)
})

test('le strade lontane stanno nella valle, senza salti fra un punto e l’altro', () => {
  assert.ok(data.lanes.length>1500)
  for (const {kind,width,path} of data.lanes) {
    assert.ok(laneKinds[kind] && width>=2.5 && width<=18 && path.length>1)
    assert.ok(path.every(([x,z])=>contains(valleyTile,x,z,1)))
    // No single straight stretch of the real network is this long: a jump would draw a road across the fields.
    for (let i=1;i<path.length;i++) assert.ok(Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])<1500,path[i].join())
  }
})

test('nessuna chioma oltre il limite arriva sulle strade', () => {
  const over=overLanes(data.lanes)
  assert.ok(over(data.lanes[0].path[0][0],data.lanes[0].path[0][1],1))
  assert.equal(data.trees.filter(([x,z,,r])=>over(x,z,r-.3)).length,0)
})

test('la tabella delle strade ritrova ogni tratto dalla sua cella', () => {
  const lanes=[{kind:3,width:11,path:[[-1200,900],[-1100,1000],[-900,1050]]},{kind:4,width:3.8,path:[[-1180,960],[-1000,960]]}], table=laneTable(lanes)
  const cell=Math.floor((-1150+6000)/40)+300*Math.floor((960+10500)/40), found=[]
  for (let j=table[cell];j<table[cell+1];j++) found.push([...table.subarray(4*table[j]+4,4*table[j]+7)])
  assert.deepEqual(found.map(([,half,kind])=>[Math.round(20*half)/10,kind]).sort(),[[11,3],[3.8,4]])
})

test('i lampioni oltre il limite stanno solo dove ci sono case', () => {
  const road={kind:1,width:8,path:[[0,0],[1000,0],[1000,400]]}, rail={kind:4,width:4,path:[[0,20],[1000,20]]}
  const cut=lightLanes([road,rail],[[480,20],[500,-15],[530,20]]), length=path=>path.slice(1).reduce((s,[x,z],i)=>s+Math.hypot(x-path[i][0],z-path[i][1]),0)
  assert.deepEqual(cut.map(({kind})=>kind),[1,1+lamplit,1,4])
  assert.equal(Math.round(cut.slice(0,3).reduce((s,{path})=>s+length(path),0)),1400)
  cut.slice(1,3).forEach(({path},i)=>assert.deepEqual(path[0],cut[i].path.at(-1)))
  assert.ok(length(cut[1].path)>90 && length(cut[1].path)<300)
})

test('dove un modello disegna i suoi binari le rotaie di OpenStreetMap gli cedono il posto', () => {
  const rail={kind:4,width:3.1,path:[[0,0],[300,0]]}, apart={kind:4,width:3.1,path:[[0,30],[300,30]]}, road={kind:1,width:8,path:[[0,2],[300,2]]}
  const track=[[100,3],[150,3],[200,3]], lanes=relayTracks([rail,apart,road],[track])
  assert.deepEqual(lanes.map(({path})=>path),[[[0,0],[99,0]],[[201,0],[300,0]],apart.path,road.path,track])
  assert.deepEqual(lightLanes(lanes.slice(-1),[]),[{kind:4+modelled,width:3.1,path:track}])
})

test('sotto le strade larghe il terreno lontano segue un profilo dolce, quello della città resta', () => {
  const cols=401, valley=Int16Array.from({length:cols*551},(_,i)=>3000+80*(((i%cols)>>1)%2))
  const level=levelLanes(valley,[{kind:3,width:11,path:[[-5000,2000],[-1000,2000]]}]), at=(x,z)=>level[(z+10500)/30*cols+(x+6000)/30]
  const row=Array.from({length:60},(_,k)=>at(-4500+30*k,1980))
  assert.ok(Math.max(...row)-Math.min(...row)<30,'dislivelli sotto i 3 m')
  for (let i=0;i<level.length;i++) if (contains(cityTile,i%cols*30-6000,Math.floor(i/cols)*30-10500)) assert.equal(level[i],valley[i])
})
