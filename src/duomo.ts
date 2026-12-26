import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Ground, Obstacle, Point } from './geo.ts'
import { distanceToBoundary } from './buildings.ts'
import { projectSurface, surface } from './materials.ts'

type MaterialKey = 'stone' | 'roof' | 'glass' | 'glassWarm' | 'wood' | 'shadow' | 'piazza'
type Part = { geometry: THREE.BufferGeometry, material: MaterialKey }
type Ring = Point[]

const origin: Point = [130.4, 70.7]
const yaw = 57.1194 * Math.PI / 180

const mainLocal: Ring = [
  [24.66,-16.77],[24.97,-8.73],[28.59,-8.63],[27.78,14.02],[15.63,13.44],[15.44,21.93],
  [12.85,21.78],[11.77,33.95],[10.21,33.87],[9.05,44.13],[-9.32,43.33],[-8.71,37.26],
  [-0.07,37.92],[0.24,33.06],[-6.70,32.69],[-9.16,26.47],[-9.15,21.25],[-13.79,21.02],
  [-13.21,9.29],[-12.24,9.28],[-11.77,-31.16],[11.60,-29.49],[11.68,-24.48],
  [13.22,-24.21],[13.56,-17.67],
]

const annexLocal: Ring = [
  [41.62,35.36],[40.49,44.74],[26.05,43.54],[25.45,47.84],[19.05,46.79],[14.17,75.75],
  [12.43,76.69],[5.42,75.70],[3.02,70.31],[1.91,65.11],[9.20,66.12],[9.34,66.78],
  [12.22,66.67],[15.32,48.39],[7.51,45.97],[7.94,44.25],[9.05,44.13],[10.21,33.87],
  [25.90,34.60],[26.98,22.32],[15.44,21.93],[15.63,13.44],[27.78,14.02],[27.84,3.58],
  [40.23,1.75],[41.74,14.85],
]

const materials: Record<MaterialKey, THREE.MeshStandardMaterial> = {
  stone: new THREE.MeshStandardMaterial({ color: 0xe9d7b6, map: surface('stone'), roughness: 0.9, side: THREE.DoubleSide }),
  roof: new THREE.MeshStandardMaterial({ color: 0xd5ad93, map: surface('roof'), roughness: 0.94, side: THREE.DoubleSide }),
  glass: new THREE.MeshStandardMaterial({ color: 0x426b86, roughness: 0.25, metalness: 0.12, emissive: 0x102331, emissiveIntensity: 0.24, side: THREE.DoubleSide }),
  glassWarm: new THREE.MeshStandardMaterial({ color: 0x9b7850, roughness: 0.3, metalness: 0.08, emissive: 0x241709, emissiveIntensity: 0.2, side: THREE.DoubleSide }),
  wood: new THREE.MeshStandardMaterial({ color: 0x493326, roughness: 0.86, side: THREE.DoubleSide }),
  shadow: new THREE.MeshStandardMaterial({ color: 0x272c31, roughness: 0.9, side: THREE.DoubleSide }),
  piazza: new THREE.MeshStandardMaterial({ color: 0xe4d6bf, map: surface('stone'), roughness: 0.98, side: THREE.DoubleSide }),
}

const toWorld = (u: number, v: number): Point => [
  origin[0] + Math.cos(yaw) * u + Math.sin(yaw) * v,
  origin[1] - Math.sin(yaw) * u + Math.cos(yaw) * v,
]

function box(parts: Part[], material: MaterialKey, x: number, y: number, z: number, w: number, h: number, d: number) {
  const geometry = new THREE.BoxGeometry(w, h, d)
  geometry.translate(x, y + h / 2, z)
  parts.push({ geometry, material })
}

function triangle(parts: Part[], material: MaterialKey, a: [number,number,number], b: [number,number,number], c: [number,number,number]) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3))
  geometry.computeVertexNormals()
  parts.push({ geometry, material })
}

function extruded(parts: Part[], material: MaterialKey, ring: Ring, y: number, height: number) {
  const shape = new THREE.Shape()
  shape.moveTo(ring[0][0], ring[0][1])
  for (const [x,z] of ring.slice(1)) shape.lineTo(x,z)
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false })
  geometry.scale(1,1,-1)
  geometry.rotateX(Math.PI / 2)
  geometry.translate(0,y,0)
  parts.push({ geometry, material })
}

