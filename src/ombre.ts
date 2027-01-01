import * as THREE from 'three'
import type { Levels } from './blocchi/flusso.ts'

/** The shadow maps of src/daylight.ts. `due` asks for a new wide one, `busy` says that one is being drawn and the light must not move. */
export type Shade={
  wide:THREE.DirectionalLightShadow, close:THREE.DirectionalLightShadow
  follow:(eye:THREE.Vector3,rise:number,redrawn:boolean)=>boolean
  due:boolean, busy:boolean
}

/**
 * The map is a depth texture that the GPU compares and blends by itself. Four reads give the same weights as the sixteen
 * of PCFSoftShadowMap: along each axis the four texels around a point count 1-f, 1, 1 and f.
 */
export function compareInHardware() {
  const chunks=THREE.ShaderChunk, plain='uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];'
  if (chunks.shadowmap_pars_fragment.includes('comparedShadow')) return
  if (!chunks.shadowmap_pars_fragment.includes(plain)) throw new Error('Ombre · versione di Three.js diversa da quella attesa')
  chunks.shadowmap_pars_fragment=chunks.shadowmap_pars_fragment.replace(plain,`uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
    float comparedShadow(sampler2DShadow map,vec2 size,float intensity,float bias,float radius,vec4 coord) {
      vec3 at=coord.xyz/coord.w;
      at.z+=bias;
      // Written so that it also leaves out what is not a number: the water has no normals.
      if (!(at.x>=0. && at.y>=0. && at.x<=1. && at.y<=1. && at.z<=1.)) return 1.;
      vec2 p=at.xy*size+.5, f=fract(p), base=p-f-.5, a=2.-f, b=1.+f;
      vec4 taps=vec4(base-1.+1./a,base+1.+f/b)/size.xyxy;
      float lit=a.x*a.y*texture(map,vec3(taps.xy,at.z))+b.x*a.y*texture(map,vec3(taps.zy,at.z))
        +a.x*b.y*texture(map,vec3(taps.xw,at.z))+b.x*b.y*texture(map,vec3(taps.zw,at.z));
      return mix(1.,lit/9.,intensity);
    }`)
  // The lights go on calling the function of Three.js.
  chunks.shadowmap_pars_fragment+='\n#define getShadow comparedShadow\n'
}

/**
 * The only colour written goes unread: one byte, which maps of the same size can share as `colour`. Phones keep sixteen bits of depth, steps of
 * three centimetres in the wide map.
 */
function depthMap(size:number,mobile:boolean,colour?:THREE.Texture) {
  const depth=new THREE.DepthTexture(size,size,mobile?THREE.UnsignedShortType:THREE.UnsignedIntType)
  depth.compareFunction=THREE.LessEqualCompare
  depth.minFilter=depth.magFilter=THREE.LinearFilter
  const target=new THREE.WebGLRenderTarget(size,size,{format:THREE.RedFormat,depthTexture:depth})
  if (colour) target.texture=colour
  return target
}

const weight=(mesh:THREE.Mesh)=>{
  const {index,attributes}=mesh.geometry
  return (index?.count??attributes.position.count)/3*(mesh instanceof THREE.InstancedMesh?mesh.count:1)
}

/**
 * Draws the shadow maps. The casters go on a stage of their own, so that the city is not traversed again for each map. Phones spread a
 * new wide map over some frames, beside the one in use, which stays until the other is complete.
 */
