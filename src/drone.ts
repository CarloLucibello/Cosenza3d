import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { skylight } from './foschia.ts'

/** Three times the real size: the camera can then come close without a nearer clipping plane. */
export const scale=3
/** The camera of the drone, in metres of the real one, from the middle of the body. */
export const lens=new THREE.Vector3(0,-.012,-.17)

const shell='#eef1f3', dark='#2a3036', gold='#ffcf54'

// The shaders of the game square the colours of the vertices: see src/compact.ts.
function paint(geometry:THREE.BufferGeometry,colour:string,alpha?:(x:number,z:number)=>number) {
  const {r,g,b}=new THREE.Color(colour), at=geometry.getAttribute('position'), size=alpha?4:3
  const colours=new Float32Array(at.count*size)
  for (let i=0;i<at.count;i++) colours.set([Math.sqrt(r),Math.sqrt(g),Math.sqrt(b),...alpha?[alpha(at.getX(i),at.getZ(i))]:[]],i*size)
  geometry.deleteAttribute('uv')
  return geometry.setAttribute('color',new THREE.BufferAttribute(colours,size))
}

/** A box with half sides `a`, `b`, `c` and soft edges. */
function pebble(a:number,b:number,c:number,x=0,y=0,z=0) {
  const geometry=new THREE.SphereGeometry(1,28,18), at=geometry.getAttribute('position')
  const soft=(v:number,power:number)=>Math.sign(v)*Math.abs(v)**power
  for (let i=0;i<at.count;i++) at.setXYZ(i,a*soft(at.getX(i),.62),b*soft(at.getY(i),.72),c*soft(at.getZ(i),.62))
  geometry.computeVertexNormals()
  return geometry.translate(x,y,z)
}

function rod(from:THREE.Vector3,to:THREE.Vector3,wide:number,narrow:number) {
  const along=to.clone().sub(from), geometry=new THREE.CylinderGeometry(narrow,wide,along.length(),10)
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),along.normalize()))
  return geometry.translate(...from.clone().add(to).multiplyScalar(.5).toArray())
}

/** A quadcopter that flies towards -z. `spin` turns its propellers by some radians. */
export function quadcopter() {
  const drone=new THREE.Group(), parts:THREE.BufferGeometry[]=[]
  const add=(geometry:THREE.BufferGeometry,colour:string)=>{ parts.push(paint(geometry.index?geometry.toNonIndexed():geometry,colour)) }
  add(pebble(.066,.034,.15),shell)
  add(pebble(.05,.016,.1,0,.027,.012),dark)
  add(pebble(.056,.018,.12,0,-.026,.004),dark)
  add(pebble(.026,.022,.022,0,-.014,-.146),dark)
  // The battery at the back, with its lights.
  add(pebble(.04,.02,.03,0,.004,.132),dark)
  for (const x of [-.018,-.006,.006,.018]) add(new THREE.BoxGeometry(.007,.007,.006).translate(x,.004,.1615),gold)
  const rotors:THREE.Object3D[]=[]
  for (const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
    const hub=new THREE.Vector3(x*.2,.022,z*.175-.005)
    add(rod(new THREE.Vector3(x*.045,.004,z*.09),hub,.017,.011),shell)
    add(new THREE.CylinderGeometry(.021,.019,.034,18).translate(hub.x,hub.y+.004,hub.z),shell)
    add(new THREE.CylinderGeometry(.0165,.0165,.014,18).translate(hub.x,hub.y+.027,hub.z),dark)
    add(rod(hub,new THREE.Vector3(hub.x*1.02,-.07,hub.z),.008,.006),shell)
    // Red on the left and green on the right, as on aircraft.
    add(pebble(.009,.006,.009,hub.x,hub.y-.018,hub.z+.018),x<0?'#ff3b30':'#2fe06b')
    const rotor=new THREE.Object3D()
    rotor.position.set(hub.x,hub.y+.036,hub.z)
    rotor.userData.turn=x*z
    rotors.push(rotor)
    drone.add(rotor)
  }
  const body=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.05}))
  body.name='Drone'
  drone.add(body)
  // A turning propeller is a veil, thicker where the two blades are now.
  const blade=(x:number,z:number)=>{
    const r=Math.hypot(x,z)/.13, along=Math.abs(Math.cos(Math.atan2(z,x)))
    return r<.12?0:.1+.6*along**16+.2*Math.max(0,1-Math.abs(r-.96)/.06)
  }
  const veil=new THREE.Mesh(paint(new THREE.RingGeometry(.012,.13,72,12).rotateX(-Math.PI/2),'#eef3f6',blade),
    new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true}))
  // Unlit, it would shine at night.
  veil.material.color=skylight.value
  for (const rotor of rotors) rotor.add(veil.clone())
  drone.scale.setScalar(scale)
  return Object.assign(drone,{
    spin(angle:number) { for (const rotor of rotors) rotor.rotation.y=rotor.userData.turn*angle },
    dispose() {
      drone.removeFromParent()
      for (const mesh of [body,veil]) { mesh.geometry.dispose(); mesh.material.dispose() }
    }
  })
}