function topographicRoof(parts: Part[], ring: Ring, eave: number, rise: number) {
  const shape=ring.map(([x,z])=>new THREE.Vector2(x,z))
  const positions:number[]=[]
  // Equal subdivisions on both sides of each interior edge keep the roof watertight.
  const n=6
  for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(shape,[])) {
    const vertex=(i:number,j:number)=>{
      const x=(ring[a][0]*(n-i-j)+ring[b][0]*i+ring[c][0]*j)/n
      const z=(ring[a][1]*(n-i-j)+ring[b][1]*i+ring[c][1]*j)/n
      const height=Math.min(rise,distanceToBoundary([x,z],[ring])*.38)
      positions.push(x,eave+height,z)
    }
    for(let i=0;i<n;i++) for(let j=0;j<n-i;j++) {
      vertex(i,j); vertex(i,j+1); vertex(i+1,j)
      if(i+j+1<n) {vertex(i+1,j); vertex(i,j+1); vertex(i+1,j+1)}
    }
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geometry.computeVertexNormals()
  parts.push({geometry,material:'roof'})
}

function addFooting(parts: Part[], ring: Ring, ground: Ground, base: number) {
  for (let i=0;i<ring.length;i++) {
    const a=ring[i], b=ring[(i+1)%ring.length]
    const [ax,az]=toWorld(a[0],a[1]), [bx,bz]=toWorld(b[0],b[1])
    const ay=Math.min(-0.25,ground(ax,az)-base-0.65)
    const by=Math.min(-0.25,ground(bx,bz)-base-0.65)
    triangle(parts,'stone',[a[0],ay,a[1]],[b[0],by,b[1]],[b[0],0.2,b[1]])
    triangle(parts,'stone',[a[0],ay,a[1]],[b[0],0.2,b[1]],[a[0],0.2,a[1]])
  }
}

function gableRoof(parts: Part[], center: number, eave: number, ridge: number, halfWidth: number, from: number, to: number) {
  const left=center-halfWidth, right=center+halfWidth
  triangle(parts,'roof',[left,eave,from],[left,eave,to],[center,ridge,to])
  triangle(parts,'roof',[left,eave,from],[center,ridge,to],[center,ridge,from])
  triangle(parts,'roof',[center,ridge,from],[center,ridge,to],[right,eave,to])
  triangle(parts,'roof',[center,ridge,from],[right,eave,to],[right,eave,from])
  triangle(parts,'stone',[left,eave,from],[center,ridge,from],[right,eave,from])
  triangle(parts,'stone',[left,eave,to],[right,eave,to],[center,ridge,to])
}

function shapeAt(x: number, y: number, z: number, width: number, height: number, segments=8) {
  const shape=new THREE.Shape()
  shape.moveTo(x-width/2,y)
  shape.lineTo(x-width/2,y+height*.62)
  shape.lineTo(x,y+height)
  shape.lineTo(x+width/2,y+height*.62)
  shape.lineTo(x+width/2,y)
  shape.closePath()
  const geometry=new THREE.ShapeGeometry(shape,segments)
  geometry.translate(0,0,z)
  return geometry
}

function archivolt(parts: Part[], x: number, y: number, z: number, width: number, height: number, courses=2) {
  for(let course=0;course<courses;course++) {
    const half=width/2+course*.42, rise=height+course*.42
    const points=[
      [x-half,y,z],[x-half,y+rise*.62,z],[x,y+rise,z],
      [x+half,y+rise*.62,z],[x+half,y,z],
    ] as [number,number,number][]
    for(let i=0;i<points.length-1;i++) {
      const curve=new THREE.LineCurve3(new THREE.Vector3(...points[i]),new THREE.Vector3(...points[i+1]))
      parts.push({geometry:new THREE.TubeGeometry(curve,4,.12-course*.025,5,false),material:'stone'})
    }
    box(parts,'stone',x-half,y,z,.22,rise*.62,.32)
    box(parts,'stone',x+half,y,z,.22,rise*.62,.32)
  }
}

function portal(parts: Part[], x: number, y: number, z: number, width: number, height: number) {
  const opening=shapeAt(x,y,z-.12,width,height,10)
  parts.push({geometry:opening,material:'shadow'})
  const leaf=shapeAt(x,y+.12,z-.19,width*.78,height*.84,10)
  parts.push({geometry:leaf,material:'wood'})
  archivolt(parts,x,y,z-.3,width,height,2)
  box(parts,'wood',x,y+height*.13,z-.37,.055,height*.72,.08)
  for(const side of [-1,1]) for(const level of [.28,.58])
    box(parts,'wood',x+side*width*.2,y+height*level,z-.37,width*.14,.055,.08)
}

function mainRose(parts: Part[], x: number, y: number, z: number, radius: number) {
  const pane=new THREE.CircleGeometry(radius*.84,48)
  pane.translate(x,y,z-.11)
  parts.push({geometry:pane,material:'glass'})
  for(let i=-2;i<=2;i++) {
    const q=i*.31*radius, span=2*Math.sqrt(Math.max(0,radius*radius*.7-q*q))
    const vertical=new THREE.BoxGeometry(.105,span,.13)
    vertical.translate(x+q,y,z-.2)
    parts.push({geometry:vertical,material:'stone'})
    const horizontal=new THREE.BoxGeometry(span,.105,.13)
    horizontal.translate(x,y+q,z-.2)
    parts.push({geometry:horizontal,material:'stone'})
  }
  for(const r of [radius*.91,radius*1.1]) {
    const ring=new THREE.TorusGeometry(r,.19,7,48)
    ring.translate(x,y,z-.22)
    parts.push({geometry:ring,material:'stone'})
  }
}

