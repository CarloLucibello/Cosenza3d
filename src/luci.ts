import * as THREE from 'three'
import { cityTile } from './areas.ts'
import { shareWithLit, skyGrid, tall, wide } from './cielo.ts'
import { night } from './foschia.ts'
import { lampKinds, openLamp, tints, type Span } from './lampada.ts'
import { uniform } from './ricette.ts'

/**
 * The light of the lamps on the ground, as a map seen from above: on the left half a square around the player, on the right the whole city.
 * Red is the street lamps, green the floodlights of the monuments. However many the lamps, a pixel reads the map once.
 */
const map=uniform<THREE.Texture>('luci-mappa'), near=uniform<THREE.Vector4>('luci-vicino')
near.value=new THREE.Vector4(0,0,1,0)
/** The part of its width and of its height that the first half takes: see `streetLamps`. */
const halves=uniform<THREE.Vector2>('luci-meta')
halves.value=new THREE.Vector2(.5,1)
/** The bridge of Calatrava: start and direction of the axis; length, half width and heights of the ends; crown of the deck, foot and height of the mast. */
const spanAxis=uniform<THREE.Vector4>('campata-asse'), spanDeck=uniform<THREE.Vector4>('campata-impalcato'), spanMast=uniform<THREE.Vector3>('campata-pilone')
spanAxis.value=new THREE.Vector4(); spanDeck.value=new THREE.Vector4(); spanMast.value=new THREE.Vector3()

const west=cityTile.x-cityTile.width/2, north=cityTile.z-cityTile.depth/2
// Sodium in the old town, newer and whiter lamps in most of the rest: the same rule for the dots and for the light on the ground.
const amber=[1,.56,.22], pale=[1,.8,.58], town=[60,60,520,980]
const f=(v:number)=>v.toFixed(3), rgb=(c:number[])=>`vec3(${c.map(f).join(',')})`

