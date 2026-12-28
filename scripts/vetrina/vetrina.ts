import * as THREE from 'three'
import { carMaterial, carShape, farShape, farSize, models, type Level } from '../../src/auto.ts'
import { compact } from '../../src/compact.ts'
import { daylight, photograph } from '../../src/daylight.ts'
import { setPhone } from '../../src/telefono.ts'
import '../../src/auto/vernice.ts'

export type Pose={models:number[],paints:number[],level:Level|'far',hour:number,az:number,el:number,d:number,fov:number,size:[number,number],target:[number,number,number],gap:number,phone:boolean,heading:number}

const view=document.getElementById('view') as HTMLCanvasElement
const renderer=new THREE.WebGLRenderer({canvas:view,alpha:false,preserveDrawingBuffer:true})
renderer.shadowMap.enabled=true
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.type=THREE.PCFSoftShadowMap
const camera=new THREE.PerspectiveCamera(60,1,.2,12000)
const clock={value:0}
const panorama=await new THREE.TextureLoader().loadAsync('/data/sky.webp')
const asphalt=await new THREE.TextureLoader().loadAsync('/data/asphalt.webp')
asphalt.wrapS=asphalt.wrapT=THREE.RepeatWrapping
asphalt.colorSpace=THREE.SRGBColorSpace
asphalt.repeat.set(30,30)
asphalt.anisotropy=8

const triangles:Record<string,number>={}
async function show(p:Pose) {
  setPhone(p.phone)
  const scene=new THREE.Scene()
  const light=daylight(scene,p.phone,panorama,p.hour,'2026-04-22')
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(400,400).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({map:asphalt,color:0xb0b0b0}))
  ground.receiveShadow=true
  scene.add(ground)
  const material=carMaterial(), color=new THREE.Color()
  const level=p.level
  p.models.forEach((m,i)=>{
    const spec=models[m]
    const geometry=(level==='far'?farShape():carShape(spec,level)).geometry()
    triangles[level+':'+spec.name]=geometry.index!.count/3
    const mesh=new THREE.InstancedMesh(geometry,material,1)
    const matrix=new THREE.Matrix4().makeRotationY(p.heading*Math.PI/180)
    if (level==='far') matrix.scale(new THREE.Vector3(spec.L/farSize[0],spec.H/farSize[1],spec.W/farSize[2]))
    matrix.setPosition(0,0,(i-(p.models.length-1)/2)*p.gap)
    mesh.setMatrixAt(0,matrix)
    mesh.setColorAt(0,color.setHex(p.paints[i%p.paints.length]))
    mesh.castShadow=true
    mesh.receiveShadow=true
    mesh.frustumCulled=false
    scene.add(mesh)
  })
  await compact(scene)
  view.width=p.size[0]; view.height=p.size[1]
  renderer.setSize(p.size[0],p.size[1],false)
  camera.fov=p.fov
  camera.aspect=p.size[0]/p.size[1]
  camera.updateProjectionMatrix()
  const az=p.az*Math.PI/180, el=p.el*Math.PI/180
  camera.position.set(p.target[0]+p.d*Math.cos(el)*Math.cos(az),p.target[1]+p.d*Math.sin(el),p.target[2]+p.d*Math.cos(el)*Math.sin(az))
  camera.lookAt(...p.target)
  camera.updateMatrixWorld(true)
  const draw=photograph(renderer,camera,p.phone,clock)
  const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().makeOrthographicCamera?.(-1,1,1,-1,0,1) ?? new THREE.Matrix4())
  light.light(0,0,renderer.shadowMap,performance.now(),undefined)
  renderer.shadowMap.needsUpdate=true
  await draw.compile(scene,scene)
  const levels={cast:()=>{},seen:()=>{}}
  if (new URLSearchParams(location.search).has('raw')) { renderer.shadowMap.needsUpdate=true; renderer.render(scene,camera) }
  else for (let i=0;i<3;i++) { renderer.shadowMap.needsUpdate=true; draw(scene,levels,light.lit) }
  void frustum
  scene.traverse(o=>{ if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).geometry.dispose() } })
}
Object.assign(window,{show,triangles,info:()=>({render:{...renderer.info.render},camera:camera.position.toArray(),programs:renderer.info.programs?.length})})
;(window as unknown as {ready:boolean}).ready=true