function smallRose(parts: Part[], x: number, y: number, z: number, radius: number) {
  const dark=new THREE.CircleGeometry(radius*.9,16)
  dark.translate(x,y,z-.12)
  parts.push({geometry:dark,material:'shadow'})
  const rim=new THREE.TorusGeometry(radius*.94,.13,6,28)
  rim.translate(x,y,z-.2)
  parts.push({geometry:rim,material:'stone'})
  for(let i=0;i<8;i++) {
    const angle=i*Math.PI/4
    const spoke=new THREE.BoxGeometry(radius*1.65,.12,.12)
    spoke.rotateZ(angle)
    spoke.translate(x,y,z-.22)
    parts.push({geometry:spoke,material:'stone'})
  }
  const center=new THREE.CircleGeometry(radius*.18,12)
  center.translate(x,y,z-.23)
  parts.push({geometry:center,material:'stone'})
}

function addGableCross(parts: Part[], z: number, y: number) {
  box(parts,'stone',0,y,z,.28,2.1,.24)
  box(parts,'stone',0,y+.38,z,.95,.25,.24)
  box(parts,'stone',0,y+1.15,z,.55,.18,.22)
}

function addPaving(parts: Part[], ground: Ground, base: number) {
  const half=15, front=-32, back=-52, step=2
  const rows=Math.round((front-back)/step), cols=Math.round(half*2/step)
  const vertices:number[]=[]
  for(let r=0;r<=rows;r++) for(let c=0;c<=cols;c++) {
    const u=-half+c*step, v=front-r*step, [x,z]=toWorld(u,v)
    vertices.push(u,ground(x,z)-base+.06,v)
  }
  const indices:number[]=[]
  for(let r=0;r<rows;r++) for(let c=0;c<cols;c++) {
    const a=r*(cols+1)+c,b=a+1,d=a+cols+1,e=d+1
    indices.push(a,d,b,b,d,e)
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  parts.push({geometry,material:'piazza'})
  for(const u of [-half,half]) for(let i=0;i<10;i++) {
    const v=front-i*1.8-1
    const [x,z]=toWorld(u,v)
    box(parts,'stone',u,ground(x,z)-base+.05,v,.28,.22,1.7)
  }
}

function stairs(parts: Part[], ground: Ground, base: number) {
  const count=10, run=1.5, first=-32.7, last=first-(count-1)*run, halfWidth=11
  const [xEnd,zEnd]=toWorld(0,last-run*.45)
  const endTop=ground(xEnd,zEnd)-base+.17
  const startTop=.28
  for(let i=0;i<count;i++) {
    const t=(i+1)/count, top=startTop+(endTop-startTop)*t, v=first-i*run
    const bottom=Math.min(...[-halfWidth,0,halfWidth].map(u=>ground(...toWorld(u,v))-base),top)-.8
    box(parts,'stone',0,bottom,v,halfWidth*2,top-bottom,run+.06)
    box(parts,'stone',0,top-.02,v-run*.47,halfWidth*2,.07,.12)
  }
  const [xLanding,zLanding]=toWorld(0,last-run)
  box(parts,'stone',0,ground(xLanding,zLanding)-base+.08,last-run-1.1,halfWidth*2,.16,2.2)
}

function sideWindows(parts: Part[]) {
  for(const side of [-1,1]) for(const v of [-20,-10,0,10,20]) {
    const u=side*10.0
    box(parts,'shadow',u,4.0,v,.12,2.0,1.15)
    box(parts,'glass',u+side*.09,4.1,v,.08,1.75,.92)
    box(parts,'stone',u+side*.13,3.94,v,.15,.13,1.35)
    box(parts,'stone',u+side*.13,5.96,v,.15,.13,1.35)
    box(parts,'stone',u+side*.13,4.15,v-.65,.15,1.7,.12)
    box(parts,'stone',u+side*.13,4.15,v+.65,.15,1.7,.12)
  }
  for(const v of [16,24,32]) {
    box(parts,'shadow',41.4,3.4,v,.13,1.7,1.15)
    box(parts,'glass',41.5,3.5,v,.08,1.48,.9)
    box(parts,'stone',41.57,3.34,v,.14,.12,1.35)
    box(parts,'stone',41.57,5.08,v,.14,.12,1.35)
  }
}

function finish(scene: THREE.Scene, parts: Part[], base: number) {
  const group=new THREE.Group()
  group.name='Duomo di Cosenza'
  group.position.set(origin[0],base,origin[1])
  group.rotation.y=yaw
  const batches=new Map<MaterialKey,THREE.BufferGeometry[]>()
  for(const part of parts) {
    const list=batches.get(part.material)??[]
    list.push(part.geometry)
    batches.set(part.material,list)
  }
  for(const [key,geometries] of batches) {
    const ready=geometries.map(geometry=>{
      const g=geometry.index?geometry.toNonIndexed():geometry
      if(!g.getAttribute('normal')) g.computeVertexNormals()
      if(key==='stone'||key==='roof'||key==='piazza') projectSurface(g,key==='roof'?4.5:8)
      else if(!g.getAttribute('uv')) g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2))
      return g
    })
    const merged=mergeGeometries(ready,false)
    if(merged) {
      const mesh=new THREE.Mesh(merged,materials[key])
      mesh.castShadow=true
      mesh.receiveShadow=true
      group.add(mesh)
    }
    ready.forEach((g,i)=>{if(g!==geometries[i])g.dispose()})
    geometries.forEach(g=>g.dispose())
  }
  scene.add(group)
}

