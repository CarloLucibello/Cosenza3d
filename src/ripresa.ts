import * as THREE from 'three'
import type { Levels } from './blocchi/flusso.ts'
import { glowward, haze, hazeShader, night } from './foschia.ts'
import { shadows, type Shade } from './ombre.ts'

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

// Phones: one pixel in four, the even ones, with its distance beside the shade: a square root, finer close by.
const farthest='1200.'
const shadowMask=/* glsl */`
  ${view}
  ${occlusion}
  void main() {
    vec2 uv=(2.*floor(gl_FragCoord.xy)+.5)*pixel;
    vec3 p=pointAt(uv);
    float d=sqrt(min(1.,-p.z/${farthest}))*255., whole=floor(d);
    gl_FragColor=vec4(length(p)<${farthest}?occlusion(uv,p):1.,whole/255.,d-whole,1.);
  }
`

const readMask=/* glsl */`
  uniform sampler2D mask;
  float distanceIn(vec3 t) {
    float root=(t.g*255.+t.b)/255.;
    return root*root*${farthest};
  }
  // How much a sample counts: a step in the distance larger than the slope explains keeps the shade on its side.
  float alike(float z,float expected,float metres) {
    float gap=(z-expected)/(2.5*metres+.006*expected);
    return exp(-gap*gap);
  }
`
// The noise has all its values in a square of three pixels.
const spreadMask=/* glsl */`
  ${view}
  ${readMask}
  void main() {
    ivec2 centre=ivec2(gl_FragCoord.xy), last=textureSize(mask,0)-1;
    vec3 own=texelFetch(mask,centre,0).rgb;
    float z=distanceIn(own), metres=2.*z*inverseLens.y*pixel.y;
    vec2 before=vec2(distanceIn(texelFetch(mask,max(centre-ivec2(1,0),0),0).rgb),distanceIn(texelFetch(mask,max(centre-ivec2(0,1),0),0).rgb));
    vec2 after=vec2(distanceIn(texelFetch(mask,min(centre+ivec2(1,0),last),0).rgb),distanceIn(texelFetch(mask,min(centre+ivec2(0,1),last),0).rgb));
    // Of the two sides, the slope of the gentler.
    vec2 slope=mix(after-z,z-before,step(abs(z-before),abs(after-z)));
    float sum=0., weight=0.;
    for (int k=0;k<9;k++) {
      ivec2 away=ivec2(k%3-1,k/3-1);
      vec3 t=texelFetch(mask,clamp(centre+away,ivec2(0),last),0).rgb;
      float w=alike(distanceIn(t),z+dot(slope,vec2(away)),2.*metres)+1e-4;
      sum+=w*t.r;
      weight+=w;
    }
    gl_FragColor=vec4(sum/weight,own.gb,1.);
  }
`
const spreadOcclusion=/* glsl */`
  ${readMask}
  // Between the four samples around, those on the same surface.
  float occlusion(vec2 uv,vec3 p) {
    vec2 at=.5*floor(gl_FragCoord.xy), low=floor(at-.01), f=at-low;
    ivec2 last=textureSize(mask,0)-1;
    float metres=metresPerPixel(p), sum=0., weight=0.;
    vec2 slope=-vec2(dFdx(p.z),dFdy(p.z));
    slope=clamp(slope,-8.*metres,8.*metres);
    for (int k=0;k<4;k++) {
      vec2 corner=vec2(k&1,k>>1);
      vec3 t=texelFetch(mask,clamp(ivec2(low+corner),ivec2(0),last),0).rgb;
      vec2 share=mix(1.-f,f,corner)+.08;
      float w=share.x*share.y*(alike(distanceIn(t),-p.z+dot(slope,2.*(low+corner-at)),metres)+1e-4);
      sum+=w*t.r;
      weight+=w;
    }
    return sum/weight;
  }
`

/**
 * Phones: a ridge far away is almost level, and its steps are tens of pixels long. Both rows along it look for the two ends of their step, and
 * a pixel takes the share of the other side that a straight edge from one end to the other would give it.
 */
