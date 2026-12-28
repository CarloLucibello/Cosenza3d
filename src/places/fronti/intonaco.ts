import * as THREE from 'three'
import { makeBatch } from '../../buildings.ts'
import type { Mason, Front } from '../../corso/palazzo.ts'
import { weather } from '../../materials.ts'
import { random } from '../../geo.ts'

// Irregular, partially exposed courses. No pixels from the photographs of the square.
function rubble() {
  const canvas=document.createElement('canvas'), rand=random(456)
  canvas.width=canvas.height=512
  const g=canvas.getContext('2d')!
  g.fillStyle='#cccac4'
  g.fillRect(0,0,512,512)
  for (let y=0;y<512;) {
    const h=4+rand()*7
    for (let x=-rand()*14;x<512;) {
      const w=5+rand()*15, tone=182+rand()*63
      g.fillStyle=`rgb(${tone+4},${tone},${tone-rand()*12})`
      g.beginPath()
      g.moveTo(x+1,y+1)
      g.lineTo(x+w-2,y+rand()*1.5)
      g.lineTo(x+w,y+h-1.6)
      g.lineTo(x+rand()*2,y+h-.4)
      g.closePath()
      g.fill()
      x+=w
    }
    y+=h
  }
  return new THREE.CanvasTexture(canvas)
}

// Only the wall panels between openings. The shell at distance and the phone keep the surveyed tint.
export function plaster(m:Mason,f:Front,level:number,top:number,style:'stone'|'seta') {
  if (!m.detail || style==='stone' && typeof document==='undefined') return
  const {positions,colors}=m.skin.panels
  m.skin.panels=makeBatch()
  const [x,z]=f.points[0], [nx,nz]=f.normals[0], uv:number[]=[]
  for (let i=0;i<positions.length;i+=3) {
    const s=(positions[i]-x)*nz-(positions[i+2]-z)*nx
    uv.push(s/f.length,(positions[i+1]-level)/(top-level))
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors.map(v=>v*1.36),3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  const map=style==='stone'?rubble():new THREE.Texture()
  if (style==='seta') map.name='seta'
  map.userData.local=true
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  const mesh=new THREE.Mesh(geo,weather(new THREE.MeshLambertMaterial({
    vertexColors:true,side:THREE.DoubleSide,shadowSide:THREE.BackSide,map
  }),'plaster'))
  mesh.castShadow=mesh.receiveShadow=true
  m.finish=mesh
}
