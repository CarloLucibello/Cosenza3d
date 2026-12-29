import * as THREE from 'three'
import { cityTile } from './areas.ts'
import { pavingBounds } from './piazzali.ts'
import { forecourts, stadiCourt } from './roadShader.ts'
import type { Ground, Point } from './geo.ts'

// One bit per square metre of `cityTile`, rows from north to south.
const west=cityTile.x-cityTile.width/2, north=cityTile.z-cityTile.depth/2, columns=Math.ceil(cityTile.width/8)*8, rows=Math.ceil(cityTile.depth)
/** What stands on the ground without being a floor of its own. */
const others=/^(Prospetti|Facciate|Tetti|Terrazze|Dettagli|Rilievi|Gronde|Ringhiere|Pluviali|Condizionatori|Vasi|Stendini|Tende|Parabole|Marciapiedi|Fiumi|Argini|Sassi|Ponti|Auto|Arredo|Ombre|Lampioni)/

/** Tells where a floor made by hand, like a square or a running track, lies over the terrain. */
export const coverReader=(bits:Uint8Array)=>(x:number,z:number)=>{
  const i=Math.floor(x-west), j=Math.floor(z-north)
  return i>=0 && j>=0 && i<columns && j<rows && (bits[(j*columns+i)>>3]>>(i&7)&1)===1
}

/** The floors made by hand in a scene that does not have its terrain yet: the faces that look up, up to a step from the ground. */
export function coveredGround(scene:THREE.Object3D,ground:Ground,afterSelection?:(()=>void)[]) {
  const bits=new Uint8Array(columns*rows/8), p=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()], side=new THREE.Vector3(), up=new THREE.Vector3()
  scene.updateMatrixWorld(true)
  const visit=(o:THREE.Object3D)=>{
    if (others.test(o.name)) return
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) {
      const position=o.geometry.getAttribute('position'), index=o.geometry.index, count=index?.count ?? position.count
      for (let n=0;n+2<count;n+=3) {
        p.forEach((v,k)=>v.fromBufferAttribute(position,index?index.getX(n+k):n+k).applyMatrix4(o.matrixWorld))
        const [a,b,c]=p
        up.subVectors(b,a).cross(side.subVectors(c,a))
        if (Math.abs(up.y)<.9*up.length() || up.y===0) continue
        const y=(a.y+b.y+c.y)/3-ground((a.x+b.x+c.x)/3,(a.z+b.z+c.z)/3)
        if (y<-.15 || y>.8) continue
        const area=(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
        for (let j=Math.max(0,Math.floor(Math.min(a.z,b.z,c.z)-north));j<=Math.min(rows-1,Math.max(a.z,b.z,c.z)-north);j++) {
          for (let i=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x)-west));i<=Math.min(columns-1,Math.max(a.x,b.x,c.x)-west);i++) {
            const x=west+i+.5, z=north+j+.5
            const u=((x-a.x)*(c.z-a.z)-(z-a.z)*(c.x-a.x))/area, v=((b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x))/area
            if (u>=0 && v>=0 && u+v<=1) bits[(j*columns+i)>>3]|=1<<(i&7)
          }
        }
      }
    }
    for (const child of o.children) {
      if (afterSelection && child.userData.extraPaving) afterSelection.push(()=>visit(child))
      else visit(child)
    }
  }
  visit(scene)
  // Keep the original mask for the seeded tree selection. Later paving must not reshuffle distant trees.
  coverCourts(bits,[stadiCourt])
  return bits
}

export function coverCourts(bits:Uint8Array,courts:Pick<typeof forecourts[number],'origin'|'axis'|'rects'>[]=forecourts) {
  for (const {origin:[x,z],axis:[dx,dz],rects} of courts) {
    for (const [u0,u1,v0,v1] of rects) for (let u=u0;u<u1;u+=.7) for (let v=v0;v<v1;v+=.7) {
      const i=Math.floor(x+dx*u-dz*v-west), j=Math.floor(z+dz*u+dx*v-north)
      bits[(j*columns+i)>>3]|=1<<(i&7)
    }
  }
}

export function coverPolygons(bits:Uint8Array,pieces:{ring:Point[]}[],covered:(x:number,z:number)=>boolean) {
  for (const piece of pieces) {
    const [left,top,right,bottom]=pavingBounds(piece)
    for (let j=Math.max(0,Math.floor(top-north));j<rows && north+j<bottom;j++) {
      for (let i=Math.max(0,Math.floor(left-west));i<columns && west+i<right;i++) {
        if (covered(west+i+.5,north+j+.5)) bits[(j*columns+i)>>3]|=1<<(i&7)
      }
    }
  }
}

/** The place, height and lens of a photograph: pose is x, y, z, azimuth, pitch. */
export type Camera={pose:number[], size:number[], fov:number, soloConfronto?:boolean}
/** Where a photograph taken from the ground shows that nothing stands: around whoever took it, and for some metres in front of the lens. `radius` is that of what would stand there. */
export function openViews(cameras:Camera[],ground:Ground) {
  const views=cameras.filter(({pose:[x,y,z],soloConfronto})=>!soloConfronto && y-ground(x,z)<8).map(({pose:[x,,z,azimuth],size:[w,h],fov})=>{
    const a=azimuth*Math.PI/180
    return {x,z,dx:Math.sin(a),dz:-Math.cos(a),wide:Math.tan(fov*Math.PI/360)*w/h}
  })
  return (x:number,z:number,ahead:number,around:number,radius=0)=>views.some(v=>{
    const u=x-v.x, w=z-v.z, depth=u*v.dx+w*v.dz, across=Math.abs(w*v.dx-u*v.dz)
    return Math.hypot(u,w)<around || depth>0 && depth<ahead && across<depth*v.wide+1+radius
  })
}