/** Lights every lit material with the map, at night. Call it after `hideSky` and before the materials are made. */
export function lightStreets() {
  const empty=new THREE.DataTexture(new Uint8Array(4),1,1)
  empty.needsUpdate=true
  map.value=empty
  const chunks=THREE.ShaderChunk
  if (chunks.aomap_pars_fragment.includes('lampLight')) return
  chunks.aomap_pars_fragment+=`
uniform sampler2D lampLight;
uniform vec4 lampNear, spanAxis, spanDeck;
uniform vec3 spanMast;
uniform vec2 lampHalves;
uniform float lampsOn;
// The light on the bridge, s metres along its axis and t beside it.
float spanLight(float s,float t,float y,vec3 facing) {
  float part=clamp(s/spanDeck.x,0.,1.), rise=y-mix(spanDeck.z,spanDeck.w,part)-spanMast.x*sin(3.14159*part), foot=s-spanMast.y;
  if (rise<-3.) return 0.;
  // From the railings light falls on the pavements, and less and less on the lanes.
  float band=exp(-max(0.,spanDeck.y-abs(t))/2.6);
  float low=(facing.y>.5?.1+1.1*band+.9*exp(-(foot*foot+t*t)/90.):facing.y<-.3?.07:.12+.4*band)*(1.-smoothstep(1.3,2.,rise))*(1.-smoothstep(0.,6.,abs(s-.5*spanDeck.x)-.5*spanDeck.x+4.));
  // Each face of the mast has its spotlight, on the deck in front of it.
  vec2 side=vec2(dot(facing.xz,spanAxis.zw),dot(facing.xz,vec2(-spanAxis.w,spanAxis.z)));
  float beam=(.2+.8*clamp(dot(normalize(vec3(side*9.,-max(rise,0.)-.5)),vec3(side,facing.y)),0.,1.))/(1.+rise*rise/420.)*(1.-.6*max(rise,0.)/spanMast.z);
  return low+2.6*beam*smoothstep(1.3,2.,rise);
}
`
  chunks.aomap_fragment+=`
  #if defined(LAMBERT) || defined(PHONG)
  if (lampsOn>0.) {
    vec3 facing=normal*mat3(viewMatrix), place=cameraPosition-vViewPosition*mat3(viewMatrix);
    #ifdef ON_GROUND
    float rise=5.*smoothstep(.93,.6,facing.y);
    #else
    float rise=place.y-${skyGrid.base}.-texture2D(skyGround,((place.xz-vec2(${west}.,${north}.))/${skyGrid.step*skyGrid.coarse}.+.5)/vec2(${wide}.,${tall}.)).r;
    #endif
    float bridge=0.;
    #ifndef ON_GROUND
    vec2 along=place.xz-spanAxis.xy;
    along=vec2(dot(along,spanAxis.zw),dot(along,vec2(-spanAxis.w,spanAxis.z)));
    if (along.x>-2. && along.x<spanDeck.x+2. && abs(along.y)<spanDeck.y+1.) bridge=spanLight(along.x,along.y,place.y,facing);
    #endif
    // Two metres out of the wall: what is lit is the side towards the lamp.
    place.xz+=2.2*facing.xz;
    vec2 all=(place.xz-vec2(${west}.,${north}.))/vec2(${cityTile.width}.,${cityTile.depth}.), here=(place.xz-lampNear.xy)*lampNear.z;
    float rim=min(min(here.x,here.y),1.-max(here.x,here.y)), close=smoothstep(.03,.09,rim)*lampNear.w;
    vec2 lamp=vec2(0.);
    vec2 shore=(.5-abs(all-.5))*vec2(${cityTile.width}.,${cityTile.depth}.);
    float mapped=max(close,smoothstep(0.,150.,min(shore.x,shore.y)));
    if (close<1. && mapped>0.) lamp=textureLod(lampLight,vec2(mix(lampHalves.x+.001,.999,all.x),all.y),0.).rg*mapped;
    if (close>0.) lamp=mix(lamp,textureLod(lampLight,here*lampHalves,0.).rg,close);
    // Lamps hang at five or six metres: less and less light reaches the upper floors, and none the roofs.
    #ifdef LEAVES
    // A crown takes in the light of its lamp all through, whichever way its leaves look.
    float street=.3*pow(lamp.r,.42)*exp(-max(0.,rise-5.)/5.);
    #else
    float street=lamp.r*exp(-max(0.,rise-4.)/6.5)*(1.-max(facing.y,0.)*smoothstep(4.5,7.,rise))*(.86+.14*facing.y);
    #endif
    // The stronger a floodlight, the higher it reaches. At full strength it is on a bridge: it lights what stands there at any height, and not the ground below.
    float deck=smoothstep(.85,1.,lamp.g);
    float flood=lamp.g*exp(-max(rise,0.)*(1.-lamp.g)/8.)*mix(1.-.72*abs(facing.y),.62-.12*facing.y+.33*min(0.,facing.y),deck);
    #ifdef ON_GROUND
    flood*=1.-deck;
    #endif
    float away=smoothstep(${town[2]}.,${town[3]}.,distance(place.xz,vec2(${town[0]}.,${town[1]}.)));
    vec3 tone=mix(${rgb(amber)},${rgb(pale)},away*(.55+.45*sin(place.x/83.+1.7*sin(place.z/143.))*sin(place.z/107.+1.3*sin(place.x/171.))));
    tone=mix(tone,vec3(1.,.9,.77),deck*away);
    #ifdef LEAVES
    // In the dark the eye tells neither the greens nor the light crowns from the dark ones.
    float grey=max(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)),.004);
    vec3 even=mix(vec3(1.),mix(vec3(1.),grey/max(diffuseColor.rgb,vec3(.3*grey)),.5)*clamp(sqrt(.07/grey),.5,1.5),lampsOn);
    reflectedLight.indirectDiffuse*=even;
    reflectedLight.directDiffuse*=even;
    #endif
    // These lamps hold little green: leaves and grass turn to olive and straw under them.
    vec3 own=diffuseColor.rgb, seen=mix(own,dot(own,vec3(.2126,.7152,.0722))*vec3(.98,.78,.56),clamp(4.5*(1.-max(own.r,own.b)/max(own.g,.001)),0.,.9));
    reflectedLight.indirectDiffuse+=((10.5*street+2.8*flood)*tone+bridge*vec3(1.,.93,.82))*lampsOn*BRDF_Lambert(seen);
    #ifdef ON_GROUND
    reflectedLight.indirectDiffuse+=laneGlow*(1.-mapped)*diffuseColor.rgb;
    #endif
  }
  #endif
  `
  shareWithLit({lampLight:map,lampNear:near,lampHalves:halves,spanAxis,spanDeck,spanMast,lampsOn:night})
}

