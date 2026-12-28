import * as THREE from 'three'
import type { Levels } from './blocchi/flusso.ts'
import { contains, corso, oldTown, west } from './areas.ts'
import { sunAt } from './sun.ts'
import { uniform } from './ricette.ts'

const direction=new THREE.Vector3()
// Extinction of red, green and blue for one more atmosphere along the ray, and the path at 45°.
const extinction=[.1,.16,.28], reference=1.41

/** A second shadow map around the camera, sharper than the one of the district: inside it, it takes its place. */
function sharpen() {
  const chunks=THREE.ShaderChunk, plain='getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )'
  if (!chunks.lights_fragment_begin.includes(plain)) throw new Error('Ombre · versione di Three.js diversa da quella attesa')
  chunks.lights_fragment_begin=chunks.lights_fragment_begin.replace('directLight.color *= ( directLight.visible && receiveShadow ) ? '+plain+' : 1.0;',`
    #if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
    if (receiveShadow) {
      vec3 rim=abs(vDirectionalShadowCoord[ 1 ].xyz-.5);
      float close=rim.z<.5?1.-smoothstep(.43,.49,max(rim.x,rim.y)):0.;
      float lit=close<1.?${plain}:1.;
      if (close>0.) lit=mix(lit,getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, 1., directionalLightShadows[ 1 ].shadowBias, 1., vDirectionalShadowCoord[ 1 ] ),close);
      directLight.color*=lit;
    }
    #elif UNROLLED_LOOP_INDEX == 0
    directLight.color*=receiveShadow?${plain}:1.;
    #endif`)
}

