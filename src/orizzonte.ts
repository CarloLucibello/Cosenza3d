import * as THREE from 'three'
import { valleyTile } from './areas.ts'
import { night } from './foschia.ts'
import { uniform } from './ricette.ts'

/** The ring of mountains around the valley, written by scripts/orizzonte.py. Its two images are polar around the centre of the valley. */
export const horizon={x:valleyTile.x, z:valleyTile.z, inner:5900, reach:78000}

/** Only the camera of the player sees it: the passes that draw the shadow maps skip this layer. */
export const horizonLayer=1

/** `lamps` are the lights of the villages. */
export type Ring={ positions:Float32Array, index:Uint16Array, sides:[start:number,count:number][], lamps:Float32Array }

/** Header of 32-bit words: vertices, lamps, then the triangles of each side. After it x and z in tens of metres, y in decimetres, and the corners. */
export function openRing(file:ArrayBuffer):Ring {
  const [vertices,lamps,...triangles]=new Uint32Array(file,0,6), numbers=3*(vertices+lamps), start=24+2*(numbers+(numbers&1))
  const places=Float32Array.from(new Int16Array(file,24,numbers),(v,i)=>i%3===1?v/10:v*10), sides:Ring['sides']=[]
  let from=0
  for (const count of triangles) { sides.push([from,3*count]); from+=3*count }
  if (file.byteLength!==start+2*from) throw new Error('Orizzonte incompleto')
  return {positions:places.slice(0,3*vertices),lamps:places.slice(3*vertices),index:new Uint16Array(file,start,from),sides}
}

const {x,z,inner,reach}=horizon, half=[valleyTile.width/2,valleyTile.depth/2]
const landShader=/* glsl */`
  uniform sampler2D land, relief, valleySheet;
  uniform float arrived;
  varying vec3 vPlace;

  vec2 around(vec2 p) { return vec2(atan(p.x,-p.y)/6.2831853+.5,log(length(p)/${inner}.)/${Math.log(reach/inner).toFixed(6)}); }
`
const landColour=/* glsl */`
  vec2 place=vPlace.xz-vec2(${x}.,${z}.);
  vec2 at=around(place);
  // The angle jumps by a turn due south: there the derivatives are those of the same angle counted from the north.
  vec2 atDx=dFdx(at), atDy=dFdy(at);
  atDx.x-=floor(atDx.x+.5);
  atDy.x-=floor(atDy.x+.5);
  diffuseColor.rgb=textureGrad(land,at,atDx,atDy).rgb;
  // Along the border it takes the brightness and the tint of the valley, and keeps its own detail.
  vec2 edge=clamp(place,-vec2(${half[0]-100}.,${half[1]-100}.),vec2(${half[0]-100}.,${half[1]-100}.));
  float away=length(place-edge);
  if (away<3500.) {
    vec3 own=textureLod(land,around(clamp(place,-vec2(${half[0]}.,${half[1]}.),vec2(${half[0]}.,${half[1]}.))),LAND_BLUR).rgb;
    vec3 theirs=textureLod(valleySheet,.5+edge/vec2(${2*half[0]}.,-${2*half[1]}.),VALLEY_BLUR).rgb;
    diffuseColor.rgb*=mix(clamp((theirs+.004)/(own+.004),.4,2.5),vec3(1.),smoothstep(0.,3500.,away));
  }
`

