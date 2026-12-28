import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Scene } from 'three'
import { trim } from '../src/blocchi/scrivi.ts'
import { addBuildings, outline } from '../src/buildings.ts'
import { plasterSill } from '../src/materials.ts'
import { unpack } from '../src/prospetto.ts'
import { ground, json } from './citta.mjs'

function measure(scene, side, land) {
  const {a,b,normal}=side, dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz)
  const at=t=>[a[0]+t*dx,a[1]+t*dz]
  const along=(x,z)=>((x-a[0])*dx+(z-a[1])*dz)/length**2
  const onSide=(x,z,offset)=>Math.abs((x-a[0])*normal[0]+(z-a[1])*normal[1]-offset)<.002 &&
    along(x,z)>-.002 && along(x,z)<1.002
  const triangles=(positions,callback)=>{
    for (let i=0;i<positions.count;i+=3) {
      callback([i,i+1,i+2].map(j=>({x:positions.getX(j),y:positions.getY(j),z:positions.getZ(j),j})))
    }
  }
  let visible=0, cut=0, unmasked=0, spans=0
  const facade=scene.getObjectByName('Facciate')
  const {position,uv}=facade.geometry.attributes
  triangles(position,points=>{
    if (points.some(({x,z,j})=>!onSide(x,z,0) || uv.getY(j)>1)) return
    points.sort((a,b)=>b.y-a.y)
    if (points[0].y!==points[1].y || points[0].y===points[2].y) return
    const [left,right]=points.slice(0,2).sort((a,b)=>along(a.x,a.z)-along(b.x,b.z))
    const t=along(left.x,left.z), end=along(right.x,right.z)
    const top=left.y, base=points[2].y, v=uv.getY(left.j)
    const storey=(top-base)/(8*(v-uv.getY(points[2].j))), row=Math.round(8*(1-v))
    const u=uv.getX(left.j), bays=Math.round(8*Math.abs(u-uv.getX(right.j)))
    const limit=u<0?Math.floor(-u/32)-1:Infinity
    const column=Math.round((u<0?-u%32-.5:u)*8), width=(end-t)/bays
    spans++
    for (let i=0;i<bays;i++) {
      const col=(column+i)%8
      const heights=Array.from({length:9},(_,j)=>land(...at(t+(i+.16+.68*j/8)*width)))
      for (let f=0;f*storey<top-base;f++) {
        const atlasRow=(row+f)%8
        if ((col*3+atlasRow*5)%13===0) continue
        const sill=top-(f+plasterSill(col,atlasRow))*storey, head=top-(f+23/128)*storey
        if (head<=Math.min(...heights)) continue
        const enters=sill<Math.max(...heights)-.01
        if (enters) unmasked++
        if (row+f>=limit) continue
        visible++
        if (enters) cut++
      }
    }
  })

  const doors=[]
  const detail=scene.children.find(m=>m.name==='Dettagli' && m.userData.beyond===undefined)
  triangles(detail.geometry.getAttribute('position'),points=>{
    if (!points.every(({x,z})=>onSide(x,z,.08))) return
    points.sort((a,b)=>a.y-b.y)
    if (points[0].y!==points[1].y || points[2].y-points[0].y<1.98 || points[2].y-points[0].y>2.76) return
    const [left,right]=points
    doors.push(Math.min(...Array.from({length:9},(_,j)=>{
      const t=j/8
      return left.y-land(left.x+(right.x-left.x)*t,left.z+(right.z-left.z)*t)
    })))
  })
  return {visible,cut,unmasked,doors,spans}
}

test('Su un pendio restano le finestre sopra la strada e le soglie orizzontali, anche con UV arrotondati',()=>{
  const b={id:'casa-in-pendenza',ring:[[0,0],[12,0],[12,6],[0,6]],h:12,source:'LiDAR',roof:[[0,0,22]]}
  const modern={...b,id:'palazzo-in-pendenza',ring:[[18,0],[34,0],[34,9],[18,9]],modern:true,roof:[[0,0,32]],
    profile:{era:10,use:'commercial',floors:3,wall:'#ddd3bc',cover:'#a69973',sheet:false}}
  const land=(x,z)=>10+x*.36+.15*Math.sin(x*2+z)
  for (const mobile of [false,true]) {
    const scene=new Scene()
    addBuildings(scene,[b,modern],land,mobile)
    trim(scene)
    const [facade]=scene.getObjectsByProperty('name','Facciate')
    const packed=facade.geometry.getAttribute('uv').array
    assert.ok(packed.some((u,i)=>i%2===0 && u<0 && packed[i+1]<=1))
    const side=outline(b.ring,false,[])[0]
    const {visible,cut,unmasked,doors,spans}=measure(scene,side,land)
    assert.equal(cut,0)
    assert.ok(visible>0 && unmasked>0)
    assert.equal(doors.length,1)
    assert.ok(doors.every(clearance=>clearance>.015))
    assert.ok(spans<=4)
  }
})

test('Nel centro storico le aperture del prospetto a ovest seguono il rilievo',t=>{
  const b=json('buildings').find(b=>b.id==='2b332d3df5f743a1-0')
  const scene=new Scene()
  addBuildings(scene,[b],ground,true)
  trim(scene)
  const doors=[], cut=[]
  let bays=0
  for (const mesh of scene.children.filter(m=>m.name==='Prospetti')) {
    const {position,uv,bay}=mesh.geometry.attributes
    for (let i=0;i<position.count;i+=6) {
      const ids=[0,1,2,3,4,5].map(k=>i+k), low=Math.min(...ids.map(j=>position.getY(j)))
      const [from,to]=[...new Set(ids.filter(j=>position.getY(j)===low).map(j=>[position.getX(j),position.getZ(j)].join()))].map(v=>v.split(',').map(Number))
      const record=unpack([0,1,2,3].map(c=>bay.getComponent(i,c)))
      const split=position.getY(i)-uv.getY(i), foot=split-record.groundHeight
      const high=Math.max(...Array.from({length:9},(_,j)=>ground(from[0]+(to[0]-from[0])*j/8,from[1]+(to[1]-from[1])*j/8)))
      bays++
      // The floors above the ground floor stand above the highest ground of their bay, and so does the threshold.
      if (split<high-.02) cut.push({split,high})
      if ('PQSAGHRFE'.includes(record.ground) && record.groundHeight>0 && foot<high-.03) cut.push({foot,high,ground:record.ground})
      if ('PQ'.includes(record.ground)) doors.push(foot-high)
    }
  }
  assert.ok(bays>4)
  assert.deepEqual(cut,[])
  t.diagnostic(`${bays} campate, nessuna aperture sotto il terreno; ${doors.length} portoni`)
})