export function daylight(scene:THREE.Scene,mobile:boolean,panorama:THREE.Texture,hour:number,day:string) {
  const sun=new THREE.DirectionalLight(0xffebce), warm=sun.color.toArray()
  const air=new THREE.HemisphereLight(0xcfe0f5,0xbcab97)
  sun.castShadow=true
  const size=mobile?1536:4096
  sun.shadow.mapSize.set(size,size)
  sun.shadow.normalBias=mobile?.38:.19
  sun.shadow.bias=-.000047
  scene.add(sun,sun.target,air)

  // Only its shadow counts: the light itself is black. On phones it works on foot alone, since each flight would keep redrawing it.
  const close=new THREE.DirectionalLight(0), texel=mobile?.078:.055
  sharpen()
  sun.shadow.autoUpdate=close.shadow.autoUpdate=false
  close.castShadow=true
  close.shadow.mapSize.setScalar(mobile?1024:2048)
  close.shadow.normalBias=.8*texel
  close.shadow.bias=-.00009
  scene.add(close,close.target)
  const around=new THREE.Vector4(Infinity,0,0,1)
  /** Moves the sharp map with the camera, `rise` metres over the ground. True when it must be drawn again. */
  function follow({x,y,z}:THREE.Vector3,rise:number,redrawn:boolean) {
    if (mobile && rise>4) {
      around.x=Infinity
      close.shadow.matrix.makeTranslation(9,9,9)
      return false
    }
    const half=mobile?40:Math.min(170,56+.9*Math.max(0,rise-2)), low=y-rise
    if (!redrawn && Math.hypot(x-around.x,low-around.y,z-around.z)<.22*around.w && Math.abs(half/around.w-1)<.25) return false
    around.set(x,low,z,half)
    close.target.position.set(x,low+4,z)
    close.position.copy(close.target.position).addScaledVector(direction,400)
    Object.assign(close.shadow.camera,{near:40,far:760,left:-half,right:half,top:half,bottom:-half})
    close.shadow.camera.updateProjectionMatrix()
    for (const o of [close,close.target]) o.updateMatrixWorld()
    close.shadow.updateMatrices(close)
    return close.shadow.needsUpdate=true
  }

  // The static shadow map covers one district at a time. It is redrawn when the drone crosses over and, no more
  // than a few times a second, while the time of day changes.
  const districts=[oldTown,corso,west]
  const pause=mobile?350:120
  let litX=Infinity, litZ=Infinity, moved=false, drawn=-Infinity
  function light(x:number,z:number,shadows:THREE.WebGLShadowMap,now:number,blocks?:{shine(light:THREE.Frustum):void}) {
    const district=districts.filter(d=>contains(d,x,z)).at(-1)
    const cx=district?.x??Math.round(x/500)*500, cz=district?.z??Math.round(z/500)*500
    if (cx===litX && cz===litZ && !(moved && now-drawn>pause)) return
    litX=cx; litZ=cz; moved=false; drawn=now
    // Half sides of the lit rectangle, across the rays and along them. Seen from a low sun the ground is foreshortened
    // and what remains is its relief: the Corso is almost flat.
    const {x:dx,y:rise,z:dz}=direction, flat=Math.hypot(dx,dz), least=mobile?635:685
    const w=(district?.width??1000)/2, d=(district?.depth??1000)/2
    const across=Math.max(least,(w*Math.abs(dz)+d*Math.abs(dx))/flat+40)
    const along=Math.max(least,(w*Math.abs(dx)+d*Math.abs(dz))/flat+40)
    const height=along*rise+(district===corso?50:115)*flat, distance=Math.max(1100,along*1.35)
    sun.target.position.set(cx,district===corso?233:276,cz)
    sun.position.copy(sun.target.position).addScaledVector(direction,distance)
    sun.target.updateMatrixWorld()
    Object.assign(sun.shadow.camera,{near:40,far:distance*2,left:-across,right:across,top:height,bottom:-height})
    sun.shadow.camera.updateProjectionMatrix()
    sun.updateMatrixWorld()
    sun.shadow.updateMatrices(sun)
    blocks?.shine(sun.shadow.getFrustum())
    shadows.needsUpdate=true
  }

  // The HDR panorama's sun is at u = .59509. SphereGeometry runs from west to east.
  panorama.wrapS=THREE.RepeatWrapping
  panorama.colorSpace=THREE.SRGBColorSpace
  uniform<THREE.Texture>('panorama').value=panorama
  const offset=uniform<number>('panorama-offset')
  // Only down to 20 degrees under the horizon: the ground hides what is below. Its rows are 3.5 degrees apart, and its
  // columns 7.5: the lookup in the panorama is exact at the corners and moves by less than 0.1 degree between them.
  const reach=Math.PI*110/180
  const sky=new THREE.Mesh(new THREE.SphereGeometry(9400,48,31,0,2*Math.PI,0,reach),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    uniforms:{clouds:{value:panorama},offset,sun:{value:direction}},
    vertexShader:`
      varying vec3 ray;
      varying vec2 coord;
      uniform float offset;
      void main(){
        ray=position;
        coord=vec2(offset-uv.x,1.-${(2*reach/Math.PI).toFixed(6)}*(1.-uv.y));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D clouds;
      uniform vec3 sun;
      varying vec3 ray;
      varying vec2 coord;
      void main(){
        vec3 d=normalize(ray);
        float beam=max(0.,dot(d,sun));
        vec3 col=texture2D(clouds,coord).rgb;
        col*=vec3(.85,1.02,1.06);
        col+=vec3(1.,.87,.63)*(.35*pow(beam,26.)+1.4*pow(beam,550.));
        col=mix(vec3(.54,.66,.76),col,smoothstep(-.012,.105,d.y));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-5
  sky.frustumCulled=false
  scene.add(sky)

  function setTime(hour:number) {
    const {altitude,bearing}=sunAt(hour,day)
    direction.set(Math.sin(bearing)*Math.cos(altitude),Math.sin(altitude),-Math.cos(bearing)*Math.cos(altitude))
    offset.value=.59509+.5-Math.atan2(direction.z,direction.x)/(2*Math.PI)
    // Low sun crosses more air: it is dimmer and warmer.
    const path=1/Math.sin(altitude)-reference
    sun.color.setRGB(...extinction.map((k,i)=>warm[i]*Math.exp(-k*path)) as [number,number,number])
    // A camera would open up as the light falls.
    const exposure=(.714/Math.sin(altitude))**.3
    sun.intensity=4.3*exposure
    air.intensity=2.2*exposure
    moved=true
  }
  setTime(hour)
  return {sky,light,setTime,shade:{wide:sun.shadow,close:close.shadow,follow}}
}

type Shade=ReturnType<typeof daylight>['shade']

const view=/* glsl */`
  uniform sampler2D depths;
  uniform vec2 inverseLens, clip, pixel;

  float grain() {
    return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  }
  float viewDepth(vec2 uv) {
    float z=texture2D(depths,uv).r;
    return clip.x/(1.-z+z*clip.x/clip.y);
  }
  vec3 pointAt(vec2 uv) {
    return vec3((2.*uv-1.)*inverseLens,-1.)*viewDepth(uv);
  }
  float metresPerPixel(vec3 p) {
    return -2.*p.z*inverseLens.y*pixel.y;
  }
`

const occlusion=/* glsl */`
  vec3 slope(vec2 uv,vec2 stepUV,vec3 p) {
    vec3 a=p-pointAt(uv-stepUV), b=pointAt(uv+stepUV)-p;
    return abs(a.z)<abs(b.z)?a:b;
  }

  // Reconstruct from the nearer neighbour on each axis to keep silhouettes sharp.
  float occlusion(vec2 uv,vec3 p) {
    vec3 dx=slope(uv,vec2(pixel.x,0.),p), dy=slope(uv,vec2(0.,pixel.y),p);
    vec3 n=normalize(cross(dx,dy));
    float metres=metresPerPixel(p);
    float radius=clamp(7.5/metres,3.,56.);
    float a=6.2831853*grain();
    vec2 dir=vec2(cos(a),sin(a));
    float sum=0.;
    for(int i=0;i<TAPS;i++){
      float t=(float(i)+.5)/float(TAPS);
      vec2 at=uv+round(dir*(1.+radius*t*t))*pixel;
      vec3 v=pointAt(at)-p;
      float d2=max(dot(v,v),.00001);
      float facing=max(0.,(dot(n,v)-.025*metres)*inversesqrt(d2)-.075);
      sum+=facing*max(0.,1.-d2/196.);
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    }
    return exp(-3.65*sum/float(TAPS));
  }
`

const shadowMask=/* glsl */`
  ${view}
  ${occlusion}
  void main() {
    vec2 uv=gl_FragCoord.xy*pixel;
    vec3 p=pointAt(uv);
    float ao=length(p)<1200.?occlusion(uv,p):1.;
    gl_FragColor=vec4(ao,0.,0.,1.);
  }
`

const filteredOcclusion=/* glsl */`
  uniform sampler2D mask;

  // On a slope the two depth changes cancel. Shorten the filter at a discontinuity.
  vec2 reach(vec2 uv,vec2 axis,float depth,float metres) {
    vec2 dz=vec2(viewDepth(uv-axis),viewDepth(uv+axis))-depth;
    vec2 gap=min(abs(dz),vec2(abs(dz.x+dz.y)));
    return .6*(1.-smoothstep(.25*metres,1.25*metres,gap));
  }

  // Four bilinear reads cover the 3x3 neighbourhood without blurring the colour.
  float occlusion(vec2 uv,vec3 p) {
    float metres=metresPerPixel(p);
    vec2 u=reach(uv,vec2(pixel.x,0.),-p.z,metres)*pixel.x;
    vec2 v=reach(uv,vec2(0.,pixel.y),-p.z,metres)*pixel.y;
    return .25*(texture2D(mask,uv+vec2(-u.x,-v.x)).r+texture2D(mask,uv+vec2(u.y,-v.x)).r
               +texture2D(mask,uv+vec2(-u.x, v.y)).r+texture2D(mask,uv+vec2(u.y, v.y)).r);
  }
`

const finish=/* glsl */`
  ${view}
  #ifdef FILTER_AO
    ${filteredOcclusion}
  #else
    ${occlusion}
  #endif
  uniform sampler2D frame;
  uniform mat4 viewToWorld;
  uniform vec3 sun;
  uniform float seconds;

  // Contrast around middle grey, on the luminance so that colours keep their tint, then a shoulder that reaches white only in full sun.
  vec3 expose(vec3 rgb) {
    vec3 light=max(vec3(0.),rgb-.003);
    float grey=max(dot(light,vec3(.2126,.7152,.0722)),1e-4);
    light*=1.05*pow(grey*1.05/.18,.22);
    vec3 shoulder=max(light-.6,0.);
    return min(light,vec3(.6))+.4*shoulder/(shoulder+.5);
  }

  float h21(vec2 p) { vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
  float n2(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y);
  }

  vec3 reflection(vec3 p,vec3 ray,vec3 original) {
    vec2 xz=(viewToWorld*vec4(p,1.)).xz;
    float t=seconds*2.7;
    // Sines alone would draw a lattice of dots.
    vec2 bent=xz+1.7*vec2(n2(xz*.7+.2*t),n2(xz*.7+31.-.2*t))+.5*vec2(n2(xz*2.3-.3*t),n2(xz*2.3+17.+.3*t));
    vec2 ripples=sin(bent*4.2+bent.yx*6.3+t)+1.6*(vec2(n2(xz*5.1+t),n2(xz*5.1+53.-t))-.5);
    vec3 up=normalize(vec3(.016*ripples.x,1.,.018*ripples.y));
    vec3 bounce=reflect(ray,up)*mat3(viewToWorld);
    float fresnel=.18+.69*pow(1.-clamp(-dot(ray,up),0.,1.),2.);
    for (int i=1;i<=28;i++) {
      float travel=float(i)*(.41+.113*float(i));
      vec3 q=p+travel*bounce;
      if(q.z>=-.4) break;
      vec2 uv=.5-.5*q.xy/(q.z*inverseLens);
      vec2 edge=min(uv,1.-uv);
      float border=min(edge.x,edge.y);
      if(border<0.) break;
      float gap=-q.z-viewDepth(uv);
      if(gap>0. && gap<2.8+.15*travel) {
        vec4 hit=texture2D(frame,uv);
        if(hit.a<.96) continue;
        float weight=smoothstep(0.,.065,border)*(1.-smoothstep(54.,99.,travel));
        return mix(original,hit.rgb,weight*fresnel);
      }
    }
    return original;
  }

  void main() {
    vec2 uv=gl_FragCoord.xy*pixel;
    vec4 sampleColor=texture2D(frame,uv);
    vec3 rgb=sampleColor.rgb;
    vec3 p=pointAt(uv);
    float d=length(p);
    vec3 dir=mat3(viewToWorld)*normalize(p);
    #ifdef REFLECTIONS
      vec3 avg=texture2D(frame,uv+vec2(pixel.x,0.)).rgb+texture2D(frame,uv-vec2(pixel.x,0.)).rgb;
      avg+=texture2D(frame,uv+vec2(0.,pixel.y)).rgb+texture2D(frame,uv-vec2(0.,pixel.y)).rgb;
      rgb+=clamp((rgb-.25*avg)*.46,-.20*rgb,vec3(.036));
      if(sampleColor.a<.99 && d<350.) {
        float water=(1.-sampleColor.a)*(1.-smoothstep(145.,350.,d))*(1.-smoothstep(.32,.68,rgb.g));
        rgb=mix(rgb,reflection(p,dir,rgb),water);
      }
    #endif
    if(d<1200.) {
      float ao=occlusion(uv,p);
      rgb*=mix(vec3(ao,ao,ao*.95+.05),vec3(1.),smoothstep(600.,1200.,d));
    }
    if(d<clip.y) {
      float glare=pow(max(0.,dot(dir,sun)),6.);
      float mist=1.-exp(-d*(.000125+.000000062*d));
      vec3 air=mix(vec3(.21,.335,.47),vec3(.54,.66,.76),smoothstep(1300.,5900.,d));
      air+=vec3(.4,.26,.12)*glare;
      rgb=mix(rgb,air,mist);
    }
    rgb=mix(vec3(dot(rgb,vec3(.2126,.7152,.0722))),rgb,1.);
    rgb*=1.08-.21*dot(uv-.5,uv-.5);
    gl_FragColor=vec4(expose(rgb),1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(grain()-.5)/255.;
  }
`

export function photograph(renderer:THREE.WebGLRenderer,camera:THREE.PerspectiveCamera,mobile:boolean,clock:{value:number}) {
  const hdr=!mobile && renderer.extensions.has('EXT_color_buffer_float')
  const gl=renderer.getContext() as WebGL2RenderingContext
  const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.SRGB8_ALPHA8,gl.SAMPLES) as Int32Array
  const target=new THREE.WebGLRenderTarget(1,1,{
    type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType,
    colorSpace:hdr?THREE.LinearSRGBColorSpace:THREE.SRGBColorSpace,
    depthTexture:new THREE.DepthTexture(1,1),
    samples:mobile?0:Math.max(0,...samples.filter(n=>n<=4))
  })
  const pixel=new THREE.Vector2(), inverseLens=new THREE.Vector2()
  const clip=new THREE.Vector2(camera.near,camera.far)
  const uniforms={depths:{value:target.depthTexture},clip:{value:clip},pixel:{value:pixel},inverseLens:{value:inverseLens}}
  const geometry=new THREE.PlaneGeometry(2,2)
  function pass(fragmentShader:string,defines:Record<string,number>,extra:Record<string,THREE.IUniform>={}) {
    const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
      depthWrite:false,depthTest:false,uniforms:{...uniforms,...extra},defines,fragmentShader,
      vertexShader:'void main(){ gl_Position=vec4(position.xy,0.,1.); }'
    }))
    mesh.frustumCulled=false
    return mesh
  }
  const ao=mobile?{
    target:new THREE.WebGLRenderTarget(1,1,{format:THREE.RedFormat,depthBuffer:false}),
    quad:pass(shadowMask,{TAPS:6})
  }:null
  const quad=pass(finish,ao?{FILTER_AO:1}:{TAPS:24,REFLECTIONS:1},{
    frame:{value:target.texture},mask:{value:ao?.target.texture},
    viewToWorld:{value:camera.matrixWorld},sun:{value:direction},seconds:clock
  })
  const screen=new THREE.Camera()
  // Sees nothing: it only redraws the shadow map, around the same point of view.
  const blind=new THREE.PerspectiveCamera(1,1,.01,.02)
  renderer.info.autoReset=false
  /** `rise` is the height of the camera over the ground. */
  const draw=(scene:THREE.Scene,levels:Levels,{wide,close,follow}:Shade,rise:number)=>{
    renderer.getDrawingBufferSize(pixel)
    target.setSize(pixel.x,pixel.y)
    ao?.target.setSize(pixel.x,pixel.y)
    pixel.set(1/pixel.x,1/pixel.y)
    const m=camera.projectionMatrix.elements
    clip.set(camera.near,camera.far)
    inverseLens.set(1/m[0],1/m[5])
    renderer.info.reset()
    renderer.setRenderTarget(target)
    const all=renderer.shadowMap.needsUpdate
    blind.position.copy(camera.position)
    if (all) {
      wide.needsUpdate=true
      levels.cast(wide.getFrustum())
      renderer.render(scene,blind)
    }
    if (follow(camera.position,rise,all)) {
      renderer.shadowMap.needsUpdate=true
      levels.cast(close.getFrustum(),true)
      renderer.render(scene,blind)
    }
    levels.seen(camera.position)
    renderer.render(scene,camera)
    if (ao) {
      renderer.setRenderTarget(ao.target)
      renderer.render(ao.quad,screen)
    }
    renderer.setRenderTarget(null)
    renderer.render(quad,screen)
  }
  // Shaders depend on the render target, so they must be compiled with the one they are drawn into.
  async function compile(models:THREE.Object3D,scene:THREE.Scene) {
    renderer.setRenderTarget(target)
    const ready=[renderer.compileAsync(models,camera,scene),renderer.compileAsync(scene,camera)]
    if (ao) {
      renderer.setRenderTarget(ao.target)
      ready.push(renderer.compileAsync(ao.quad,screen))
    }
    renderer.setRenderTarget(null)
    await Promise.all([...ready,renderer.compileAsync(quad,screen)])
  }
  return Object.assign(draw,{compile})
}
