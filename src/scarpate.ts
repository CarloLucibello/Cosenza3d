import * as THREE from 'three'
import { city, contains } from './areas.ts'
import { geometry, makeBatch, quad, up, type Batch, type Vec } from './buildings.ts'
import { clamp, dist, type Ground, type Network, type Obstacle, type Point } from './geo.ts'
import { weather } from './materials.ts'
import { roadSpans, type roadSurface } from './roadSurface.ts'

type Verge={x:number,z:number,nx:number,nz:number,y:number,axis:number,change:number}
type Streets=ReturnType<typeof roadSurface>
type Section={road:Network['roads'][number],ground:Ground,streets:Streets,free:(x:number,z:number)=>boolean}
const face=(p:Verge,v:number):Point=>[p.x+v*p.nx,p.z+v*p.nz]
const vertex=(p:Verge,v:number,y:number):Vec=>[p.x+v*p.nx,y,p.z+v*p.nz]

/** Continuous stretches of steep bank, away from driveways, buildings and other roads. */
export function verges({road,ground,streets,free}:Section) {
  const [,width]=road, kind=streets.kinds.get(road), runs:Verge[][]=[]
  if (width<4 || kind!=='avenue' && kind!=='single' && kind!=='street') return runs
  const half=width/2
  for (const sign of [-1,1]) {
    let run:Verge[]=[]
    function finish() {
      if (run.length>=6 && dist(face(run[0],0),face(run.at(-1)!,0))>=10) runs.push(run)
      run=[]
    }
    for (const {x,z,dx,dz,length} of roadSpans(road)) {
      const n=Math.ceil(length/2.5)
      for (let j=0;j<=n;j++) {
        const a=x+dx*length*j/n, b=z+dz*length*j/n, nx=-dz*sign, nz=dx*sign
        const u=a+(half+.38)*nx, v=b+(half+.38)*nz
        const y=ground(u,v), change=ground(u+3*nx,v+3*nz)-y
        const prev=run.at(-1), gap=prev?Math.hypot(u-prev.x,v-prev.z):0
        if (prev && gap<.37) continue
        if (prev && (prev.change*change<0 || gap>3.1 || Math.abs(y-prev.y)>.48*gap || prev.nx*nx+prev.nz*nz<.89)) finish()
        if (Math.abs(change)<1.9 || !contains(city,u,v) || !free(u,v) || !free(u+nx,v+nz) ||
            !streets.clear(road,[u,v],1.6,true) || !streets.clear(road,[u+nx,v+nz],1.2,true)) {
          finish()
          continue
        }
        if (run.length && prev && !free((prev.x+u)/2+.2*nx,(prev.z+v)/2+.2*nz)) finish()
        run.push({x:u,z:v,nx,nz,y,axis:ground(a,b),change})
      }
    }
    finish()
  }
  return runs
}

const steel=new THREE.Color(0xa6afb2), dark=new THREE.Color(0x646e73), edge=new THREE.Color(0xc0c7ca)
const concrete=new THREE.Color(0x9e9687), lip=new THREE.Color(0xbab2a4), joint=new THREE.Color(0x706961)

function rail(out:Batch,p:Verge,q:Verge,y:number,h:number,last:boolean) {
  const normal:Vec=[-p.nx,0,-p.nz]
  const profile=[[0,.37],[.065,.31],[0,.24],[.065,.16],[0,.08],[.045,.02],[.13,0]]
  for (let i=1;i<profile.length;i++) {
    const [a,u]=profile[i-1],[b,v]=profile[i]
    quad(out,vertex(p,a,y-u),vertex(q,a,h-u),vertex(q,b,h-v),vertex(p,b,y-v),i===6?edge:i%2?dark:steel,normal)
  }
  function post(s:Verge,t:number) {
    const base=Math.min(t-.89,s.y)-.32
    const a={...s,x:s.x-.052*s.nz,z:s.z+.052*s.nx}, b={...s,x:s.x+.052*s.nz,z:s.z-.052*s.nx}
    quad(out,vertex(a,.08,base),vertex(b,.08,base),vertex(b,.08,t-.08),vertex(a,.08,t-.08),dark,normal)
    quad(out,vertex(s,.08,base),vertex(s,.2,base),vertex(s,.2,t-.08),vertex(s,.08,t-.08),steel,[s.nz,0,-s.nx])
  }
  post(p,y)
  if (last) post(q,h)
}

