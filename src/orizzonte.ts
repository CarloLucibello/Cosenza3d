import * as THREE from 'three'
import { contains, valleyTile, type Area } from './areas.ts'
import { night } from './foschia.ts'
import { uniform } from './ricette.ts'

/** The ring of mountains around the valley, written by scripts/orizzonte.py. Its two images are polar around the centre of the valley. */
export const horizon={x:valleyTile.x, z:valleyTile.z, inner:5900, reach:78000}

/** Only the camera of the player sees it: the passes that draw the shadow maps skip this layer. */
export const horizonLayer=1

/** `houses` are x, y, z and side of those of the villages: negative where a light burns at night. */
export type Ring={ positions:Float32Array, index:Uint16Array, sides:[start:number,count:number][], houses:Float32Array }

/**
 * Header of 32-bit words: vertices, houses, then the triangles of each side. After it the vertices, x and z in tens of metres and y in
 * decimetres, the houses, in steps of three metres and in decimetres, and the corners of the triangles.
 */
export function openRing(file:Uint8Array):Ring {
  const {buffer,byteOffset}=file.byteOffset%4?file.slice():file
  const [vertices,count,...triangles]=new Uint32Array(buffer,byteOffset,6), numbers=3*vertices+4*count, start=24+2*(numbers+(numbers&1))
  const packed=new Int16Array(buffer,byteOffset+24,numbers), sides:Ring['sides']=[]
  let from=0
  for (const n of triangles) { sides.push([from,3*n]); from+=3*n }
  if (file.byteLength!==start+2*from) throw new Error('Orizzonte incompleto')
  return {
    positions:Float32Array.from(packed.subarray(0,3*vertices),(v,i)=>i%3===1?v/10:v*10),
    houses:Float32Array.from(packed.subarray(3*vertices),(v,i)=>i%2?v/10:v*3),
    index:new Uint16Array(buffer,byteOffset+start,from),sides
  }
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
export function mountains(ring:Ring,land:THREE.Texture,relief:THREE.Texture,sheets:readonly Area[]=[]) {
  // Phones have the images at half the side: a blur of the same width lies one level lower.
  const compressed=(relief as THREE.CompressedTexture).isCompressedTexture===true, level=Math.log2((land.image as {width:number}).width/4096)
  const group=new THREE.Group(), arrived={value:0}, view=new THREE.Matrix4(), frustum=new THREE.Frustum()
  group.name='Orizzonte'
  const position=new THREE.BufferAttribute(ring.positions,3)
  const outside=sheets.filter(({x,z,width,depth})=> !contains(valleyTile,x-width/2,z-depth/2) || !contains(valleyTile,x+width/2,z+depth/2))
  // The detailed and distant meshes simplify the shared border differently.
  const float=(n:number)=>n.toFixed(1), underSheet=outside.map(({x,z,width,depth})=>{
    const overlap=Math.min(20,width/8,depth/8)
    return `all(lessThanEqual(abs(vPlace.xz-vec2(${float(x)},${float(z)})),vec2(${float(width/2-overlap)},${float(depth/2-overlap)})))`
  }).join(' || ')
  function paint(fading:boolean) {
    const material=new THREE.MeshLambertMaterial({side:THREE.DoubleSide})
    Object.assign(material,{defines:{LAND_BLUR:(5+level).toFixed(1),VALLEY_BLUR:(5.5+level).toFixed(1),RELIEF_SOUTH:compressed?'lean.a':'lean.g',...fading?{FADING:1}:{}}})
    material.customProgramCacheKey=()=>`orizzonte${underSheet}`
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{land:{value:land},relief:{value:relief},valleySheet:uniform('valley'),arrived})
      shader.vertexShader='varying vec3 vPlace;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vPlace=position;')
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+landShader)
        .replace('#include <map_fragment>',`
          ${underSheet?`if (${underSheet}) discard;`:''}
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
  // A house of a village is a few pixels wide: a square that always faces the eye, tiles above and plaster below. At night some are lamps.
  const homes=new THREE.BufferGeometry(), lens={value:1}, pixels={value:1}
  const houses=outside.length?ring.houses.filter((_,i,a)=>{
    const first=i-i%4
    return !outside.some(area=>contains(area,a[first],a[first+2]))
  }):ring.houses
  const points=new THREE.InterleavedBuffer(houses,4)
  homes.setAttribute('position',new THREE.InterleavedBufferAttribute(points,3,0))
  homes.setAttribute('side',new THREE.InterleavedBufferAttribute(points,1,3))
  const villages=new THREE.Points(homes,new THREE.ShaderMaterial({
    transparent:true,lights:true,uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),night,lens,pixels,arrived},
    vertexShader:`
      #include <common>
      #include <lights_pars_begin>
      attribute float side;
      uniform float night, lens, pixels;
      varying vec3 wall, tiles;
      varying float cover, lamp, halo;
      void main() {
        float own=fract(dot(position.xz,vec2(.0371,.0213))), other=fract(own*7.31), high=.5*abs(side)+4.5;
        vec4 eye=viewMatrix*vec4(position+vec3(0.,.5*high,0.),1.);
        float away=length(eye.xyz), size=lens*high/away, burns=side<0.?night:0.;
        vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.), seen=-eye.xyz/away, sun=vec3(0.), top=vec3(0.), sky=vec3(0.);
        #if NUM_DIR_LIGHTS > 0
          sun=directionalLights[0].color*max(0.,.2+.8*dot(seen,directionalLights[0].direction));
          top=directionalLights[0].color*max(0.,dot(up,directionalLights[0].direction));
        #endif
        #if NUM_HEMI_LIGHTS > 0
          sky=getHemisphereLightIrradiance(hemisphereLights[0],up);
        #endif
        wall=mix(vec3(.4,.31,.2),vec3(.47,.43,.37),other)*(.75+.4*own)*(sun+.7*sky)*RECIPROCAL_PI;
        tiles=mix(vec3(.24,.115,.07),vec3(.27,.19,.13),own)*(top+sky)*RECIPROCAL_PI;
        // A light of its own, the same from every side.
        lamp=burns*(.45+.9*own*own)*clamp(9000./away,.3,1.);
        // Nearer than the ground they stand on, which the depth of the far distance cannot tell apart from them.
        eye.xyz*=.98;
        gl_Position=projectionMatrix*eye;
        float glow=max(1.2,.75*pixels)*clamp(13000./away,1.,2.2);
        gl_PointSize=max(max(size,pixels),burns*glow);
        // Smaller than a pixel, a house only tints it.
        cover=min(1.,size*size/(gl_PointSize*gl_PointSize));
        halo=gl_PointSize/glow;
      }`,
    fragmentShader:`
      uniform float arrived;
      varying vec3 wall, tiles;
      varying float cover, lamp, halo;
      void main() {
        vec3 rgb=mix(tiles,wall,smoothstep(.3,.5,gl_PointCoord.y));
        float light=min(1.,8.*lamp)*smoothstep(1.,.1,2.*halo*length(gl_PointCoord-.5));
        gl_FragColor=vec4(mix(rgb,vec3(1.,.74,.47)*lamp,light),max(cover,light)*arrived);
        #include <colorspace_fragment>
      }`
  }))
  villages.name='Paesi'
  villages.frustumCulled=false
  villages.layers.set(horizonLayer)
  group.add(villages)
  let since:number|undefined
  /** `height` is that of the picture, in pixels. */
  function update(camera:THREE.PerspectiveCamera,now:number,height:number,atOnce=false) {
    lens.value=.5*height*camera.projectionMatrix.elements[5]
    // No smaller than a pixel of a screen of 540 lines.
    pixels.value=Math.max(1,height/540)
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
  samples.add(new THREE.Mesh(sides[0].mesh.geometry,steady),new THREE.Mesh(sides[0].mesh.geometry,fading),new THREE.Points(homes,villages.material))
  return {group,samples,update}
}
