import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { valleyTile } from '../src/areas.ts'
import { horizon, horizonLayer, mountains, openRing } from '../src/orizzonte.ts'

const data=new URL('../public/data/',import.meta.url), read=name=>readFileSync(new URL(name,data))
const bytes=gunzipSync(read('orizzonte.bin')), ring=openRing(bytes)
const {positions:p,index,sides,houses}=ring, at=i=>[p[3*i],p[3*i+1],p[3*i+2]]
const valley=new Int16Array(new Uint8Array(read('valley.bin')).buffer), columns=valleyTile.width/30+1
const [west,east]=[-1,1].map(s=>valleyTile.x+s*valleyTile.width/2), [north,south]=[-1,1].map(s=>valleyTile.z+s*valleyTile.depth/2)
function ground(x,z) {
  const u=(x-west)/30, v=(z-north)/30, i=Math.min(columns-2,Math.floor(u)), j=Math.min(valleyTile.depth/30-1,Math.floor(v)), h=(a,b)=>valley[b*columns+a]/10
  return (h(i,j)*(1-u+i)+h(i+1,j)*(u-i))*(1-v+j)+(h(i,j+1)*(1-u+i)+h(i+1,j+1)*(u-i))*(v-j)
}

test('L’orizzonte sta nel bilancio del telefono',()=>{
  const triangles=index.length/3
  assert.ok(triangles<=12000,String(triangles))
  assert.equal(sides.length,4)
  assert.equal(sides.reduce((sum,[,count])=>sum+count,0),index.length)
  assert.ok(index.every(i=>i<p.length/3))
  assert.ok(houses.length/4>5000 && houses.length/4<=13000)
  for (let i=0;i<houses.length;i+=4) assert.ok(Math.abs(houses[i+3])>=6 && Math.abs(houses[i+3])<=40 && houses[i+1]>0)
  const load=['orizzonte.bin','telefono/orizzonte.ktx2','telefono/orizzonte-rilievo.ktx2'].reduce((sum,name)=>sum+statSync(new URL(name,data)).size,0)
  assert.ok(load<=600000,String(load))
  assert.throws(()=>openRing(bytes.subarray(0,-6)),/incompleto/)
})

test('L’anello parte dal bordo della valle, alla stessa quota, con un muro che chiude le fessure',()=>{
  const edges=[[],[],[],[]], lines=[[0,west],[0,east],[2,north],[2,south]]
  let wall=0
  for (let t=0;t<index.length;t+=3) for (let k=0;k<3;k++) {
    const a=at(index[t+k]), b=at(index[t+(k+1)%3])
    lines.forEach(([axis,line],s)=>{
      if (a[axis]!==line || b[axis]!==line) return
      const [u,v]=[a[2-axis],b[2-axis]].sort((x,y)=>x-y)
      if (u===v) return
      const top=[a,b].every(q=>q[1]>ground(q[0],q[2])-1)
      if (!top) { wall++; return }
      edges[s].push([u,v])
      for (let q=.05;q<1;q+=.1) {
        const [x,y,z]=[0,1,2].map(n=>a[n]*(1-q)+b[n]*q)
        assert.ok(Math.abs(y-ground(x,z))<=6.5,`${x}, ${z}: ${y-ground(x,z)}`)
      }
    })
  }
  assert.ok(wall>0)
  // Every side is covered from corner to corner, without gaps.
  lines.forEach(([axis],s)=>{
    let reached=axis===0?north:west
    for (const [u,v] of edges[s].sort((a,b)=>a[0]-b[0])) { assert.ok(u<=reached,`lato ${s} a ${reached}`); reached=Math.max(reached,v) }
    assert.equal(reached,axis===0?south:east)
  })
  for (let i=0;i<p.length;i+=3) assert.ok(p[i]<=west || p[i]>=east || p[i+2]<=north || p[i+2]>=south,'vertice dentro la valle')
})

/** The angles, as [low, high] in degrees, that each triangle covers in every one of `rays` directions around a point. */
function covered([x,y,z],rays,indices=index) {
  const spans=Array.from({length:rays},()=>[]), turn=2*Math.PI/rays
  for (let t=0;t<indices.length;t+=3) {
    const corners=[0,1,2].map(k=>at(indices[t+k])), angles=corners.map(q=>Math.atan2(q[0]-x,z-q[2]))
    // Counted from the first corner, so that no triangle straddles the jump of the angle.
    const from=angles[0], turned=angles.map(a=>from+Math.atan2(Math.sin(a-from),Math.cos(a-from)))
    for (let n=Math.ceil(Math.min(...turned)/turn);n*turn<=Math.max(...turned);n++) {
      const dx=Math.sin(n*turn), dz=-Math.cos(n*turn), side=corners.map(q=>(q[0]-x)*dz-(q[2]-z)*dx), ends=[]
      for (let k=0;k<3;k++) {
        const [a,b,ca,cb]=[corners[k],corners[(k+1)%3],side[k],side[(k+1)%3]]
        if (ca*cb>0 || ca===cb) continue
        const [u,h,v]=[0,1,2].map(q=>a[q]+(b[q]-a[q])*ca/(ca-cb))
        ends.push(Math.atan2(h-y,(u-x)*dx+(v-z)*dz)*180/Math.PI)
      }
      if (ends.length>1) spans[(n%rays+rays)%rays].push([Math.min(...ends),Math.max(...ends)])
    }
  }
  return spans
}

