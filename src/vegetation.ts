import * as THREE from 'three'
import { type Ground, type Network, random } from './geo.ts'

// Kinds as written by scripts/streets.py: height_dm + 1000 * kind (7 = reed, only from the river banks).
// A fourth number, when present, is the crown radius in dm measured on the LiDAR.
export const kinds = { broadleaf:0, pine:1, cypress:2, olive:3, poplar:4, willow:5, shrub:6, reed:7 } as const
const tints: string[][] = [
  ['#46593a','#3f5233','#4f6338','#38492e','#586b3a','#4a5f3c','#5f6a3a','#2f4129'],
  ['#2f4430','#364d34','#2a3d2c'],
  ['#21352a','#293f2e','#1e2f26'],
  ['#76825f','#7f8a66','#6c7a58','#868f6e'],
  ['#76893f','#6d8238','#819547'],
  ['#889a48','#7f9342','#92a44f'],
  ['#52633a','#626b37','#4a5a33','#726f3f'],
  ['#8a9450','#9b9757','#7a8847'],
]
const width = [.4,.34,.09,.5,.13,.4,.8,.28]
// The shader's crown is narrower than its radius parameter for the flame and column shapes.
const fill = [1,1,1.35,1,1.15,.95,1,1.1]
const STRIDE = 10

// A plant is [x, y, z, kind, height, crown radius, seed, r, g, b].
export type Plant = number[]
const pending: Plant[] = []
export function plant(x:number, y:number, z:number, kind:number, dm:number, rand:()=>number, spread=1, crown?:number): Plant {
  const h=dm/10, tint=new THREE.Color(tints[kind][Math.floor(rand()*tints[kind].length)]).multiplyScalar(.82+rand()*.36)
  const guess=h*width[kind]*spread*(.82+rand()*.4)
  const radius=crown===undefined ? guess : crown/10*fill[kind]*spread*(.94+rand()*.12)
  return [x,y,z,kind,h,radius,rand(),tint.r,tint.g,tint.b]
}
// Plants created before vegetation() (river banks) join the same instanced sets.
export function addPlants(list: Plant[]) { pending.push(...list) }

const noise=`float hash31(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){
  vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);
}
`
const common = /* glsl */`
attribute vec3 offset;
attribute vec4 shape;
attribute vec3 tint;
attribute float part;
varying vec4 vTree;
varying vec3 vLocal;
varying vec3 vTint;
${noise}
vec3 treeLocal(vec3 d, float part, vec4 s, out float vert) {
  int k=int(s.x+.5);
  float H=s.y, W=s.z, seed=s.w;
  float b=k==0?.36:k==1?.6:k==2?.04:k==3?.3:k==4?.15:k==5?.24:0.;
  #ifdef FAR
  b=min(b,.2);
  #endif
  if (part<.5) {
    float r=k==1?.03:k==3?.05:k==4||k==2?.012:k==5?.032:k>=6?0.:.026;
    vert=d.y*.25;
    return vec3(d.x,0.,d.z)*r*H*(1.-.5*d.y)+vec3(0.,d.y*H*(b+.5*(1.-b)),0.);
  }
  if (part>1.5 && (k==1 || k==2 || k==7)) { vert=0.; return vec3(0.,H*.6,0.); }
  float amp=k==0?.3:k==1?.22:k==2?.1:k==3?.34:k==4?.12:k==5?.2:k==6?.36:.2;
  float y01=clamp(d.y*.5+.5,0.,1.), f=1., yy=d.y, lo=-1., hi=1.;
  if (k==2) f=pow(1.-y01,.62)*(.5+.5*smoothstep(0.,.4,y01));
  if (k==4) f=pow(1.-y01,.42)*(.62+.38*smoothstep(0.,.3,y01));
  if (k==7) f=pow(1.-y01,.5);
  if (k==5) f=1.12-.3*y01;
  if (k==1) { lo=-.3; hi=.78; yy=d.y>0.?d.y*.78:d.y*.3; }
  if (k>=6) { lo=-.22; hi=1.; yy=d.y>0.?d.y:d.y*.22; }
  #ifdef VFAR
  float fq=1.;
  #elif defined(FAR)
  float fq=1.2;
  #else
  float fq=1.8;
  #endif
  float n=vnoise(d*fq+seed*17.3)-.5, n2=vnoise(d*fq*2.5+seed*5.1)-.5;
  float n3=vnoise(d*7.1+seed*23.9)-.5;
  #ifdef VFAR
  float detailAmp=.2;
  #else
  float detailAmp=.075;
  #endif
  float lump=1.+amp*(n*1.8+n2*.9)+n3*(k==2?.025:detailAmp);
  vec3 p;
  p.xz=d.xz*W*f*lump;
  vert=clamp((yy-lo)/(hi-lo),0.,1.);
  p.y=H*(b+(1.-b)*vert)+n2*amp*(1.-b)*H*.25;
  return p;
}
vec3 treeRotate(vec3 p, float seed) {
  float a=seed*6.2831853, c=cos(a), s=sin(a);
  return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);
}
`