/** The mountains, once their files are here, with the images not yet uploaded. `update` hides the sides out of view and brings in the ones that have just arrived. */
export function mountains(ring:Ring,land:THREE.Texture,relief:THREE.Texture) {
  // Phones have the images at half the side: a blur of the same width lies one level lower.
  const compressed=(relief as THREE.CompressedTexture).isCompressedTexture===true, level=Math.log2((land.image as {width:number}).width/4096)
  const group=new THREE.Group(), arrived={value:0}, view=new THREE.Matrix4(), frustum=new THREE.Frustum()
  group.name='Orizzonte'
  const position=new THREE.BufferAttribute(ring.positions,3)
  function paint(fading:boolean) {
    const material=new THREE.MeshLambertMaterial({side:THREE.DoubleSide})
    Object.assign(material,{defines:{LAND_BLUR:(5+level).toFixed(1),VALLEY_BLUR:(5.5+level).toFixed(1),RELIEF_SOUTH:compressed?'lean.a':'lean.g',...fading?{FADING:1}:{}}})
    material.customProgramCacheKey=()=>'orizzonte'
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{land:{value:land},relief:{value:relief},valleySheet:uniform('valley'),arrived})
      shader.vertexShader='varying vec3 vPlace;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vPlace=position;')
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+landShader)
        .replace('#include <map_fragment>',`
          #ifdef FADING
          if (fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=arrived) discard;
          #endif
          ${landColour}`)
        .replace('#include <normal_fragment_begin>',`
          vec4 lean=textureGrad(relief,at,atDx,atDy);
          vec2 slope=2.*vec2(lean.r,RELIEF_SOUTH)-1.;
          // Steeper than they are: the two sides of a ravine cancel out over a texel, and the haze takes most of what is left.
          vec3 normal=normalize(mat3(viewMatrix)*vec3(1.6*slope.x,sqrt(max(.05,1.-dot(slope,slope))),1.6*slope.y));`)
        // The share of the sky seen between the houses says nothing out here.
        .replace('#include <aomap_fragment>','')
    }
    return material
  }
  const steady=paint(false), fading=paint(true), sides=ring.sides.map(([start,count])=>{
    const geometry=new THREE.BufferGeometry(), box=new THREE.Box3(), corner=new THREE.Vector3()
    geometry.setAttribute('position',position)
    geometry.setIndex(new THREE.BufferAttribute(ring.index.slice(start,start+count),1))
    for (let i=start;i<start+count;i++) box.expandByPoint(corner.fromArray(ring.positions,3*ring.index[i]))
    geometry.boundingSphere=box.getBoundingSphere(new THREE.Sphere())
    const mesh=new THREE.Mesh(geometry,fading)
    // After the city, which hides most of it.
    mesh.renderOrder=1
    mesh.frustumCulled=false
    mesh.layers.set(horizonLayer)
    group.add(mesh)
    return {mesh,box}
  })
  const points=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(ring.lamps,3)), pixels={value:1}
  const lights=new THREE.Points(points,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{night,pixels},
    vertexShader:`
      uniform float night, pixels;
      varying vec3 shine;
      void main() {
        vec4 eye=modelViewMatrix*vec4(position,1.);
        float away=length(eye.xyz), own=fract(dot(position.xz,vec2(.0371,.0213)));
        shine=mix(vec3(1.,.62,.28),vec3(1.,.86,.66),own)*(.45+.9*own*own)*night*clamp(9000./away,.3,1.);
        // Nearer than the ground they stand on, which the depth of the far distance cannot tell apart from them.
        eye.xyz*=.98;
        gl_Position=projectionMatrix*eye;
        gl_PointSize=pixels*clamp(13000./away,1.,2.2);
      }`,
    fragmentShader:`
      varying vec3 shine;
      void main() {
        gl_FragColor=vec4(shine*smoothstep(1.,.1,2.*length(gl_PointCoord-.5)),1.);
        #include <colorspace_fragment>
      }`
  }))
  lights.name='Luci dei paesi'
  lights.frustumCulled=false
  lights.layers.set(horizonLayer)
  group.add(lights)
  let since:number|undefined
  function update(camera:THREE.PerspectiveCamera,now:number,atOnce=false,pixelRatio=1) {
    pixels.value=Math.max(1,1.2*pixelRatio)
    lights.visible=night.value>.01
    since??=atOnce?-Infinity:now
    if (arrived.value<1) {
      arrived.value=Math.min(1,(now-since)/700)
      if (arrived.value===1) for (const {mesh} of sides) mesh.material=steady
    }
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for (const {mesh,box} of sides) mesh.visible=frustum.intersectsBox(box)
  }
  // Both programs are compiled before the group enters the scene.
  const samples=new THREE.Group()
  samples.add(new THREE.Mesh(sides[0].mesh.geometry,steady),new THREE.Mesh(sides[0].mesh.geometry,fading),new THREE.Points(points,lights.material))
  return {group,samples,update}
}