function retaining(out:Batch,p:Verge,q:Verge,y:number,h:number,first:boolean,last:boolean) {
  const normal:Vec=[-p.nx,0,-p.nz]
  function band(a:number,b:number,top:number,bottom:number,color:THREE.Color) {
    quad(out,vertex(p,a,y-top),vertex(q,a,h-top),vertex(q,b,h-bottom),vertex(p,b,y-bottom),color,normal)
  }
  quad(out,vertex(p,0,p.y-.8),vertex(q,0,q.y-.8),vertex(q,0,h-.13),vertex(p,0,y-.13),concrete,normal)
  band(0,-.04,.13,.09,joint)
  band(-.04,-.04,.09,0,lip)
  quad(out,vertex(p,-.04,y),vertex(q,-.04,h),vertex(q,.53,h),vertex(p,.53,y),lip,up)
  band(.53,.53,0,.09,lip)
  band(.53,.49,.09,.13,joint)
  quad(out,vertex(p,.49,p.y-.8),vertex(q,.49,q.y-.8),vertex(q,.49,h-.13),vertex(p,.49,y-.13),concrete,normal)
  function end(s:Verge,t:number) {
    quad(out,vertex(s,0,t-.13),vertex(s,.49,t-.13),vertex(s,.49,s.y-.8),vertex(s,0,s.y-.8),concrete,[s.nz,0,-s.nx])
    quad(out,vertex(s,-.04,t),vertex(s,.53,t),vertex(s,.49,t-.13),vertex(s,0,t-.13),lip,[s.nz,0,-s.nx])
  }
  if (first) end(p,y)
  if (last) end(q,h)
}

export function banksAlongRoads(scene:THREE.Scene,roads:Network['roads'],options:Omit<Section,'road'>,mobile:boolean) {
  const batches=new Map<number,Batch>(), obstacles:Obstacle[]=[]
  for (const road of roads) for (const run of verges({road,...options})) {
    const wall=run[0].change>0
    // At a drop the coarse grid can put the shoulder well below the road. Support the rail on a plinth.
    const plinth=!wall && run.some(p=>p.axis-p.y>.45)
    const levels=run.map(p=>wall?p.y+clamp(.42*p.change,.7,1.6):Math.max(p.y,p.axis-.18)+.9)
    const crest=levels.map((y,i)=>((levels[i-1]??y)+2*y+(levels[i+1]??y))/4)
    for (let i=1;i<run.length;i++) {
      const p=run[i-1],q=run[i],last=i===run.length-1
      const key=Math.floor(p.x/250)+32*Math.floor(p.z/250)
      if (!batches.has(key)) batches.set(key,makeBatch())
      const out=batches.get(key)!
      if (wall || plinth) {
        const offset=wall?0:.78
        retaining(out,p,q,crest[i-1]-offset,crest[i]-offset,i===1,last)
      }
      if (!wall) rail(out,p,q,crest[i-1],crest[i],last)
      const width=(wall || plinth) ? .53 : .2
      obstacles.push({ring:[face(p,-.04),face(q,-.04),face(q,width),face(p,width)],top:Math.max(crest[i-1],crest[i])})
    }
  }
  const material=weather(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),'bank')
  for (const batch of batches.values()) {
    const geo=geometry([batch]), mesh=new THREE.Mesh(geo,material)
    geo.computeBoundingBox()
    mesh.name='Scarpate stradali'
    mesh.userData={zone:geo.boundingBox,range:mobile?115:240}
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(mesh)
  }
  return obstacles
}