const pools={
  vertexShader:`
    attribute vec3 lamp, bank;
    uniform vec4 frame;
    uniform vec2 texels;
    varying vec3 vLamp, vBank;
    varying vec2 vSpread;
    void main() {
      vLamp=lamp;
      vBank=bank;
      vec2 at=(position.xz-frame.xy)*frame.zw;
      vec2 across=2.*lamp.y*frame.zw*texels;
      gl_PointSize=max(across.x,across.y)+2.;
      vSpread=gl_PointSize/(frame.zw*texels);
      gl_Position=lamp.x>${lampKinds.indexOf('flood')}.5 || lamp.y<.1?vec4(2.,2.,2.,1.):vec4(2.*at-1.,0.,1.);
    }`,
  fragmentShader:`
    varying vec3 vLamp, vBank;
    varying vec2 vSpread;
    void main() {
      vec2 away=(gl_PointCoord-.5)*vSpread;
      float r2=dot(away,away), left=max(0.,1.-r2/(vLamp.y*vLamp.y));
      bool flood=vLamp.x>${lampKinds.indexOf('flood')-1}.5;
      // Along the roads outside the city the pools are wide enough to touch.
      float narrow=abs(vLamp.x-${lampKinds.indexOf('road')}.)<.5?.16:.034;
      gl_FragColor=vec4(flood?vec2(0.,left*vLamp.z):vec2(left*left*vLamp.z/(1.+r2/(narrow*vLamp.y*vLamp.y)),0.),0.,1.);
      gl_FragColor.rgb*=1.-smoothstep(vBank.z-1.,vBank.z+2.,dot(vec2(away.x,-away.y),vBank.xy));
    }`
}

// Metres across the glow of each kind, its strength, and how bright it stays once smaller than a pixel.
const glow=[[1.05,1],[.95,.95],[.62,.75],[.95,.95],[1.05,.95],[0,0],[1,.6],[1.3,1.1]]
const sparks={
  vertexShader:`
    attribute vec3 lamp, tone;
    uniform float focal, smallest;
    uniform vec2 range;
    varying vec4 vTone;
    varying float vFar;
    const vec2 glow[${glow.length}]=vec2[${glow.length}](${glow.map(g=>`vec2(${g.map(f)})`)});
    void main() {
      vec4 seen=modelViewMatrix*vec4(position,1.);
      float d=length(seen.xyz);
      vec2 own=glow[int(lamp.x+.5)];
      // Small red bulbs on strings, with no pool of their own.
      if (lamp.x==${lampKinds.indexOf('globe')}. && lamp.y==0. && tone.g<.1) own.x=.18;
      float size=2.6*own.x*focal/d, drawn=max(size,smallest);
      vFar=1.-min(1.,.35*size/smallest);
      vTone=vec4(tone,own.y*lamp.z*pow(size/drawn,.3));
      // Without a post, a dot would hang in the air.
      if (lamp.x>${lampKinds.indexOf('bare')-1}.5 && lamp.x<${lampKinds.indexOf('road')}.5) vTone.a*=smoothstep(30.,75.,d);
      gl_PointSize=drawn;
      // In front of its own lamp and of the wall behind it.
      seen.xyz*=1.-min(.9,.5+.0025*d)/d;
      gl_Position=d<range.x || d>=range.y || own.y==0.?vec4(2.,2.,2.,1.):projectionMatrix*seen;
    }`,
  fragmentShader:`
    uniform float lit;
    varying vec4 vTone;
    varying float vFar;
    void main() {
      float r=2.*length(gl_PointCoord-.5);
      if (r>1.) discard;
      float core=1.-smoothstep(mix(.07,.2,vFar),mix(.27,1.,vFar),r), halo=pow(1.-r,2.6);
      gl_FragColor=vec4((mix(vTone.rgb,vec3(1.,.93,.8),.5*core*(1.-.6*vFar))*(1.6*core+.6*halo))*vTone.a*lit,1.);
      #include <colorspace_fragment>
    }`
}

