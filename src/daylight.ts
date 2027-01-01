import * as THREE from 'three'
import { awakeAt, dawnAt, fullDay, hourAt, type Hour } from './crepuscolo.ts'
import { awake, glowward, haze, night, skylight, sunward as direction } from './foschia.ts'
import { moonAt, sunAt } from './sun.ts'
import { compareInHardware, type Shade } from './ombre.ts'
import { uniform } from './ricette.ts'

// Extinction of red, green and blue for one more atmosphere along the ray, and the path at 45°.
const extinction=[.1,.16,.28], reference=1.41

const deg=180/Math.PI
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

/**
 * The sky from the first gold of the evening to the night, and back. The panorama of a summer noon only says where the clouds are; they take
 * the light from below. `beam` is the cosine of the angle from the sun, which may have set.
 */
const evening=/* glsl */`
  uniform vec3 zenith, horizon, glow, rose, cloudLit, cloudShade, moon;
  uniform float dusk, stars;
  uniform mat3 heavens;

  vec3 h33(vec3 p) { p=fract(p*vec3(.1031,.103,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }

  // One star at most in each cell of a cube around the eye. None is thinner than a pixel, or it would blink.
  float starry(vec3 d) {
    vec3 a=abs(d);
    float side=max(a.x,max(a.y,a.z));
    vec3 face=step(vec3(side),a), p=d/side*34.;
    vec2 q=face.x>.5?p.yz:face.y>.5?p.xz:p.xy;
    vec2 cell=floor(q);
    vec3 h=h33(vec3(cell,dot(face,vec3(17.,59.,101.))+dot(sign(d)*face,vec3(7.))));
    float bright=pow(h.z,22.);
    vec2 off=q-cell-.2-.6*h.xy;
    float pixel=max(length(fwidth(q)),.001);
    float size=max(.03+.03*bright,.7*pixel);
    return bright*(1.-smoothstep(.3*size,size,length(off)))*min(1.,.004/(size*size));
  }

  // The colours of the photograph come in blocks, which strong lights would show: they are read from a blur of it, and the outline from its light.
  // Not from its smaller levels, which on the phone have larger blocks.
  float puffs(vec2 at) {
    vec2 a=vec2(5.2,2.1)/vec2(4096.,1024.), b=vec2(-2.1,5.2)/vec2(4096.,1024.);
    vec3 blur=.25*(texture2D(clouds,at+a).rgb+texture2D(clouds,at-a).rgb+texture2D(clouds,at+b).rgb+texture2D(clouds,at-b).rgb);
    float fine=texture2D(clouds,at).g/max(blur.g,.02)-1.;
    return smoothstep(.72,.95,blur.r/max(blur.b,.02)+.7*fine);
  }

  vec3 twilight(vec3 d,vec3 photo,float beam) {
    float up=max(d.y,0.), toward=clamp(.5+.5*dot(normalize(d.xz+1e-5),normalize(sun.xz+1e-5)),0.,1.);
    // On the side of the sun fire on the horizon, rose above it, then blue. On the other side the shadow of the Earth.
    float side=pow(toward,3.4)*(1.-stars), fire=exp(-up*mix(8.5,6.,side)), flush=exp(-up*3.7)-fire;
    // By night the lamps of the city warm the air over it.
    vec3 low=mix(horizon,glow,side)+vec3(.022,.013,.003)*stars;
    vec3 sky=mix(mix(zenith,horizon,exp(-up*mix(4.6,8.5,stars))),glow*fire+rose*flush+zenith*(1.-fire-flush),side)+vec3(.022,.013,.003)*stars*exp(-up*13.);
    float mask=puffs(coord), cloud=mask*smoothstep(.0,.16,d.y), bright=smoothstep(.55,1.,photo.g);
    // Lit from below while the sun is there: brightest where two degrees lower there is no cloud. At night the moon silvers them.
    float belly=1.-.75*puffs(coord-vec2(0.,.022));
    vec3 puff=mix(cloudShade,cloudLit,mix((.1+.9*pow(toward,1.8))*mix(belly,1.-.4*bright,.25),(.25+.75*pow(1.-toward,2.))*bright,stars));
    // The sun turns to a disc that the eye can bear as it goes down.
    float gap=acos(min(beam,1.)), down=1.-smoothstep(.03,.25,sun.y);
    sky+=glow*(.22*pow(beam,60.)+.8*pow(beam,900.))*smoothstep(-.04,.02,sun.y);
    sky+=mix(vec3(2.6,2.2,1.5),vec3(2.2,1.15,.38),down)*(1.-smoothstep(.0085,.0085+max(.0015,1.5*fwidth(gap)),gap));
    if (stars>0. && d.y>.0) {
      sky+=vec3(.8,.9,1.)*(1.-smoothstep(.02,.25,mask))*(starry(heavens*d)*stars*smoothstep(.02,.3,d.y)*2.2);
      // The moon, a little larger than the real one, with its seas.
      float off=acos(clamp(dot(d,moon),-1.,1.));
      vec3 disc=vec3(1.,.95,.84);
      vec2 on=vec2(dot(d,normalize(vec3(-moon.z,0.,moon.x))),d.y-moon.y)/.0075;
      float seas=smoothstep(.2,.75,length(on-vec2(-.25,.3)))*smoothstep(.1,.5,length(on-vec2(.38,.12)))*smoothstep(.1,.42,length(on-vec2(-.35,-.32)));
      float edge=fwidth(off);
      sky+=stars*(disc*(.35+.55*seas)*(1.-smoothstep(.0075-edge,.0075+edge,off))+vec3(.5,.68,1.)*(.08*exp(-off*24.)+.03*exp(-off*4.5)));
    }
    sky=mix(sky,puff,cloud*.9);
    // Close to the horizon the colour comes near to that of the air in front of the last mountains.
    vec3 mist=mix(hazeFar+hazeGlare*pow(beam,6.),low,.45);
    return mix(mist,sky,smoothstep(-.012,mix(.105,.05,dusk),d.y));
  }
`

