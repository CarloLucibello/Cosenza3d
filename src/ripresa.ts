import * as THREE from 'three'
import type { Levels } from './blocchi/flusso.ts'
import { glowward, haze, hazeShader, night } from './foschia.ts'

type Shade=ReturnType<typeof import('./daylight.ts').daylight>['shade']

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
  // Towards the side whose two pixels are in line with this one: the inverse of the depth is straight across a flat surface.
  // The nearer neighbour alone would take the edge of a slab one centimetre high, seen from low down, for a wall. It decides on
  // the bars of a window, too thin for two pixels.
  vec3 slope(vec2 uv,vec2 stepUV,vec3 p) {
    vec4 d=-p.z/vec4(viewDepth(uv-stepUV),viewDepth(uv-2.*stepUV),viewDepth(uv+stepUV),viewDepth(uv+2.*stepUV));
    vec2 miss=abs(2.*d.xz-d.yw-1.)+.25*abs(d.xz-1.);
    float side=miss.x<miss.y?-1.:1.;
    return side*(vec3((2.*(uv+side*stepUV)-1.)*inverseLens,-1.)*-p.z/(side<0.?d.x:d.z)-p);
  }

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

/**
 * Phones draw one sample per pixel: against the sky every ridge and roof would end in steps. A pixel of sky beside one takes the share
 * that the edge would cover if it ran straight from one step to the next. Only the sky pays, four readings, and more along the edge itself.
 */
const outline=/* glsl */`
  const float strides[10]=float[10](1.,2.,3.,4.,6.,8.,11.,15.,20.,26.);
  bool open(vec2 uv) { return texture2D(depths,uv).r>=1.; }

  // Which way the edge leaves this row at one of its ends, and how far that is: 1 where it comes to cover this pixel, 0 where it draws back.
  vec2 stepAt(vec2 uv,vec2 across,vec2 along) {
    for(int i=0;i<10;i++) {
      vec2 at=uv+strides[i]*along;
      if(!open(at)) return vec2(1.,strides[i]-.5);
      if(open(at+across)) return vec2(0.,strides[i]-.5);
    }
    return vec2(.5,26.);
  }

  float cover(vec2 uv,vec2 across,vec2 along) {
    vec2 a=stepAt(uv,across,-along), b=stepAt(uv,across,along);
    float t=a.y/(a.y+b.y);
    // Between two steps of the same kind the edge rises, or falls, to the middle and comes back.
    if(a.x==b.x) return mix(a.x,.5,1.-abs(2.*t-1.));
    return mix(a.x,b.x,t);
  }

  vec3 besideLand(vec3 sky,vec2 uv) {
    vec2 x=vec2(pixel.x,0.), y=vec2(0.,pixel.y), side=vec2(0.);
    float most=0.;
    if(!open(uv-y)) { most=cover(uv,-y,x); side=-y; }
    if(!open(uv+y)) { float c=cover(uv,y,x); if(c>most) { most=c; side=y; } }
    if(!open(uv-x)) { float c=cover(uv,-x,y); if(c>most) { most=c; side=-x; } }
    if(!open(uv+x)) { float c=cover(uv,x,y); if(c>most) { most=c; side=x; } }
    if(most<=0.) return sky;
    vec3 p=pointAt(uv+side);
    float d=length(p);
    return mix(sky,veil(texture2D(frame,uv+side).rgb,mat3(viewToWorld)*(p/d),d,sun),most);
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
  uniform float seconds, night;
  ${hazeShader}

  // Contrast around middle grey, on the luminance so that colours keep their tint, then a shoulder that reaches white only in full sun.
  vec3 expose(vec3 rgb) {
    if (night>0.) {
      // The camera opens up. In the dark the eye loses the colours and leans to blue.
      rgb*=1.+.28*night;
      float dim=dot(rgb,vec3(.2126,.7152,.0722));
      rgb=mix(rgb,dim*vec3(.5,.9,2.1),.7*night*(1.-smoothstep(.012,.1,dim)));
    }
    vec3 light=max(vec3(0.),rgb-mix(.003,.0008,night));
    float grey=max(dot(light,vec3(.2126,.7152,.0722)),1e-4);
    light*=1.05*pow(grey*1.05/.18,mix(.22,.14,night));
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

  #ifdef OUTLINE
    ${outline}
  #endif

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
    if(d<clip.y) rgb=veil(rgb,dir,d,sun);
    #ifdef OUTLINE
    else rgb=besideLand(rgb,uv);
    #endif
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
  const quad=pass(finish,ao?{FILTER_AO:1,OUTLINE:1}:{TAPS:24,REFLECTIONS:1},{
    frame:{value:target.texture},mask:{value:ao?.target.texture},
    viewToWorld:{value:camera.matrixWorld},sun:{value:glowward},seconds:clock,night,...haze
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
