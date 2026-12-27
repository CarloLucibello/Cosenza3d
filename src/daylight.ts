import * as THREE from 'three'
import type { Levels } from './detail.ts'
import { rad } from './geo.ts'
import { contains, corso, oldTown, west } from './areas.ts'

// Solar position at the GPS time of Smith's confluence photograph.
const altitude=45.56*rad, bearing=188.83*rad
const direction=new THREE.Vector3(Math.sin(bearing)*Math.cos(altitude),Math.sin(altitude),-Math.cos(bearing)*Math.cos(altitude))

export function daylight(scene:THREE.Scene,mobile:boolean,panorama:THREE.Texture) {
  const sun=new THREE.DirectionalLight(0xffebce,3.98)
  sun.castShadow=true
  const size=mobile?1536:4096
  sun.shadow.mapSize.set(size,size)
  sun.shadow.normalBias=mobile?.38:.19
  sun.shadow.bias=-.000047
  scene.add(sun,sun.target,new THREE.HemisphereLight(0xc3defd,0xf2ccad,1.19))

  // The static shadow map covers one district at a time and is redrawn when the drone crosses over.
  const districts=[oldTown,corso,west]
  let litX=Infinity, litZ=Infinity
  function light(x:number,z:number,shadows:THREE.WebGLShadowMap) {
    const district=districts.filter(d=>contains(d,x,z)).at(-1)
    const cx=district?.x??Math.round(x/500)*500, cz=district?.z??Math.round(z/500)*500
    if (cx===litX && cz===litZ) return
    litX=cx; litZ=cz
    const radius=Math.max(mobile?635:685,(district?.width??0)/2+150)
    const height=radius-35, distance=Math.max(1100,radius*1.35)
    sun.target.position.set(cx,district===corso?233:276,cz)
    sun.position.copy(sun.target.position).addScaledVector(direction,distance)
    sun.target.updateMatrixWorld()
    Object.assign(sun.shadow.camera,{near:40,far:distance*2,left:-radius,right:radius,top:height,bottom:-height})
    sun.shadow.camera.updateProjectionMatrix()
    shadows.needsUpdate=true
  }

  // The HDR panorama's sun is at u = .59509. SphereGeometry runs from west to east.
  panorama.wrapS=THREE.RepeatWrapping
  panorama.colorSpace=THREE.SRGBColorSpace
  const offset=.59509+.5-Math.atan2(direction.z,direction.x)/(2*Math.PI)
  // Only down to 20 degrees under the horizon: the ground hides what is below. Its rows are 3.5 degrees apart, and its
  // columns 7.5: the lookup in the panorama is exact at the corners and moves by less than 0.1 degree between them.
  const reach=Math.PI*110/180
  const sky=new THREE.Mesh(new THREE.SphereGeometry(9400,48,31,0,2*Math.PI,0,reach),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    uniforms:{clouds:{value:panorama},offset:{value:offset},sun:{value:direction}},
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
  return {sky,light}
}

const finish=/* glsl */`
  uniform sampler2D frame, depths;
  uniform vec2 inverseLens, clip, pixel;
  uniform mat4 viewToWorld;
  uniform vec3 sun;
  uniform float seconds;

  float viewDepth(vec2 uv) {
    float z=texture2D(depths,uv).r;
    return clip.x/(1.-z+z*clip.x/clip.y);
  }
  vec3 pointAt(vec2 uv) {
    return vec3((2.*uv-1.)*inverseLens,-1.)*viewDepth(uv);
  }
  vec3 slope(vec2 uv,vec2 stepUV,vec3 p) {
    vec3 a=p-pointAt(uv-stepUV), b=pointAt(uv+stepUV)-p;
    return abs(a.z)<abs(b.z)?a:b;
  }

  // Reconstruct from the nearer neighbour on each axis to keep silhouettes sharp.
  float occlusion(vec2 uv,vec3 p,float jitter) {
    vec3 dx=slope(uv,vec2(pixel.x,0.),p), dy=slope(uv,vec2(0.,pixel.y),p);
    vec3 n=normalize(cross(dx,dy));
    float metres=-2.*p.z*inverseLens.y*pixel.y;
    float radius=clamp(7.5/metres,3.,56.);
    float a=6.2831853*jitter;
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

  vec3 expose(vec3 rgb) {
    vec3 light=max(vec3(0.),rgb-.005);
    vec3 shoulder=max(light-.55,0.);
    return min(light,vec3(.55))+.45*shoulder/(shoulder+.45);
  }

  vec3 reflection(vec3 p,vec3 ray,vec3 original) {
    vec2 xz=(viewToWorld*vec4(p,1.)).xz;
    float t=seconds*2.7;
    vec2 ripples=sin(xz*4.2+xz.yx*6.3+t)+.65*sin(xz*12.-xz.yx*4.7-t*1.6)+.52*sin(xz*28.+t);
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
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(d<1200.) {
      float ao=occlusion(uv,p,grain);
      rgb*=mix(vec3(ao,ao,ao*.95+.05),vec3(1.),smoothstep(600.,1200.,d));
    }
    if(d<clip.y) {
      float glare=pow(max(0.,dot(dir,sun)),6.);
      float mist=1.-exp(-d*(.000125+.000000062*d));
      vec3 air=mix(vec3(.21,.335,.47),vec3(.54,.66,.76),smoothstep(1300.,5900.,d));
      air+=vec3(.4,.26,.12)*glare;
      rgb=mix(rgb,air,mist);
    }
    rgb=mix(vec3(dot(rgb,vec3(.2126,.7152,.0722))),rgb,1.08);
    rgb*=1.08-.21*dot(uv-.5,uv-.5);
    gl_FragColor=vec4(expose(rgb),1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(grain-.5)/255.;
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
  const material=new THREE.ShaderMaterial({
    depthWrite:false, depthTest:false,
    uniforms:{
      frame:{value:target.texture},depths:{value:target.depthTexture},
      clip:{value:new THREE.Vector2(camera.near,camera.far)},
      pixel:{value:pixel},inverseLens:{value:inverseLens},
      viewToWorld:{value:camera.matrixWorld},sun:{value:direction},seconds:clock
    },
    defines:mobile?{TAPS:6}:{TAPS:24,REFLECTIONS:1},
    vertexShader:'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader:finish
  })
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  const screen=new THREE.Camera()
  // Sees nothing: it only redraws the shadow map, around the same point of view.
  const blind=new THREE.PerspectiveCamera(1,1,.01,.02)
  renderer.info.autoReset=false
  const draw=(scene:THREE.Scene,levels:Levels)=>{
    renderer.getDrawingBufferSize(pixel)
    target.setSize(pixel.x,pixel.y)
    pixel.set(1/pixel.x,1/pixel.y)
    const m=camera.projectionMatrix.elements
    material.uniforms.clip.value.set(camera.near,camera.far)
    inverseLens.set(1/m[0],1/m[5])
    renderer.info.reset()
    renderer.setRenderTarget(target)
    if (renderer.shadowMap.needsUpdate) {
      levels.all()
      blind.position.copy(camera.position)
      renderer.render(scene,blind)
    }
    levels.seen(camera.position)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(quad,screen)
  }
  // Shaders depend on the render target, so they must be compiled with the one they are drawn into.
  async function compile(scene:THREE.Scene) {
    renderer.setRenderTarget(target)
    const ready=renderer.compileAsync(scene,camera)
    renderer.setRenderTarget(null)
    await Promise.all([ready,renderer.compileAsync(quad,screen)])
  }
  return Object.assign(draw,{compile})
}