export function shadows(renderer:THREE.WebGLRenderer,mobile:boolean) {
  const stage=new THREE.Scene(), nowhere=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false})
  stage.matrixWorldAutoUpdate=false
  // The stage is drawn from where nothing of it shows: its materials would need programs of their own, for its single light.
  const away=new THREE.PerspectiveCamera(1,1,1,2)
  away.position.y=1e6
  /** Lends its place to the plants, which choose what casts. */
  const blind=new THREE.PerspectiveCamera(1,1,.01,.02)
  const targets=new Map<THREE.DirectionalLightShadow,THREE.WebGLRenderTarget>()
  let queue:(THREE.Mesh[]|'plants')[]=[], spare:THREE.WebGLRenderTarget|undefined, fresh=true
  const shown=new THREE.Matrix4()

  function put(scene:THREE.Scene,shadow:THREE.DirectionalLightShadow,casters:THREE.Mesh[],plants:boolean,first=true) {
    const light=scene.children.find(o=>(o as THREE.DirectionalLight).isDirectionalLight && (o as THREE.DirectionalLight).shadow===shadow)!
    const trees=plants?scene.getObjectByName('Alberi')?.children??[]:[]
    for (const mesh of casters) mesh.visible=true
    for (const mesh of trees) mesh.frustumCulled=true
    stage.children=[light,...casters,...trees]
    stage.onBeforeRender=(renderer,_stage,_away,...rest)=>{ if (plants) scene.onBeforeRender(renderer,scene,blind,...rest) }
    const target=renderer.getRenderTarget(), {clear}=renderer
    renderer.setRenderTarget(nowhere)
    // The map keeps what the earlier frames have drawn.
    if (!first) renderer.clear=()=>{}
    renderer.shadowMap.needsUpdate=shadow.needsUpdate=true
    renderer.render(stage,away)
    renderer.clear=clear
    for (const mesh of trees) mesh.frustumCulled=false
    renderer.setRenderTarget(target)
    stage.children=[]
  }

  /** `map` is the target while it is drawn, and the depth texture for the shaders that read it. */
  function into(scene:THREE.Scene,shadow:THREE.DirectionalLightShadow,target:THREE.WebGLRenderTarget|undefined,casters:THREE.Mesh[],plants:boolean,first=true) {
    target??=depthMap(shadow.mapSize.x,mobile,targets.get(shadow)?.texture)
    shadow.map=target
    put(scene,shadow,casters,plants,first)
    read(shadow,target)
    return target
  }
  function read(shadow:THREE.DirectionalLightShadow,target:THREE.WebGLRenderTarget) {
    targets.set(shadow,target)
    shadow.map={texture:target.depthTexture} as unknown as THREE.WebGLRenderTarget
  }

  function share(casters:THREE.Mesh[]) {
    const total=casters.reduce((n,mesh)=>n+weight(mesh),0), most=Math.max(50000,total/6)
    const lots:THREE.Mesh[][]=[[]]
    let load=0
    for (const mesh of casters) {
      if (load>=most || lots[0].length>=32) { lots.unshift([]); load=0 }
      lots[0].push(mesh)
      load+=weight(mesh)
    }
    return lots
  }

  return (scene:THREE.Scene,levels:Levels,shade:Shade,eye:THREE.Vector3,rise:number)=>{
    const {wide,close,follow}=shade, all=renderer.shadowMap.needsUpdate || shade.due && !mobile
    renderer.shadowMap.needsUpdate=false
    blind.position.copy(eye)
    // A shader that compares needs a depth texture, even where the sharp map is off.
    if (!targets.size) for (const shadow of [wide,close]) {
      const target=depthMap(shadow.mapSize.x,mobile)
      renderer.initRenderTarget(target)
      read(shadow,target)
    }
    if (all) {
      into(scene,wide,targets.get(wide),levels.cast(wide.getFrustum()),true)
      shown.copy(wide.matrix)
      queue=[]
      shade.due=false
    }
    const arrived=levels.touched(close.getFrustum())
    if (follow(eye,rise,all || arrived)) into(scene,close,targets.get(close),levels.cast(close.getFrustum(),true),true)
    else if (mobile && !all) {
      if (shade.due && !queue.length) {
        queue=[...share(levels.cast(wide.getFrustum())),'plants']
        shade.due=false
        fresh=true
      }
      const lot=queue.pop()
      if (lot) {
        const front=targets.get(wide)!
        // A block may have been dropped since the list was made.
        spare=into(scene,wide,spare,lot==='plants'?[]:lot.filter(mesh=>mesh.parent),lot==='plants',fresh)
        fresh=false
        if (queue.length) read(wide,front)
        else {
          spare=front
          shown.copy(wide.matrix)
        }
      }
    }
    // The light may already be aimed for the next map.
    if (mobile) wide.matrix.copy(shown)
    shade.busy=queue.length>0
    renderer.shadowMap.needsUpdate=false
  }
}