/** The lamps of the city: `load` brings the list the first time that it gets dark. */
export function streetLamps(scene:THREE.Scene,renderer:THREE.WebGLRenderer,mobile:boolean,load:()=>Promise<{words:ArrayLike<number>,span?:Span}>) {
  // The square around the player on the left, the city on the right.
  const city=1024, side=mobile?512:city, span=mobile?900:1400
  const target=new THREE.WebGLRenderTarget(side+city,city,{format:THREE.RGFormat,depthBuffer:false})
  const geometry=new THREE.BufferGeometry(), blank=()=>new THREE.BufferAttribute(new Float32Array(3),3)
  for (const name of ['position','lamp','tone','bank']) geometry.setAttribute(name,blank())
  const focal={value:1}, smallest={value:2}, additive={transparent:true,blending:THREE.AdditiveBlending} as const
  // From afar a lamp is a dot nearer than what is behind it, and the air must know. The halo of those nearby is only light.
  const dots=[[0,260],[260,Infinity]].map(([from,to],i)=>{
    const points=new THREE.Points(geometry,new THREE.ShaderMaterial({...sparks,...additive,depthWrite:i===1,uniforms:{focal,smallest,lit:night,range:{value:new THREE.Vector2(from,to===Infinity?1e9:to)}}}))
    points.name='Luci'
    points.frustumCulled=false
    points.visible=false
    points.renderOrder=20+i
    scene.add(points)
    return points
  })
  const frame={value:new THREE.Vector4()}, texels={value:new THREE.Vector2()}
  const above=new THREE.Scene(), eye=new THREE.Camera()
  const splats=new THREE.Points(geometry,new THREE.ShaderMaterial({...pools,...additive,depthTest:false,depthWrite:false,uniforms:{frame,texels}}))
  splats.frustumCulled=false
  above.add(splats)

  function paint(whole:boolean,x:number,z:number,width:number,depth:number) {
    const wide=whole?city:side
    frame.value.set(x,z,1/width,1/depth)
    texels.value.setScalar(wide)
    target.viewport.set(whole?side:0,0,wide,wide)
    target.scissor.copy(target.viewport)
    target.scissorTest=true
    // The map of the shadows waits for its own turn.
    const {shadowMap}=renderer, {needsUpdate}=shadowMap
    shadowMap.needsUpdate=false
    renderer.setRenderTarget(target)
    renderer.render(above,eye)
    renderer.setRenderTarget(null)
    shadowMap.needsUpdate=needsUpdate
  }

  let asked:Promise<void>|undefined, here=false
  const centre=new THREE.Vector2(Infinity,0), size=new THREE.Vector2(), known=lampKinds.length
  function fill({words,span:bridge}:{words:ArrayLike<number>,span?:Span}) {
    const n=words.length/4, bank=new Float32Array(3*n), position=new Float32Array(3*n), lamp=new Float32Array(3*n), tone=new Float32Array(3*n)
    const colours:Record<string,number[]>={amber,white:[.86,.93,1],violet:[.45,.35,1],red:[1,.05,.03]}
    for (let i=0;i<n;i++) {
      const {x,y,z,kind,radius,strength,tint,turn,bank:edge}=openLamp(words,i), own=colours[tints[tint]]
      if (kind>=known) continue
      position.set([x,y,z],3*i)
      bank.set([Math.cos(Math.PI*turn/8),Math.sin(Math.PI*turn/8),Math.min(edge,1e3)],3*i)
      lamp.set([kind,radius,strength],3*i)
      // Beyond the town the lamps are of every age.
      const mix=lampKinds[kind]==='far'?((x*12.9898+z*78.233)%1+1)%1:THREE.MathUtils.smoothstep(Math.hypot(x-town[0],z-town[1]),town[2],town[3])*
        (.55+.45*Math.sin(x/83+1.7*Math.sin(z/143))*Math.sin(z/107+1.3*Math.sin(x/171)))
      tone.set(own??amber.map((v,c)=>v+(pale[c]-v)*mix),3*i)
    }
    for (const [name,array] of Object.entries({position,lamp,tone,bank})) geometry.setAttribute(name,new THREE.BufferAttribute(array,3))
    here=true
    centre.x=Infinity
    paint(true,west,north,cityTile.width,cityTile.depth)
    map.value=target.texture
    halves.value.set(side/(side+city),side/city)
    if (!bridge) return
    spanAxis.value.set(...bridge.west,...bridge.along)
    spanDeck.value.set(bridge.length,bridge.half,...bridge.ends)
    spanMast.value.set(bridge.crown,bridge.foot,bridge.height)
  }
  /** Asks for the lamps, once. */
  const ready=()=>asked??=load().then(fill,error=>{ console.warn('Lampioni non disponibili',error); asked=undefined })

  function update(at:THREE.Vector3,camera:THREE.PerspectiveCamera) {
    const on=night.value>0
    for (const d of dots) d.visible=on && here
    if (!on) return
    void ready()
    if (!here) return
    renderer.getDrawingBufferSize(size)
    focal.value=.5*size.y*camera.projectionMatrix.elements[5]
    smallest.value=Math.max(2.6,size.y/300)
    if (Math.hypot(at.x-centre.x,at.z-centre.y)<.05*span) return
    // Whole texels, so that the pools do not swim as the square follows the player.
    const texel=span/side, x=Math.round(at.x/texel)*texel, z=Math.round(at.z/texel)*texel
    centre.set(x,z)
    near.value.set(x-span/2,z-span/2,1/span,1)
    paint(false,x-span/2,z-span/2,span,span)
  }
  return {update,ready}
}