const ridges=/* glsl */`
  const float strides[10]=float[10](1.,2.,3.,4.,6.,8.,11.,15.,20.,26.);
  // The inverse of the distance, up to a factor.
  float nearness(vec2 uv) { return 1.-texture2D(depths,uv).r*(1.-clip.x/clip.y); }

  // Half a pixel towards the other side, or away from it, at the end of the step, and how far that is.
  vec2 stepAt(vec2 uv,vec2 across,vec2 along,float middle,float jump) {
    for(int i=0;i<10;i++) {
      vec2 at=uv+strides[i]*along;
      float own=nearness(at), other=nearness(at+across);
      if((other-own)*jump<.5*jump*jump) return vec2((own-middle)*jump>0.?.5:-.5,strides[i]-.5);
    }
    return vec2(0.,26.);
  }
  float cover(vec2 uv,vec2 across,vec2 along,float here,float there) {
    vec2 a=stepAt(uv,across,-along,.5*(here+there),there-here), b=stepAt(uv,across,along,.5*(here+there),there-here);
    float t=a.y/(a.y+b.y);
    // Between two ends of the same kind the edge comes back to the middle.
    return a.x==b.x?a.x*abs(2.*t-1.):mix(a.x,b.x,t);
  }
  vec3 alongRidge(vec2 uv,vec3 own,vec3 dir,float stretch) {
    vec2 x=vec2(pixel.x,0.), y=vec2(0.,pixel.y), side=vec2(0.);
    float here=nearness(uv), most=0.;
    vec4 around=vec4(nearness(uv-x),nearness(uv+x),nearness(uv-y),nearness(uv+y));
    vec2 bend=vec2(around.x+around.y,around.z+around.w)-2.*here;
    // The second term is the precision of the depth.
    float least=4.*inverseLens.y*pixel.y*here+2e-7;
    if(abs(bend.x)>least) {
      bool after=(around.y>around.x)==(bend.x>0.);
      side=after?x:-x;
      most=cover(uv,side,y,here,after?around.y:around.x);
    }
    if(abs(bend.y)>least) {
      bool after=(around.w>around.z)==(bend.y>0.);
      vec2 other=after?y:-y;
      float share=cover(uv,other,x,here,after?around.w:around.z);
      if(share>most) { most=share; side=other; }
    }
    return most>0.?mix(own,through(uv+side,dir,stretch),most):own;
  }
`

const finish=/* glsl */`
  ${view}
  #ifdef FILTER_AO
    ${spreadOcclusion}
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
      rgb=mix(rgb,dim*vec3(.56,.98,1.7),.62*night*(1.-smoothstep(.012,.1,dim)));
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

  // Phones draw one sample for each pixel: blend along the outlines (after FXAA by T. Lottes), where the distance jumps. What is painted on a wall
  // stays sharp: the inverse of the distance is straight across a flat surface.
  float brightness(vec3 rgb) { return sqrt(dot(rgb,vec3(.299,.587,.114))); }
  // Another point through its own air: a dark hill far away is pale, and would draw a dark line on the sky beside it.
  // It is in the same shade as the pixel at hand.
  vec3 gShade=vec3(1.);
  vec3 through(vec2 at,vec3 dir,float stretch) {
    vec3 rgb=texture2D(frame,at).rgb;
    float d=viewDepth(at)*stretch;
    return d<clip.y?veil(rgb*gShade,dir,d,sun):rgb;
  }
  ${ridges}
  vec3 smoothEdges(vec2 uv,vec3 own,vec3 p,vec3 dir) {
    float z=-p.z, stretch=length(p)/z;
    vec4 w=z/vec4(viewDepth(uv-pixel),viewDepth(uv+pixel),viewDepth(uv+vec2(1.,-1.)*pixel),viewDepth(uv+vec2(-1.,1.)*pixel));
    if (max(abs(w.x+w.y-2.),abs(w.z+w.w-2.))<4.*inverseLens.y*pixel.y) return own;
    if (z>2500.*max(1.,max(max(w.x,w.y),max(w.z,w.w)))) return alongRidge(uv,own,dir,stretch);
    vec4 l=vec4(brightness(through(uv+vec2(-1.,-1.)*pixel,dir,stretch)),brightness(through(uv+vec2(1.,-1.)*pixel,dir,stretch)),
      brightness(through(uv+vec2(-1.,1.)*pixel,dir,stretch)),brightness(through(uv+pixel,dir,stretch)));
    float m=brightness(own), low=min(m,min(min(l.x,l.y),min(l.z,l.w))), high=max(m,max(max(l.x,l.y),max(l.z,l.w)));
    if (high-low<max(.05,.14*high)) return own;
    vec2 along=vec2(l.z+l.w-l.x-l.y,l.x+l.z-l.y-l.w);
    along=clamp(along/(min(abs(along.x),abs(along.y))+max(.03*(l.x+l.y+l.z+l.w),.008)),-6.,6.)*pixel;
    vec3 near=.5*(through(uv-along/6.,dir,stretch)+through(uv+along/6.,dir,stretch));
    vec3 wide=.5*near+.25*(through(uv-.5*along,dir,stretch)+through(uv+.5*along,dir,stretch));
    float b=brightness(wide);
    return b<low || b>high?near:wide;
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
      gShade=mix(vec3(ao,ao,ao*.95+.05),vec3(1.),smoothstep(600.,1200.,d));
      rgb*=gShade;
    }
    if(d<clip.y) rgb=veil(rgb,dir,d,sun);
    #ifdef FILTER_AO
      rgb=smoothEdges(uv,rgb,p,dir);
    #endif
    rgb=mix(vec3(dot(rgb,vec3(.2126,.7152,.0722))),rgb,1.);
    rgb*=1.08-.21*dot(uv-.5,uv-.5);
    gl_FragColor=vec4(expose(rgb),1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(grain()-.5)/255.;
  }
`