export function addDuomo(scene: THREE.Scene, ground: Ground): Obstacle[] {
  const mainBase=ground(...origin)+2.35
  const parts:Part[]=[]

  addFooting(parts,mainLocal,ground,mainBase)
  addFooting(parts,annexLocal,ground,mainBase)
  extruded(parts,'stone',mainLocal,.2,12.2)
  extruded(parts,'stone',annexLocal,0.2,10.6)
  topographicRoof(parts,mainLocal,12.403,2.0)
  topographicRoof(parts,annexLocal,10.803,2.6)

  box(parts,'stone',0,-3.6,-30.45,23.76,16,2.52)
  box(parts,'stone',0,12.25,5.15,11.8,5.6,73.7)
  gableRoof(parts,0,17.85,22.0,5.9,-31.7,43.0)
  const front=-31.28
  for(const u of [-12.1,-4.75,4.75,12.1]) {
    box(parts,'stone',u,.25,front-.22,.68,11.6,.65)
    box(parts,'stone',u,0,front-.48,1.25,.45,1.0)
    box(parts,'stone',u,10.9,front-.42,1.1,.7,.95)
  }
  box(parts,'stone',0,11.6,front-.38,24.0,.62,.85)
  box(parts,'stone',0,7.0,front-.28,23.5,.4,.7)
  portal(parts,-7.2,.25,front-.4,2.55,5.0)
  portal(parts,0,.25,front-.4,4.05,6.8)
  portal(parts,7.2,.25,front-.4,2.55,5.0)
  mainRose(parts,0,15.25,front-.48,3.15)
  smallRose(parts,-8.1,9.55,front-.5,1.05)
  smallRose(parts,8.1,9.55,front-.5,1.05)
  addGableCross(parts,front-.41,21.85)

  sideWindows(parts)
  stairs(parts,ground,mainBase)
  addPaving(parts,ground,mainBase)

  const tibX=0,tibZ=14.5,tibBase=15.3
  box(parts,'stone',tibX,tibBase,tibZ,8.4,6.3,8.4)
  for(const x of [-2.0,2.0]) {
    const arch=shapeAt(x,tibBase+1.45,tibZ-4.25,1.15,3.15)
    parts.push({geometry:arch,material:'glass'})
    archivolt(parts,x,tibBase+1.45,tibZ-4.35,1.15,3.15,1)
  }
  for(const zSide of [-1,1]) for(const x of [-2.0,2.0]) {
    box(parts,'shadow',tibX+zSide*4.25,tibBase+1.8,tibZ+x,.12,2.7,1.0)
    box(parts,'glass',tibX+zSide*4.34,tibBase+1.9,tibZ+x,.08,2.4,.78)
  }
  box(parts,'stone',0,21.6,tibZ,9.1,.6,9.1)
  const apex: [number,number,number]=[0,25.1,tibZ]
  const curb=[[-4.7,9.8],[4.7,9.8],[4.7,19.2],[-4.7,19.2]] as [number,number][]
  for(let i=0;i<curb.length;i++) {
    const a=curb[i],b=curb[(i+1)%curb.length]
    triangle(parts,'roof',[a[0],22.2,a[1]],[b[0],22.2,b[1]],apex)
  }

  finish(scene,parts,mainBase)
  const mainTop=mainBase+25.1
  const annexTop=mainBase+14.4
  return [
    {ring:mainLocal.map(([u,v])=>toWorld(u,v)),top:mainTop},
    {ring:annexLocal.map(([u,v])=>toWorld(u,v)),top:annexTop},
  ]
}