type Lod = 'near'|'mid'|'far'

function shaders(material: THREE.Material, depth: boolean, branches?: THREE.Texture) {
  material.onBeforeCompile = shader => {
    if (branches) shader.uniforms.foliageMask={value:branches}
    const leafVaryings=branches?'varying vec2 vMaskUv; varying float vMaskPart;':''
    const uv=branches?'vMaskUv=foliageUv; vMaskPart=part;':''
    const place = 'float tv; vec3 treeP=treeLocal(position,part,shape,tv);'
    const vertex='vec3 transformed=treeRotate(treeP,shape.w)+offset;'+uv
    shader.vertexShader = shader.vertexShader.replace('#include <common>','#include <common>\n'+common+'attribute vec2 foliageUv;'+leafVaryings)
    if (branches) shader.fragmentShader='uniform sampler2D foliageMask;'+leafVaryings+'\n'+shader.fragmentShader
      .replace('#include <alphamap_fragment>',`
        if (vMaskPart>1.5) {
          vec4 leaf=texture2D(foliageMask,vMaskUv);
          diffuseColor*=vec4(leaf.rgb*2.85,leaf.a);
        }`)
    if (depth) {
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',place+vertex)
    } else {
      shader.vertexShader = shader.vertexShader
        .replace('#include <beginnormal_vertex>',place+`
          int tk=int(shape.x+.5);
          vec3 objectNormal=treeRotate(normalize(normal+vec3(0.,part<.5?0.:(tk==2||tk==4?.1:.42),0.)),shape.w);`)
        .replace('#include <begin_vertex>',vertex+'vTree=vec4(tv,shape.w,part,shape.x); vLocal=treeP; vTint=tint;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>',`#include <common>
          varying vec4 vTree;
          varying vec3 vLocal;
          varying vec3 vTint;
          ${noise}`)
        .replace('#include <color_fragment>',`
          float tdist=length(vViewPosition);
          float tnear=${branches ? '1.-smoothstep(50.,190.,tdist)' : '0.'};
          if (vTree.z<.5) diffuseColor.rgb=vec3(.11,.085,.065)*(.75+.5*vTree.x);
          else {
            float vert=clamp(vTree.x,0.,1.), seed=vTree.y; // multisampling can extrapolate below zero
            float c=vnoise(vLocal*.48+seed*3.), seam=vnoise(vLocal*1.35+seed*7.);
            c=mix(c,seam,.42);
            float ao=mix(.5,1.08,pow(vert,.65));
            float s=ao*(.48+1.14*c)*(.74+.52*seam);
            vec3 warm=vec3(1.05,1.01,.86), cool=vec3(.78,.9,.92);
            diffuseColor.rgb*=vTint*s*mix(cool,warm,smoothstep(.3,.85,vert*.5+c*.6));
            ${branches ? `
            // Leaf clusters: light tips, dark gaps, and a frayed outline.
            float tleaf=1.-smoothstep(70.,520.,tdist);
            if (tdist<520.) {
              float leaves=vnoise(vLocal*2.8+seed*11.)*.56+vnoise(vLocal*6.7+seed*2.)*.44;
              float clump=smoothstep(.28,.7,leaves);
              float sun=vnoise(vLocal*.65+seed*19.);
              diffuseColor.rgb*=mix(1.,.4+.8*clump,tleaf);
              diffuseColor.rgb*=1.+tleaf*(sun-.5)*.24;
              if (tdist<240. && vTree.z<1.5) {
                vec2 patchUv=(vLocal.xz+vLocal.y*vec2(.73,.88))*.37+seed;
                vec4 leaf=texture2D(foliageMask,patchUv);
                diffuseColor.rgb*=mix(1.,.72+leaf.g*leaf.a*2.7,tnear);
                float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
                float ragged=smoothstep(.22,.9,rim)*(1.-smoothstep(90.,240.,tdist));
                float edgeNoise=vnoise(vLocal*4.9+seed*13.);
                if (leaves<.18+ragged*(.22+edgeNoise*.42) && ragged>.0) discard;
              }
            }
            ` : `
            float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
            if (seam<.34*smoothstep(.35,.8,rim)) discard;
            `}
          }`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          ${branches ? `if (vTree.z>.5 && tnear>.001) {
            vec3 q=vLocal*1.1+vTree.y*7., q2=vLocal*4.4+vTree.y*3.;
            normal=normalize(normal+(vec3(vnoise(q),vnoise(q+17.1),vnoise(q+31.7))-.5)*1.1*tnear
              +(vec3(vnoise(q2),vnoise(q2+17.1),vnoise(q2+31.7))-.5)*1.5*(1.-smoothstep(30.,110.,length(vViewPosition))));
          }` : ''}`)
    }
  }
  material.customProgramCacheKey = () => (depth?'d':'l')+(branches?'1':'0')
}

function crownGeometry(level: number) {
  // Indexed icosphere: 12 / 42 vertices for detail 0 / 1.
  const t=(1+Math.sqrt(5))/2
  const pos=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]]
  let faces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
    [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]
  for (let l=0;l<level;l++) {
    const cache=new Map<string,number>(), next:number[][]=[]
    const mid=(a:number,b:number)=>{
      const key=a<b?a+'_'+b:b+'_'+a
      if (!cache.has(key)) {
        cache.set(key,pos.length)
        pos.push(pos[a].map((v,i)=>(v+pos[b][i])/2))
      }
      return cache.get(key)!
    }
    for (const [a,b,c] of faces) {
      const ab=mid(a,b), bc=mid(b,c), ca=mid(c,a)
      next.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca])
    }
    faces=next
  }
  return { pos, faces }
}

const lobes = [[0,0,0,.8,1],[.56,.1,.12,.5],[-.52,.12,.36,.5],[.12,.18,-.6,.5],[-.12,.64,.08,.46],[.3,-.22,.5,.4],[-.42,-.12,-.42,.42]]
const octahedron = { pos:[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],
  faces:[[0,2,4],[4,2,1],[1,2,5],[5,2,0],[4,3,0],[1,3,4],[5,3,1],[0,3,5]] }

function template(lod: Lod, detail: number) {
  const position:number[]=[], normal:number[]=[], uv:number[]=[], part:number[]=[], index:number[]=[]
  const shapes=lod==='near'?lobes:[[0,0,0,1,0]]
  for (const [cx,cy,cz,r,level] of shapes) {
    const {pos,faces}=detail<0 ? octahedron : crownGeometry(lod==='near'?(level??0):detail)
    const base=position.length/3
    for (const p of pos) {
      const l=Math.hypot(...p), u=[p[0]/l,p[1]/l,p[2]/l]
      const q=[cx+u[0]*r,cy+u[1]*r,cz+u[2]*r], m=Math.hypot(...q)||1
      position.push(...q)
      uv.push(0,0)
      // Lobe and crown directions are mixed so the lobes read as one crown.
      const nx=u[0]*.55+q[0]/m*.45, ny=u[1]*.55+q[1]/m*.45, nz=u[2]*.55+q[2]/m*.45, nl=Math.hypot(nx,ny,nz)
      normal.push(nx/nl,ny/nl,nz/nl); part.push(1)
    }
    for (const f of faces) index.push(f[0]+base,f[1]+base,f[2]+base)
  }
  if (lod!=='far') {
    const rand=random(lod==='near'?827:detail<1?431:973), sprigs=lod==='near'?42:detail<1?9:16
    for (let i=0;i<sprigs;i++) {
      const a=rand()*Math.PI*2, y=(rand()-.49)*1.68, r=.86*Math.sqrt(1-y*y)
      const center=[Math.cos(a)*r,y,Math.sin(a)*r]
      const out=new THREE.Vector3(...center).normalize()
      let tangent=new THREE.Vector3().crossVectors(out,new THREE.Vector3(0,1,0))
      if (tangent.lengthSq()<.01) tangent.set(1,0,0)
      tangent.normalize()
      const bitangent=new THREE.Vector3().crossVectors(out,tangent).normalize()
      const tile=Math.floor(rand()*4), tx=tile%2, ty=Math.floor(tile/2)
      const base=position.length/3, width=.21+rand()*.1, height=.24+rand()*.11
      for (let plane=0;plane<2;plane++) {
        const angle=plane*Math.PI*.56+rand()*.35, u=tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(bitangent,Math.sin(angle))
        const v=new THREE.Vector3().crossVectors(out,u).addScaledVector(out,plane===0?.85:-1.6).normalize()
        const c=new THREE.Vector3(...center)
        const corners=[c.clone().addScaledVector(u,-width).addScaledVector(v,-height),c.clone().addScaledVector(u,width).addScaledVector(v,-height),
          c.clone().addScaledVector(u,width).addScaledVector(v,height),c.clone().addScaledVector(u,-width).addScaledVector(v,height)]
        for (const [j,p] of corners.entries()) {
          position.push(p.x,p.y,p.z); normal.push(out.x,out.y,out.z); part.push(2)
          const lx=j===1||j===2?1:0, ly=j>=2?1:0
          uv.push((tx+.02+lx*.96)/2,(ty+.02+ly*.96)/2)
        }
        index.push(base+4*plane,base+4*plane+1,base+4*plane+2,base+4*plane,base+4*plane+2,base+4*plane+3)
      }
    }
  }
  const base=position.length/3
  const push=(x:number,y:number,z:number,nx:number,nz:number)=>{ position.push(x,y,z); normal.push(nx,0,nz); uv.push(.125,.125); part.push(0) }
  if (lod==='near') {
    for (const y of [0,1]) for (let i=0;i<4;i++) {
      const a=i*Math.PI/2+Math.PI/4
      push(Math.cos(a),y,Math.sin(a),Math.cos(a),Math.sin(a))
    }
    for (let i=0;i<4;i++) {
      const j=(i+1)%4
      index.push(base+i,base+j,base+4+i,base+j,base+4+j,base+4+i)
    }
  } else if (lod==='mid') {
    for (const a of [0,Math.PI/2]) for (const y of [0,1]) for (const s of [-1,1]) push(Math.cos(a)*s,y,Math.sin(a)*s,Math.cos(a)*s,Math.sin(a)*s)
    for (const o of [0,4]) index.push(base+o,base+o+1,base+o+3,base+o,base+o+3,base+o+2)
  }
  const g=new THREE.InstancedBufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3))
  g.setAttribute('foliageUv',new THREE.Float32BufferAttribute(uv,2))
  g.setAttribute('part',new THREE.Float32BufferAttribute(part,1))
  g.setIndex(index)
  return g
}

function instances(lod: Lod, capacity: number, detail: number, branches?:THREE.Texture) {
  const geometry=template(lod,detail)
  const buffer=new THREE.InstancedInterleavedBuffer(new Float32Array(capacity*STRIDE),STRIDE)
  buffer.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('offset',new THREE.InterleavedBufferAttribute(buffer,3,0))
  geometry.setAttribute('shape',new THREE.InterleavedBufferAttribute(buffer,4,3))
  geometry.setAttribute('tint',new THREE.InterleavedBufferAttribute(buffer,3,7))
  geometry.instanceCount=0
  const defines=lod==='far'?{FAR:1,VFAR:1}:lod==='mid'&&detail<1?{FAR:1}:undefined
  const material=new THREE.MeshLambertMaterial()
  const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide})
  if (branches) for (const m of [material,depth]) { m.alphaTest=.31; m.side=THREE.DoubleSide }
  if (defines) for (const m of [material,depth]) Object.assign(m,{defines})
  shaders(material,false,branches)
  shaders(depth,true,branches)
  const mesh=new THREE.Mesh(geometry,material)
  mesh.customDepthMaterial=depth
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=false
  return { mesh, buffer, geometry, array:buffer.array as Float32Array, count:0, capacity }
}

/** The plants of the city: those of `trees` and of the river banks, except where they would grow into an obstacle. */
export function forest(trees: Network['trees'], ground: Ground, mobile: boolean, obstacle: Ground): Plant[] {
  const rand=random(6631)
  const all: Plant[]=[...pending]
  pending.length=0
  for (const [x,z,v,crown] of trees) {
    const kind=Math.floor(v/1000)
    if (Math.abs(x+88)<12 && Math.abs(z-284)<26) continue // approach to the castle gate
    if (mobile && (kind===kinds.shrub || rand()<(Math.max(Math.abs(x),Math.abs(z))>470?.6:.45))) continue
    const tree=plant(x,ground(x,z)-.1,z,kind,v%1000,rand,mobile?1.22:1,crown)
    const r=tree[5]*.73
    if (obstacle(x,z)>-Infinity || obstacle(x-r,z)>-Infinity || obstacle(x+r,z)>-Infinity ||
        obstacle(x,z-r)>-Infinity || obstacle(x,z+r)>-Infinity) continue
    all.push(tree)
  }
  return all
}
/** Plants with a trunk, which stop whoever walks. */
export const trunks=(plants:Plant[])=>plants.filter(p=>p[3]<kinds.shrub)

/** Draws the plants of forest(), written one after the other in `data`. */
export function vegetation(scene: THREE.Scene, data: Float32Array, mobile: boolean, branches: THREE.Texture) {
  branches.wrapS=branches.wrapT=THREE.RepeatWrapping
  const n=data.length/STRIDE
  const nearRange=mobile?0:230, midRange=mobile?330:480, farRange=mobile?1100:1500
  const sets={ near:instances('near',mobile?1:4200,0,branches), mid:instances('mid',n,mobile?0:1,branches), far:instances('far',n,mobile?-1:0) }
  const group=new THREE.Group()
  group.name='Alberi'
  group.userData.sets=sets
  for (const s of Object.values(sets)) group.add(s.mesh)
  scene.add(group)

  const frustum=new THREE.Frustum(), view=new THREE.Matrix4()
  const position=new THREE.Vector3(Infinity,0,0), look=new THREE.Vector3(), lastLook=new THREE.Vector3(), eye=new THREE.Vector3()
  let lastLens=0, first=true, settle=false
  const turn=Math.cos((mobile?3:1.4)*Math.PI/180), step=mobile?9:4, slack=mobile?.05:.025
  function update(camera: THREE.Camera) {
    const e=camera.projectionMatrix.elements, lens=e[0]+e[5]*7.3
    camera.getWorldDirection(look)
    const {x:cx,y:cy,z:cz}=camera.getWorldPosition(eye)
    if (!first && !settle && lens===lastLens && look.dot(lastLook)>turn && (cx-position.x)**2+(cy-position.y)**2+(cz-position.z)**2<step*step) return
    position.set(cx,cy,cz); lastLook.copy(look); lastLens=lens
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const pl=frustum.planes.map(p=>[p.normal.x,p.normal.y,p.normal.z,p.constant])
    for (const s of Object.values(sets)) s.count=0
    for (let i=0;i<n;i++) {
      const o=i*STRIDE, x=data[o], y=data[o+1], z=data[o+2]
      const dx=x-cx, dy=y-cy, dz=z-cz, d=Math.sqrt(dx*dx+dy*dy+dz*dz)
      if (d>farRange+350*data[o+6]) continue
      let target=sets.far
      if (!first) {
        const r=Math.max(data[o+4],data[o+5])+3+d*slack
        let visible=true
        for (let k=0;k<6;k++) {
          const q=pl[k]
          if (q[0]*x+q[1]*(y+data[o+4]*.5)+q[2]*z+q[3]<-r) { visible=false; break }
        }
        if (!visible) continue
        target=d<nearRange && sets.near.count<sets.near.capacity ? sets.near : d<midRange ? sets.mid : sets.far
      }
      const dst=target.count++*STRIDE, out=target.array
      for (let k=0;k<STRIDE;k++) out[dst+k]=data[o+k]
    }
    settle=first
    first=false
    for (const s of Object.values(sets)) {
      s.geometry.instanceCount=s.count
      s.buffer.clearUpdateRanges()
      s.buffer.addUpdateRange(0,Math.max(1,s.count)*STRIDE)
      s.buffer.needsUpdate=true
    }
  }
  const previous=scene.onBeforeRender
  scene.onBeforeRender=function (...args) {
    previous.apply(this,args)
    // Trees outside the view must still cast their shadow when the static map is redrawn.
    if (args[0].shadowMap.needsUpdate) first=true
    update(args[2])
  }
}