export function daylight(scene:THREE.Scene,mobile:boolean,panorama:THREE.Texture,hour:number,date:string) {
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
  const tone={
    zenith:{value:new THREE.Color()}, horizon:{value:new THREE.Color()}, glow:{value:new THREE.Color()}, rose:{value:new THREE.Color()},
    cloudLit:{value:new THREE.Color()}, cloudShade:{value:new THREE.Color()},
    dusk:{value:0}, stars:{value:0}, moon:{value:new THREE.Vector3()}, heavens:{value:new THREE.Matrix3()}
  }
  // Only down to 20 degrees under the horizon: the ground hides what is below. Its rows are 3.5 degrees apart, and its
  // columns 7.5: the lookup in the panorama is exact at the corners and moves by less than 0.1 degree between them.
  const reach=Math.PI*110/180
  const sky=new THREE.Mesh(new THREE.SphereGeometry(9400,48,31,0,2*Math.PI,0,reach),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    uniforms:{clouds:{value:panorama},offset,sun:{value:glowward},hazeFar:haze.hazeFar,hazeGlare:haze.hazeGlare,...tone},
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
      ${evening}
      void main(){
        vec3 d=normalize(ray);
        float beam=max(0.,dot(d,sun));
        vec3 photo=texture2D(clouds,coord).rgb, col=photo;
        col*=vec3(.85,1.02,1.06);
        col+=vec3(1.,.87,.63)*(.35*pow(beam,26.)+1.4*pow(beam,550.));
        // The horizon has the colour that the haze gives to the farthest mountains.
        col=mix(hazeFar+hazeGlare*pow(beam,6.),col,smoothstep(-.012,.105,d.y));
        if (dusk>0.) col=mix(col,twilight(d,photo,beam),dusk);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
        ${mobile?`// Phones draw in eight bits: a dark sky would show the steps.
        if (dusk>0.) gl_FragColor.rgb+=(fract(52.983*fract(dot(gl_FragCoord.yx+31.,vec2(.0671106,.0058372))))-.5)/255.;`:''}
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

  const colour=(c:THREE.Color)=>c.toArray() as [number,number,number], blank:[number,number,number]=[0,0,0]
  const day:Hour={sky:blank,ground:blank,zenith:[.2,.37,.7],horizon:[.6,.7,.8],glow:[.9,.88,.8],rose:[.7,.78,.85],lit:[1,.95,.88],shade:[.7,.7,.72],
    near:colour(haze.hazeNear.value),far:colour(haze.hazeFar.value),glare:colour(haze.hazeGlare.value),dusk:0,mirror:[1,1,1]}
  const above=colour(air.color), below=colour(air.groundColor), pole=new THREE.Vector3(0,Math.sin(39.3/deg),-Math.cos(39.3/deg)), turn=new THREE.Matrix4()
  const aimAt=(v:THREE.Vector3,{altitude,bearing}:{altitude:number,bearing:number})=>v.set(Math.sin(bearing)*Math.cos(altitude),Math.sin(altitude),-Math.cos(bearing)*Math.cos(altitude))
  const {smoothstep}=THREE.MathUtils

  function setTime(hour:number) {
    const place=sunAt(hour,date), {altitude}=place, height=altitude*deg
    aimAt(glowward,place)
    aimAt(tone.moon.value,moonAt(hour,date))
    offset.value=.59509+.5-Math.atan2(glowward.z,glowward.x)/(2*Math.PI)
    // Between one light and the other both are off.
    direction.copy(height>-4?glowward:tone.moon.value)

    // A camera would open up as the light falls, up to a point.
    const dawn=dawnAt(hour), clean=dawn*(1-smoothstep(height,8,25))
    const exposure=(.714/Math.sin(Math.max(altitude,5/deg)))**.3
    if (height>-4) {
      // Low sun crosses more air: it is dimmer and warmer. Near the horizon the ray bends along with the air, and then the mountains hide it.
      const thickness=height>fullDay?1/Math.sin(altitude):1/(Math.sin(Math.max(0,altitude))+.50572*(Math.max(0,height)+6.07995)**-1.6364)
      // The air of the morning takes less.
      const path=(thickness-reference)*(1-.38*clean)
      sun.color.setRGB(...extinction.map((k,i)=>warm[i]*Math.exp(-k*path)) as [number,number,number])
      sun.intensity=4.3*exposure*smoothstep(height,.5,5.5)*(1-.3*clean)
    } else {
      sun.color.setRGB(.5,.7,1)
      sun.intensity=.32*smoothstep(-height,5.5,14)
    }
    day.sky=above.map(v=>2.2*exposure*v) as typeof blank
    day.ground=below.map(v=>2.2*exposure*v) as typeof blank
    const now=hourAt(height,day,dawn)
    haze.hazeMist.value=.62*dawn*smoothstep(height,-9,-2)*(1-smoothstep(height,8,20))
    if (height>=fullDay) {
      air.color.setRGB(...above)
      air.groundColor.setRGB(...below)
      air.intensity=2.2*exposure
    } else {
      air.color.setRGB(...now.sky)
      air.groundColor.setRGB(...now.ground)
      air.intensity=1
    }
    haze.hazeNear.value.setRGB(...now.near)
    haze.hazeFar.value.setRGB(...now.far)
    haze.hazeGlare.value.setRGB(...now.glare)
    skylight.value.setRGB(...now.mirror)
    tone.zenith.value.setRGB(...now.zenith)
    tone.horizon.value.setRGB(...now.horizon)
    tone.glow.value.setRGB(...now.glow)
    tone.rose.value.setRGB(...now.rose)
    tone.cloudLit.value.setRGB(...now.lit)
    tone.cloudShade.value.setRGB(...now.shade)
    tone.dusk.value=now.dusk
    tone.stars.value=1-smoothstep(height,-13,-5)
    tone.heavens.value.setFromMatrix4(turn.makeRotationAxis(pole,hour*Math.PI/12))
    night.value=1-smoothstep(height,-5,1)
    awake.value.set(...awakeAt(hour))
    moved=true
  }
  setTime(hour)
  return {sky,light,setTime,shade}
}