/**
 * Phones: the ground costs a pixel more than all the rest, so it comes last, where the houses have not covered it. The bays before it. Then as in
 * Three.js, by material and from the nearest.
 */
const dear:Record<string,number>={prospetto:1,terreno:2}
const cost=({userData:{recipe}}:THREE.Material)=>dear[recipe?.[0]?.[0]]??0
type Item={renderOrder:number,z:number,id:number,material:THREE.Material & {id?:number}}
const cheapFirst=(a:Item,b:Item)=>a.renderOrder-b.renderOrder || cost(a.material)-cost(b.material) || a.material.id!-b.material.id! || a.z-b.z || a.id-b.id

export function photograph(renderer:THREE.WebGLRenderer,camera:THREE.PerspectiveCamera,mobile:boolean,clock:{value:number}) {
  const hdr=!mobile && renderer.extensions.has('EXT_color_buffer_float')
  const gl=renderer.getContext() as WebGL2RenderingContext
  // Safari draws through Metal, which gives flat values to a triangle from its first vertex: with the rule of WebGL, the last one, it would
  // write the indices of every façade and tree again. Here the three vertices always agree.
  const flat=gl.getExtension('WEBGL_provoking_vertex')
  flat?.provokingVertexWEBGL(flat.FIRST_VERTEX_CONVENTION_WEBGL)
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
  const half=()=>new THREE.WebGLRenderTarget(1,1,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false})
  const ao=mobile?{
    target:half(),
    quad:pass(shadowMask,{TAPS:6}),
    smooth:half(),
    blur:pass(spreadMask,{},{mask:{value:null}})
  }:null
  if (ao) (ao.blur.material as THREE.ShaderMaterial).uniforms.mask.value=ao.target.texture
  const quad=pass(finish,ao?{FILTER_AO:1}:{TAPS:24,REFLECTIONS:1},{
    frame:{value:target.texture},mask:{value:ao?.smooth.texture},
    viewToWorld:{value:camera.matrixWorld},sun:{value:glowward},seconds:clock,night,...haze
  })
  const screen=new THREE.Camera()
  const frustum=new THREE.Frustum(), projection=new THREE.Matrix4()
  const cast=shadows(renderer,mobile)
  if (mobile) renderer.setOpaqueSort(cheapFirst)
  renderer.info.autoReset=false
  /** `rise` is the height of the camera over the ground. */
  const draw=(scene:THREE.Scene,levels:Levels,shade:Shade,rise:number)=>{
    renderer.getDrawingBufferSize(pixel)
    target.setSize(pixel.x,pixel.y)
    for (const map of ao?[ao.target,ao.smooth]:[]) map.setSize(Math.ceil(pixel.x/2),Math.ceil(pixel.y/2))
    pixel.set(1/pixel.x,1/pixel.y)
    const m=camera.projectionMatrix.elements
    clip.set(camera.near,camera.far)
    inverseLens.set(1/m[0],1/m[5])
    renderer.info.reset()
    cast(scene,levels,shade,camera.position,rise)
    renderer.setRenderTarget(target)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    // World bounds in the blocks are rounded to centimetres.
    for (const plane of frustum.planes) plane.constant+=.1
    levels.seen(camera.position,performance.now(),frustum)
    renderer.render(scene,camera)
    if (ao) {
      renderer.setRenderTarget(ao.target)
      renderer.render(ao.quad,screen)
      renderer.setRenderTarget(ao.smooth)
      renderer.render(ao.blur,screen)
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
      ready.push(renderer.compileAsync(ao.quad,screen),renderer.compileAsync(ao.blur,screen))
    }
    renderer.setRenderTarget(null)
    await Promise.all([...ready,renderer.compileAsync(quad,screen)])
  }
  return Object.assign(draw,{compile})
}