test('Dal Castello il profilo dei monti è quello del rilievo',()=>{
  const {eye,angle,distance}=JSON.parse(readFileSync(new URL('orizzonte.json',import.meta.url)))
  const highest=covered(eye,angle.length).map(spans=>spans.reduce((top,[,high])=>Math.max(top,high),-90))
  let squares=0, count=0, worst=0
  angle.forEach((expected,i)=>{
    if (distance[i]<12) return
    const miss=highest[i]-expected
    squares+=miss*miss; count++
    worst=Math.max(worst,Math.abs(miss))
  })
  assert.ok(count>angle.length/3,String(count))
  assert.ok(Math.sqrt(squares/count)<.08,'scarto medio '+Math.sqrt(squares/count))
  assert.ok(worst<.4,'scarto massimo '+worst)
  // The ground of the valley alone reaches half as high to the east.
  assert.ok(Math.max(...highest)>6)
})

test('Fra la valle e il profilo dei monti il cielo non traspare da nessuna fessura',()=>{
  const slits=indices=>[[-900,550,-1100],[-3120,550,-1500],[1400,520,400],[-1200,550,-6600]].flatMap(eye=>covered(eye,720,indices).map((spans,n)=>{
    const turn=n*Math.PI/360, [x,y,z]=eye
    let reached=-90, gap=0
    for (let r=200;;r+=60) {
      const u=x+r*Math.sin(turn), v=z-r*Math.cos(turn)
      if (u<west || u>east || v<north || v>south) break
      reached=Math.max(reached,Math.atan2(ground(u,v)-y,r)*180/Math.PI)
    }
    for (const [low,high] of spans.sort((a,b)=>a[0]-b[0])) {
      if (high>reached) gap=Math.max(gap,low-reached)
      reached=Math.max(reached,high)
    }
    return gap
  }))
  // Half a pixel of a phone.
  assert.ok(Math.max(...slits(index))<.055,String(Math.max(...slits(index))))
  // The check sees the slits that a few missing triangles would leave.
  assert.ok(slits(index.filter((_,i)=>Math.floor(i/3)%40!==0)).filter(gap=>gap>.055).length>20)
})

test('La camera del gioco disegna solo i lati inquadrati, le ombre nessuno',()=>{
  const image={width:2048,height:512}, all=mountains(ring,new THREE.Texture(image),new THREE.Texture(image))
  const camera=new THREE.PerspectiveCamera(59,2,.4,horizon.reach+12000)
  assert.ok(all.group.children.filter(o=>o.isMesh).every(m=>!m.layers.test(camera.layers)))
  camera.layers.enable(horizonLayer)
  assert.ok(all.group.children.filter(o=>o.isMesh).every(m=>m.layers.test(camera.layers)))
  const seen=(heading,pitch=0)=>{
    camera.position.set(-900,400,-2000)
    camera.rotation.set(pitch*Math.PI/180,-heading*Math.PI/180,0,'YXZ')
    all.update(camera,0,900,true)
    return all.group.children.filter(m=>m.isMesh && m.visible).length
  }
  for (let heading=0;heading<360;heading+=15) assert.ok(seen(heading)>=1 && seen(heading)<=3,`${heading}: ${seen(heading)}`)
  assert.equal(seen(0,-90),0)
})

test('Un foglio oltre la valle copre i monti e le case di sfondo dentro il suo perimetro',()=>{
  const image={width:2048,height:512}, sheet={x:-6500,z:-4500,width:1000,depth:800}
  const houses=Float32Array.of(-6500,500,-4500,9,-7100,470,-4500,11)
  const {group}=mountains({...ring,houses},new THREE.Texture(image),new THREE.Texture(image),[sheet])
  const points=group.getObjectByName('Paesi').geometry.getAttribute('position')
  assert.equal(points.count,1)
  assert.equal(points.getX(0),-7100)
  const shader={uniforms:{},vertexShader:'',fragmentShader:'#include <map_fragment>'}
  group.children.find(child=>child.isMesh).material.onBeforeCompile(shader)
  assert.match(shader.fragmentShader,/vPlace\.xz-vec2\(-6500\.0,-4500\.0\)\),vec2\(480\.0,380\.0\)/)
})
