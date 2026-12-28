import * as THREE from 'three'

/**
 * The matrices of a mesh of instances written as a pose: position in centimetres, rotation in 1/2048 radian, scale in 1/4096. Nine numbers
 * that gzip finds easy, against sixteen floats. Only for matrices that are a rotation and a scale; `null` when one is not.
 */
const turn=2048, grow=4096, steps=9
const euler=new THREE.Euler(), quaternion=new THREE.Quaternion(), rotation=new THREE.Matrix4(), position=new THREE.Vector3(), scaling=new THREE.Vector3()
const matrix=new THREE.Matrix4()

export function packPoses(array:ArrayLike<number>,count:number):Int32Array|null {
  const out=new Int32Array(steps*count), back=new THREE.Matrix4()
  for (let i=0;i<count;i++) {
    matrix.fromArray(array as number[],16*i)
    matrix.decompose(position,quaternion,scaling)
    euler.setFromQuaternion(quaternion,'YXZ')
    const row=[Math.round(position.x*100),Math.round(position.y*100),Math.round(position.z*100),
      Math.round(euler.y*turn),Math.round(euler.x*turn),Math.round(euler.z*turn),
      Math.round(scaling.x*grow),Math.round(scaling.y*grow),Math.round(scaling.z*grow)]
    out.set(row,steps*i)
    // The pose must give the matrix back, to a millimetre in position and to the fourth decimal in the rest.
    unpack(out,i,back)
    for (let k=0;k<16;k++) if (Math.abs(back.elements[k]-array[16*i+k])>(k>11?.006:.0006)) return null
  }
  return out
}

function unpack(numbers:Int32Array,i:number,target:THREE.Matrix4) {
  const n=steps*i
  position.set(numbers[n]/100,numbers[n+1]/100,numbers[n+2]/100)
  euler.set(numbers[n+4]/turn,numbers[n+3]/turn,numbers[n+5]/turn,'YXZ')
  scaling.set(numbers[n+6]/grow,numbers[n+7]/grow,numbers[n+8]/grow)
  return target.compose(position,quaternion.setFromEuler(euler),scaling)
}

/** The matrices of `count` poses, as the 16 floats of each that an instanced mesh wants. */
export function unpackPoses(numbers:Int32Array,count:number) {
  const out=new Float32Array(16*count)
  for (let i=0;i<count;i++) unpack(numbers,i,matrix).toArray(out,16*i)
  return out
}
