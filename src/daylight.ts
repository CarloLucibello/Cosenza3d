import * as THREE from 'three'
import { haze, sunward as direction } from './foschia.ts'
import { sunAt } from './sun.ts'
import { compareInHardware, type Shade } from './ombre.ts'
import { uniform } from './ricette.ts'

// Extinction of red, green and blue for one more atmosphere along the ray, and the path at 45°.
const extinction=[.1,.16,.28], reference=1.41

const wideHalf=760, sharpTexel=80/1024, step=.2

/** Fade both maps around the eye, inside the area shared by two consecutive draws. */
function sharpen() {
  const chunks=THREE.ShaderChunk, plain='getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )'
  if (!chunks.lights_fragment_begin.includes(plain)) throw new Error('Ombre · versione di Three.js diversa da quella attesa')
  chunks.lights_fragment_begin=chunks.lights_fragment_begin.replace('directLight.color *= ( directLight.visible && receiveShadow ) ? '+plain+' : 1.0;',`
    #if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
    if (receiveShadow) {
      float groundDistance=length((vec4(vViewPosition,0.)*viewMatrix).xz);
      float wide=1.-smoothstep(460.,590.,groundDistance);
      float radius=directionalLightShadows[ 1 ].shadowMapSize.x*${sharpTexel/2};
      float close=directionalLightShadows[ 1 ].shadowIntensity*(1.-smoothstep(.52*radius,.78*radius,length(vViewPosition)));
      float lit=close<1. && wide>0.?mix(1.,${plain},wide):1.;
      if (close>0.) lit=mix(lit,getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, 1., directionalLightShadows[ 1 ].shadowBias, 1., vDirectionalShadowCoord[ 1 ] ),close);
      directLight.color*=lit;
    }
    #elif UNROLLED_LOOP_INDEX == 0
    directLight.color*=receiveShadow?${plain}:1.;
    #endif`)
}

/** A translation by whole texels keeps buildings on the same samples of the shadow map. */
function aim(light:THREE.DirectionalLight,centre:THREE.Vector3,width:number,height:number,distance:number) {
  const {shadow,target}=light, right=new THREE.Vector3(direction.z,0,-direction.x).normalize()
  const up=new THREE.Vector3().crossVectors(direction,right)
  target.position.copy(centre)
  function snap(axis:THREE.Vector3,spacing:number) {
    const position=axis.dot(centre)
    target.position.addScaledVector(axis,Math.round(position/spacing)*spacing-position)
  }
  snap(right,2*width/shadow.mapSize.x)
  snap(up,2*height/shadow.mapSize.y)
  light.position.copy(target.position).addScaledVector(direction,distance)
  Object.assign(shadow.camera,{near:40,far:distance*2-40,left:-width,right:width,top:height,bottom:-height})
  shadow.camera.updateProjectionMatrix()
  target.updateMatrixWorld()
  light.updateMatrixWorld()
  shadow.updateMatrices(light)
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

  // Only its shadow counts: the light itself is black.
  const close=new THREE.DirectionalLight(0)
  sharpen()
  if (mobile) compareInHardware()
  sun.shadow.autoUpdate=close.shadow.autoUpdate=false
  close.castShadow=true
  close.shadow.mapSize.setScalar(mobile?1024:2048)
  close.shadow.normalBias=.8*sharpTexel
  close.shadow.bias=-.00009
  scene.add(close,close.target)
  const around=new THREE.Vector3(Infinity,0,0), half=close.shadow.mapSize.x*sharpTexel/2
  /** Moves the sharp map with the camera, `rise` metres over the ground. True when it must be drawn again. */
  function follow(eye:THREE.Vector3,rise:number,redrawn:boolean) {
    close.shadow.intensity=mobile?1-THREE.MathUtils.smoothstep(rise,3,9):1
    if (!close.shadow.intensity) {
      around.x=Infinity
      return false
    }
    if (!redrawn && eye.distanceTo(around)<step*half) return false
    around.copy(eye)
    aim(close,around,half,half,400)
    return close.shadow.needsUpdate=true
  }

  const shade:Shade={wide:sun.shadow,close:close.shadow,follow,due:false,busy:false}
  const pause=mobile?350:120, lit=new THREE.Vector3(Infinity,276,0)
  let moved=false, drawn=-Infinity
  function light(x:number,z:number,shadows:THREE.WebGLShadowMap,now:number,blocks?:{shine(light:THREE.Frustum):void}) {
    const away=Math.hypot(x-lit.x,z-lit.z)
    if (away<step*wideHalf && !(moved && now-drawn>pause) || shade.busy && !shadows.needsUpdate) return
    lit.set(x,276,z)
    moved=false; drawn=now
    // At low sun the ground is foreshortened. Leave room for the relief above and below the centre.
    const height=wideHalf*direction.y+260*Math.hypot(direction.x,direction.z)
    aim(sun,lit,wideHalf,height,1100)
    blocks?.shine(sun.shadow.getFrustum())
    // After a jump the map in use holds nothing of what is here.
    if (away>wideHalf/2) shadows.needsUpdate=true
    else shade.due=true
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
    uniforms:{clouds:{value:panorama},offset,sun:{value:direction},hazeFar:haze.hazeFar,hazeGlare:haze.hazeGlare},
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
      uniform vec3 sun, hazeFar, hazeGlare;
      varying vec3 ray;
      varying vec2 coord;
      void main(){
        vec3 d=normalize(ray);
        float beam=max(0.,dot(d,sun));
        vec3 col=texture2D(clouds,coord).rgb;
        col*=vec3(.85,1.02,1.06);
        col+=vec3(1.,.87,.63)*(.35*pow(beam,26.)+1.4*pow(beam,550.));
        // The horizon has the colour that the haze gives to the farthest mountains.
        col=mix(hazeFar+hazeGlare*pow(beam,6.),col,smoothstep(-.012,.105,d.y));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-5
  if (mobile) {
    // The last of the opaque things, where nothing covers it: on the far plane, which only an empty pixel shares.
    sky.renderOrder=2
    sky.material.vertexShader=sky.material.vertexShader.replace('vec4(position,1.);','vec4(position,1.);\n        gl_Position.z=gl_Position.w;')
  }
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
  return {sky,light,setTime,shade}
}
