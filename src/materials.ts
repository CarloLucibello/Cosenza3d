import * as THREE from 'three'
import { random } from './geo.ts'
import { paintInsegne, paintPalazzi } from './facciate.ts'
import { fragmentBody, fragmentDeclarations, reflectedSky, roomLight, shadowAtOpening, vertexBody, vertexDeclarations } from './prospettoShader.ts'
import { patch, uniform } from './ricette.ts'
import { freeAfterUpload, onPhone, side } from './telefono.ts'

const maps=new Map<string,THREE.Texture>()

export async function loadSurfaces(picture:(name:string,halve?:boolean)=>Promise<THREE.Texture>) {
  const mobile=onPhone()
  async function load(name:string,file:string) {
    const texture=await picture(file)
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping
    texture.anisotropy=mobile?2:4
    if (name==='roof' || name==='roof-normal') texture.repeat.set(2,2)
    if (!name.endsWith('-normal') && !name.startsWith('suolo-')) texture.colorSpace=THREE.SRGBColorSpace
    if (name==='suolo-classi') {
      // One byte per square of the ground, read exactly: no filtering, no mipmaps, one channel.
      texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping
      texture.magFilter=texture.minFilter=THREE.NearestFilter
      texture.generateMipmaps=false
      texture.format=THREE.RedFormat
    }
    keep(name,texture)
    return texture
  }
  const [soil,...others]=await Promise.all([
    load('soil','soil'),load('patina','patina'),load('roof','tiles'),
    load('suolo-classi','suolo'),load('suolo-dettaglio','suolo-dettaglio'),
    load('masonry','masonry'),load('duomo-stone','duomo-stone'),
    mobile?null:load('roof-normal','tiles-normal'),
    mobile?null:load('masonry-normal','masonry-normal')
  ])
  return {soil,all:[soil,...others].filter(t=>t!==null)}
}

// Cells of the plaster atlas with a full-height window, where balconies belong.
const blank=(col:number,row:number)=>(col*3+row*5)%13===0
export const frenchWindow=(col:number,row:number)=>!blank(col,row) && (col*5+row*3)%8<3
export const plasterSill=(col:number,row:number)=>(frenchWindow(col,row)?127:105)/128
export const plasterSpan=240
const plasterStride=32
// Negative U stores the first plain row together with up to 240 columns of the original UV.
export const plasterU=(column:number,row:number)=>-((row+1)*plasterStride+.5+column/8)

const spots=`
  varying vec3 vSpot;
  float speck(vec2 p) {
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float patches(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(speck(i),speck(i+vec2(1.,0.)),f.x),mix(speck(i+vec2(0.,1.)),speck(i+1.),f.x),f.y);
  }
`
const ageing={
  // Phones, beyond some 400 m: of all the surfaces only the large stains are left.
  remote:`
    vec3 n=abs(cross(dFdx(vSpot),dFdy(vSpot)));
    vec2 wall=n.y>max(n.x,n.z)?vSpot.xz:vec2(n.x>n.z?vSpot.z:vSpot.x,vSpot.y);
    float worn=patches(wall*vec2(.48,.16))*.5+patches(wall*vec2(.095,.12)+17.)*.5;
    diffuseColor.rgb*=mix(vec3(.79,.76,.72),vec3(1.15,1.14,1.11),worn);`,
  hedge:`
    vec3 n=normalize(cross(dFdx(vSpot),dFdy(vSpot)));
    vec2 p=vSpot.xz+vSpot.y*vec2(.73,.65);
    float leaves=patches(p*21.)*.7+patches(p*7.)*.3;
    diffuseColor.rgb*=.44+1.25*leaves;
    // Galvanised mesh on the vertical faces, fading out below pixel size.
    vec2 cell=vec2(abs(n.z)>abs(n.x)?vSpot.x:vSpot.z,vSpot.y)*12.;
    vec2 pixel=max(fwidth(cell),vec2(.001));
    vec2 wire=(1.-smoothstep(vec2(.012),.03+pixel,abs(fract(cell)-.5)))*min(vec2(1.),.05/pixel);
    float grid=max(wire.x,wire.y)*(1.-smoothstep(.36,1.,max(pixel.x,pixel.y)));
    diffuseColor.rgb+=vec3(.29,.28,.24)*grid*(1.-abs(n.y));`,
  tiles:`
    float worn=patches(vSpot.xz*.19)*.64+patches(vSpot.xz*.76)*.36;
    // Remove the large light patch that would repeat every 2.4 m.
    float lod=log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*768.);
    vec3 base=textureLod(map,vMapUv,max(6.45,lod)).rgb;
    diffuseColor.rgb*=vec3(.58,.43,.33)/max(base,vec3(.07));
    diffuseColor.rgb*=mix(.54,1.40,worn);
    vec2 grid=vMapUv*vec2(11.,6.)+vec2(.35,.38);
    float unit=speck(floor(grid))-.5;
    float near=1.-smoothstep(.2,1.3,max(fwidth(grid.x),fwidth(grid.y)));
    // Old roofs mix tiles of every age: the less orange the tint, the more they differ.
    vec3 tint=diffuse;
    #ifdef USE_COLOR
      tint*=vColor;
    #endif
    float old=1.-smoothstep(1.,1.3,tint.r/max(tint.g,.01));
    diffuseColor.rgb*=1.+near*unit*mix(vec3(.52,.63,.74),vec3(1.02,1.04,1.06),old);
    // Among them some are still terracotta and some grey.
    diffuseColor.rgb*=1.+near*old*(speck(floor(grid)+7.)-.5)*vec3(.34,-.06,-.32);
    float ash=smoothstep(.43,.88,patches(vSpot.xz*.35+40.));
    diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.36,.51,.13))*vec3(1.1,1.02,.92),.5*ash);`,
  // Maintained modern walls: soft vertical streaks and little dirt, no exposed masonry.
  render:`
    vec3 n=abs(cross(dFdx(vSpot),dFdy(vSpot)));
    float along=n.x>n.z?vSpot.z:vSpot.x;
    vec2 wall=n.y>max(n.x,n.z)?vSpot.xz:vec2(along,vSpot.y*.3);
    float worn=patches(wall*vec2(.7,.5))*.55+patches(wall*vec2(.13,.2)+17.)*.45;
    diffuseColor.rgb*=mix(vec3(.88,.865,.84),vec3(1.07),worn);
    diffuseColor.rgb*=.965+.07*patches((n.y>max(n.x,n.z)?vSpot.xz:vec2(along,vSpot.y))*2.9);`,
  bank:`
    vec3 n=abs(cross(dFdx(vSpot),dFdy(vSpot)));
    float along=n.x>n.z?vSpot.z:vSpot.x;
    vec2 wall=vec2(along,vSpot.y);
    float rough=patches(wall*vec2(4.,2.))*.45+patches(vSpot.xz*1.3)*.55;
    float wash=smoothstep(.35,.76,patches(wall*vec2(1.7,.3))*.67+.33*rough);
    diffuseColor.rgb*=1.08-.42*wash+.16*(rough-.5);
    if (diffuseColor.r>diffuseColor.b && n.y<max(n.x,n.z)) {
      vec2 course=wall/vec2(.55,.28)+.11*(rough-.5);
      course.x+=.5*mod(floor(course.y),2.);
      vec2 seam=abs(fract(course)-.5);
      float block=.88+.26*speck(floor(course))-.25*smoothstep(.43,.50,max(seam.x,seam.y));
      diffuseColor.rgb*=mix(block,1.,smoothstep(.15,.55,fwidth(course.y)));
    }`,
  // Slabs of travertine or limestone on ground floors: courses of .52 m with staggered joints, veins along the bed, rain streaks.
  stone:`
    float along=dot(vSpot.xz,normalize(vec2(vFace.z,-vFace.x)));
    vec2 course=vec2(along/.94,vSpot.y/.52);
    course.x+=.5*mod(floor(course.y),2.)+.3*speck(vec2(floor(course.y),3.));
    vec2 cell=fract(course), edge=min(cell,1.-cell)*vec2(.94,.52);
    float pixel=max(fwidth(along),fwidth(vSpot.y));
    float detail=1.-smoothstep(.06,.26,pixel);
    float own=speck(floor(course)), vein=patches(vec2(along*1.3+own*31.,vSpot.y*11.+own*17.));
    float joint=(1.-smoothstep(.004,.008+pixel,min(edge.x,edge.y)))*min(1.,.022/max(pixel,.001));
    float streak=patches(vec2(along*2.3,vSpot.y*.22))*.6+patches(vec2(along*.37,vSpot.y*.3)+9.)*.4;
    diffuseColor.rgb*=mix(vec3(.86,.85,.83),vec3(1.06),smoothstep(.2,.75,streak));
    diffuseColor.rgb*=1.+detail*((own-.5)*.2+(vein-.5)*.13);
    diffuseColor.rgb*=1.-.45*joint;`,
  brick:`
    float along=dot(vSpot.xz,normalize(vec2(vFace.z,-vFace.x)));
    float row=vSpot.y/.075;
    vec2 course=vec2(along/.245+.5*mod(floor(row),2.),row);
    vec2 cell=fract(course), edge=min(cell,1.-cell);
    float pixel=max(fwidth(course.x)*2.9,fwidth(course.y));
    float detail=1.-smoothstep(.35,1.1,pixel);
    float joint=1.-smoothstep(.055,.09+pixel*.27,min(edge.x*2.9,edge.y));
    float tint=.86+.25*speck(floor(course));
    diffuseColor.rgb*=mix(1.,tint,detail);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.19,1.29,1.34),.75*joint*detail);`,
  // Bricks of 23 × 11.5 cm laid in herringbone on a level surface, with the zigzag along the axis of the Ponte Mario Martire (tangent .2137,.9769).
  spina:`
    vec2 lay=vec2(dot(vSpot.xz,vec2(.2137,.9769)),dot(vSpot.xz,vec2(-.9769,.2137)));
    vec2 cell=vec2(lay.x-lay.y,lay.x+lay.y)*.70711/.115, id=floor(cell);
    float step_=mod(id.x-id.y,4.);
    vec2 origin=id;
    if (step_>.5 && step_<1.5) origin.x-=1.;
    else if (step_>1.5 && step_<2.5) origin.y-=1.;
    vec2 size=step_<1.5?vec2(2.,1.):vec2(1.,2.), edge=min(cell-origin,origin+size-cell);
    float pixel=max(fwidth(cell.x),fwidth(cell.y)), detail=1.-smoothstep(.3,.9,pixel);
    float joint=1.-smoothstep(.035,.065+pixel*.5,min(edge.x,edge.y));
    float worn=patches(vSpot.xz*.6)*.5+patches(vSpot.xz*.11+5.)*.5;
    diffuseColor.rgb*=mix(vec3(.86,.85,.83),vec3(1.08),worn);
    float own=speck(origin+1.3), warm=speck(origin+7.);
    diffuseColor.rgb*=mix(vec3(1.),(.66+.68*own)*vec3(1.+.16*(warm-.5),1.,1.-.14*(warm-.5)),detail);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.2,1.3,1.33),.7*joint*detail);`,
  courses:`
    // Brick cladding in bands of 25 cm, each closed by a recessed course. A line thinner than a pixel keeps its average weight.
    vec3 n=abs(cross(dFdx(vSpot),dFdy(vSpot)));
    vec2 cell=vec2(n.x>n.z?vSpot.z:vSpot.x,vSpot.y)/.25, pixel=fwidth(cell);
    vec2 half_=vec2(.025,.085), joint=1.-smoothstep(half_,half_+pixel,.5-abs(fract(cell)-.5));
    joint=mix(joint*2.*half_/(2.*half_+pixel),2.*half_,smoothstep(.4,.9,pixel));
    float tint=mix(.93+.14*speck(vec2(floor(cell.x*.5),floor(cell.y))),1.,smoothstep(.3,.8,pixel.y));
    diffuseColor.rgb*=tint*(1.-vec3(.40,.43,.45)*joint.y)*(1.-.22*joint.x);`,
  // Ashlar in courses of 27 cm where the colour is warm; dressed stone and concrete, elsewhere, only weather.
  conci:`
    vec3 n=abs(cross(dFdx(vSpot),dFdy(vSpot)));
    float along=n.x>n.z?vSpot.z:vSpot.x, wash=patches(vec2(along*.9,vSpot.y*.2))*.6+patches(vSpot.xz*.21+vSpot.y*.3)*.4;
    if (diffuseColor.r>diffuseColor.b*1.6) {
      vec2 cell=vec2(along/.56,vSpot.y/.27), pixel=fwidth(cell);
      cell.x+=.5*mod(floor(cell.y),2.)+.4*speck(vec2(floor(cell.y),3.));
      vec2 half_=vec2(.02,.045), joint=1.-smoothstep(half_,half_+pixel,.5-abs(fract(cell)-.5));
      joint=mix(joint*2.*half_/(2.*half_+pixel),2.*half_,smoothstep(.4,.9,pixel));
      float detail=1.-smoothstep(.35,.9,pixel.y), hue=speck(floor(cell)+9.);
      diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.80,.77,.74),vec3(1.17,1.14,1.08),speck(floor(cell)))*mix(vec3(1.05,.97,.92),vec3(.97,1.02,1.03),hue),detail);
      diffuseColor.rgb*=1.-.5*max(joint.x,joint.y);
      diffuseColor.rgb*=.86+.26*wash;
    } else diffuseColor.rgb*=.72+.5*wash;`,
  // Courses of travertine cut thin and laid close: faint joints, veins along the bed, grey where the rain runs.
  travertino:`
    vec3 n=abs(cross(dFdx(vSpot),dFdy(vSpot)));
    float along=n.x>n.z?vSpot.z:vSpot.x, pixel=max(fwidth(along),fwidth(vSpot.y));
    vec2 cell=vec2(along/.72,vSpot.y/.265);
    cell.x+=.5*mod(floor(cell.y),2.)+.6*speck(vec2(floor(cell.y),3.));
    vec2 edge=min(fract(cell),1.-fract(cell))*vec2(.72,.265);
    float detail=1.-smoothstep(.05,.2,pixel), own=speck(floor(cell)), vein=patches(vec2(along*1.6+own*31.,vSpot.y*17.+own*9.));
    float joint=(1.-smoothstep(.003,.009+pixel,min(edge.x*1.6,edge.y)))*min(1.,.02/max(pixel,.001));
    float wash=patches(vec2(along*1.1,vSpot.y*.18))*.6+patches(vec2(along*.3,vSpot.y*.25)+9.)*.4;
    diffuseColor.rgb*=mix(vec3(.86,.87,.88),vec3(1.07,1.05,1.03),smoothstep(.2,.75,wash));
    diffuseColor.rgb*=1.+detail*((own-.5)*vec3(.09,.085,.07)+(vein-.5)*.15);
    diffuseColor.rgb*=1.-.2*joint;`,
  plaster:`
    vec3 n=abs(cross(dFdx(vSpot),dFdy(vSpot)));
    float along=n.x>n.z?vSpot.z:vSpot.x;
    vec2 wall=n.y>max(n.x,n.z)?vSpot.xz:vec2(along,vSpot.y);
    float worn=patches(wall*vec2(.48,.16))*.5+patches(wall*vec2(.095,.12)+17.)*.5;
    // Divided by the mean of the texture, so that dirt varies the plaster without darkening the whole city.
    vec3 dirt=texture2D(patina,wall/7.6).rgb*vec3(4.1,4.5,5.5);
    float stain=smoothstep(.27,.75,worn);
    diffuseColor.rgb*=mix(vec3(.79,.76,.72),vec3(1.15,1.14,1.11),worn);
    diffuseColor.rgb*=mix(vec3(1.),dirt,.59-.46*stain);
    #ifndef USE_MAP
      float grain=patches(vec2(along*2.6,vSpot.y*3.1))*.6+patches(vec2(along*7.3,vSpot.y*8.7))*.4;
      diffuseColor.rgb*=mix(.9,1.09,grain);
      float bare=smoothstep(.6,.72,patches(vec2(along*.31,vSpot.y*.43)+61.)*.75+grain*.25);
      vec2 course=vec2(along*1.7+floor(vSpot.y*3.4)*.5,vSpot.y*3.4), joint=abs(fract(course)-.5);
      float block=mix(.8,1.02,speck(floor(course)))*(1.-.16*smoothstep(.4,.48,max(joint.x,joint.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.93,.86,.77)*block,bare*(1.-smoothstep(.25,.8,fwidth(course.y))));
    #endif`,
}

/** The mean that each surface gives to its colour, over that of `remote`: what a wall seen from afar must be multiplied by to look the same. */
export const mean:Partial<Record<keyof typeof ageing,number>>={plaster:1,render:1.02,bank:.95,stone:1,brick:1.02,conci:.97,travertino:.96,courses:.88}

// What the shader of the tiles makes of white on average.
export const plainTile=new THREE.Color(.5,.37,.28)
/** The tint that makes tiles look, on average, of the given colour. */
export const tileTint=({r,g,b}:THREE.Color)=>new THREE.Color(r/plainTile.r,g/plainTile.g,b/plainTile.b)

// Stains and faded areas in world space, so repeated textures do not look tiled.
const age=patch('intemperie',(material:THREE.MeshLambertMaterial,kind:keyof typeof ageing)=>{
  // The way along a wall comes from its normal: from the derivatives it would tremble by metres, a kilometre from the origin.
  const face=kind==='stone' || kind==='brick'
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vSpot;\n'+(face?'varying vec3 vFace;\n':'')+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vSpot=(modelMatrix*vec4(position,1.)).xyz;'+(face?'\n vFace=mat3(modelMatrix)*normal;':''))
    if (kind==='plaster') shader.uniforms.patina=uniform('patina')
    shader.fragmentShader='uniform sampler2D patina;\n'+(face?'varying vec3 vFace;\n':'')+spots+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+ageing[kind])
  }
  material.customProgramCacheKey=()=>'weather-'+kind
})
export function weather(material:THREE.MeshLambertMaterial,kind:keyof typeof ageing) {
  if (kind==='tiles' && maps.has('roof-normal')) {
    material.normalMap=maps.get('roof-normal')!
    material.normalScale.set(.85,.85)
  }
  return age(material,kind)
}

export function masonry() {
  const material=new THREE.MeshLambertMaterial({
    vertexColors:true,side:THREE.DoubleSide,map:maps.get('masonry')??null,
    normalMap:maps.get('masonry-normal')??null
  })
  material.color.setRGB(3.45,3.98,4.52)
  material.normalScale.set(.83,.83)
  return weather(material,'plaster')
}

// v = 256·entrance + 32·family + 24 at the top of the ground floor, increasing one unit per storey down.
// Walls without entrances (including blank panels) start at 8 below their family origin.
export const entranceUv=64
const cells=patch('celle',(material:THREE.MeshLambertMaterial,historic:boolean)=>{
  const before=material.onBeforeCompile
  material.onBeforeCompile=(shader,renderer)=>{
    before.call(material,shader,renderer)
    // Historical UVs never exceed 1 in v. Sharing the mesh avoids a second draw per sector.
    if (historic) {
      shader.uniforms.historic=uniform('plaster')
      shader.uniforms.patina=uniform('patina')
      shader.fragmentShader='uniform sampler2D historic;\n'+shader.fragmentShader.replace(ageing.render,
        `if (vMapUv.y<4.) { ${ageing.plaster}
        } else { ${ageing.render} }`)
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        ${historic?`if (vMapUv.y<4.) {
          vec2 plasterUv=vMapUv;
          if (plasterUv.x<0.) {
            float firstPlain=floor(-plasterUv.x/${plasterStride}.)-1.;
            plasterUv.x=mod(-plasterUv.x,${plasterStride}.)-.5;
            vec2 wall=vec2(.02,.895)+.085*fract(8.*plasterUv);
            vec2 texel=8.*(1.-plasterUv.y)>=firstPlain?wall:plasterUv;
            diffuseColor*=textureGrad(historic,texel,dFdx(plasterUv),dFdy(plasterUv));
          } else diffuseColor*=texture2D(historic,plasterUv);
        } else`:''} {
        float atlasRow=floor(vMapUv.y/32.), down=vMapUv.y-atlasRow*32., u=vMapUv.x;
        // Negative u carries the distance to the threshold, in fractions of a storey.
        float code=u<0. ? ceil(-u/${entranceUv}.) : 0.;
        u+=code*${entranceUv}.;
        float column=u+floor(down)*4., scaleV=1.;
        float entrance=floor(atlasRow/8.);
        atlasRow=mod(atlasRow,8.);
        if (entrance>.5 && down>=24.) {
          atlasRow=7.;
          column=entrance<1.5?mod(u,4.):2.*entrance+mod(u,2.);
          down-=24.;
          float foot=code>0.?(code-1.)/${entranceUv}.:1., head=max(0.,foot-1.);
          if (foot==0. || down<head || down>foot) {
            atlasRow=6.;
            column=.5;
            down=.5;
          } else {
            scaleV=1./(foot-head);
            down=(down-head)*scaleV;
          }
          down=min(down,.985);
        }
        vec2 cell=vec2(column/8.,1.-(atlasRow+fract(down))/8.);
        vec2 per=vec2(.125,-.125*scaleV);
        diffuseColor*=textureGrad(map,cell,dFdx(vMapUv)*per,dFdy(vMapUv)*per);
        }
      #endif
      // Roofs without tiles: stains and the joints between the strips of felt.
      vec3 tilt=abs(cross(dFdx(vSpot),dFdy(vSpot)));
      if (tilt.y>1.4*max(tilt.x,tilt.z)) {
        float strips=vSpot.x*.88-vSpot.z*.31, joint=abs(fract(strips)-.5);
        diffuseColor.rgb*=mix(.66,1.12,patches(vSpot.xz*.17)*.55+patches(vSpot.xz*.8+9.)*.45);
        diffuseColor.rgb*=.96+.08*speck(vec2(floor(strips),3.));
        diffuseColor.rgb*=1.-.22*smoothstep(.45,.49,joint)*(1.-smoothstep(.1,.5,fwidth(strips)));
      }`)
  }
  const key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+(historic?'-mixed-cells':'-cells')
})
/** The walls of the generated buildings: every bay is a quad with its description in `bay`, the shader draws the rest. */
function glass(shader:THREE.WebGLProgramParametersWithUniforms) {
  shader.uniforms.panorama=uniform('panorama')
  shader.uniforms.panoramaOffset=uniform('panorama-offset')
  shader.uniforms.skylight=uniform('cielo-luce')
  shader.uniforms.night=uniform('notte')
  shader.uniforms.awake=uniform('luci-accese')
  shader.fragmentShader=roomLight+reflectedSky+shader.fragmentShader
}

// Which window of a wall a point belongs to, from its place in the world: storeys of 3.2 m and bays of 3.3 m.
const windowPlace=/* glsl */`
varying vec3 vLit;
float litHash(vec2 p) { vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
vec2 windowAt(vec3 facing) {
  // By the axis that the wall is closer to: along the wall itself the place would tremble with its normal.
  return vec2((abs(facing.x)>abs(facing.z)?vLit.z:vLit.x)/2.9,vLit.y/3.2);
}
`
function placed(shader:THREE.WebGLProgramParametersWithUniforms,more='') {
  shader.uniforms.night=uniform('notte')
  shader.uniforms.awake=uniform('luci-accese')
  shader.vertexShader='varying vec3 vLit;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLit=(modelMatrix*vec4(transformed,1.)).xyz;')
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+roomLight).replace('#include <normal_pars_fragment>','#include <normal_pars_fragment>\n'+windowPlace+more)
}

/**
 * For panes modelled one by one, triangle by triangle: which window goes out before which, in the byte that the colour of a vertex leaves free.
 * The panes of a window follow one another within a metre, those of a shop within a few.
 */
export function litOrder(positions:ArrayLike<number>,colors:THREE.BufferAttribute,shop:boolean) {
  const fourth=new Uint8Array(positions.length/3), next=random(Math.round(10*positions[0])*7919+Math.round(10*positions[2]))
  const last=new THREE.Vector3(Infinity), here=new THREE.Vector3(), v=new THREE.Vector3()
  let own=0
  for (let i=0;i<fourth.length;i+=3) {
    here.setScalar(0)
    for (let k=0;k<3;k++) here.addScaledVector(v.fromArray(positions as number[],3*(i+k)),1/3)
    if (!(here.distanceTo(last)<(shop?5.5:1.3))) own=255*next()
    last.copy(here)
    fourth.fill(own,i,i+3)
  }
  return Object.assign(colors,{fourth})
}

/** Panes modelled one by one: at night some have the light on, or with `shop` most of them until closing time. */
export const litPanes=patch('vetri-accesi',(material:THREE.MeshPhongMaterial,shop:boolean)=>{
  material.onBeforeCompile=shader=>{
    shader.uniforms.night=uniform('notte')
    shader.uniforms.awake=uniform('luci-accese')
    shader.vertexShader='attribute float lit; varying float vLit;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLit=lit;')
    shader.fragmentShader='varying float vLit;\n'+shader.fragmentShader.replace('#include <common>','#include <common>\n'+roomLight).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      if (night>0.) totalEmissiveRadiance+=roomLit(vLit,${shop?'awake.y)*diffuseColor.rgb*vec3(2.1,1.8,1.4)':'awake.x)*roomTone(fract(vLit*37.3))*.55'};`)
  }
  material.customProgramCacheKey=()=>'vetri-accesi-'+shop
})

/**
 * Walls that stand for houses seen from afar: at night windows as sharp as the screen can draw them, then single dots over a faint, even glow.
 * With `bays` the windows are those that `distantHouses` draws, and light up in their place.
 */
export const distantWindows=patch('finestre-lontane',(material:THREE.MeshLambertMaterial,bays:boolean=false)=>{
  const before=material.onBeforeCompile, key=material.customProgramCacheKey()
  material.onBeforeCompile=(shader,renderer)=>{
    before.call(material,shader,renderer)
    placed(shader,`
      vec3 distantTone(vec2 who) {
        float a=litHash(who+41.);
        return a<.03?vec3(.5,.6,.72)*.6:roomTone(.09+.91*a);
      }
      // One lit window at most in a square of so many bays a side, about a pixel wide.
      vec3 windowDot(vec2 at,vec2 wide,float side) {
        vec2 who=floor(at/side);
        float own=litHash(who+side);
        vec2 off=(at-side*(who+.25+.5*vec2(litHash(who+7.),litHash(who+13.))))/wide;
        return distantTone(who+side)*(1.-smoothstep(awake.x*1.15-.02,awake.x*1.15,own))*exp(-1.4*dot(off,off));
      }`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      if (night>0.) {
        vec3 facing_=normal*mat3(viewMatrix);
        if (${bays?'vBay.x>-1. && vBay.y>0. && vBay.x<500.':'abs(facing_.y)<.4'}) {
          vec2 at=${bays?'vBay':'windowAt(facing_)'}, wide=max(fwidth(at),vec2(.001)), f=fract(at);
          ${bays?'at.x+=dot(floor(vColor.rg*211.),vec2(37.,91.));':''}
          float px=max(wide.x,wide.y), afar=smoothstep(.2,.5,px);
          vec3 seen=vec3(1.,.66,.34)*(.05*awake.x*afar);
          if (afar<1.) seen+=distantTone(floor(at))*((1.-afar)*(1.-smoothstep(awake.x-.02,awake.x,litHash(floor(at)+1.)))*.9*${bays?'openPane':'step(.32,f.x)*step(f.x,.68)*step(.3,f.y)*step(f.y,.75)'});
          if (afar>0.) {
            float level=max(1.,log2(5.*px)), low=floor(level);
            seen+=mix(windowDot(at,wide,exp2(low)),windowDot(at,wide,exp2(low+1.)),level-low)*(.7*afar*min(1.,1.6/sqrt(px+1.)));
          }
          totalEmissiveRadiance+=night*seen;
        }
      }`)
  }
  material.customProgramCacheKey=()=>key+'-finestre'+bays
})

/** The same moving sky as on the generated windows, for individual glass panes. */
export const glazing=patch('vetrata',(material:THREE.MeshLambertMaterial)=>{
  material.onBeforeCompile=shader=>{
    glass(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 viewRay=normalize(vViewPosition);
      vec3 skyRay=reflect(-viewRay,normal)*mat3(viewMatrix);
      float grazing=1.-abs(dot(normal,viewRay));
      if (skyRay.y>0.) totalEmissiveRadiance+=clouds(skyRay)*(.18+.34*grazing)*smoothstep(0.,.26,skyRay.y);`)
  }
  material.customProgramCacheKey=()=>'vetrata'
})

const wallFront=patch('prospetto',(material:THREE.MeshLambertMaterial,phone:boolean,relief:boolean=false,measured:boolean=false)=>{
  material.onBeforeCompile=shader=>{
    shader.uniforms.signs=uniform('insegne')
    shader.vertexShader=vertexDeclarations(relief,measured)+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertexBody(relief,measured))
    if (relief) shader.vertexShader=shader.vertexShader.replace('#include <shadowmap_vertex>',shadowAtOpening+'\n#include <shadowmap_vertex>')
    shader.fragmentShader=fragmentDeclarations(relief,measured)+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+fragmentBody(phone,relief,measured))
    glass(shader)
  }
  material.customProgramCacheKey=()=>'prospetto'+(phone?'-phone':'')+(relief?'-rilievo':'')+(measured?'-misurato':'')
})
export const prospetti=(phone:boolean,relief:boolean=false,measured:boolean=false)=>wallFront(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),phone,relief,...measured?[true]:[])

export const parapetti=patch('parapetti',(material:THREE.MeshLambertMaterial)=>{
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vSpot;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vSpot=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader=spots+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      // The six strips in parapetti.ts run from 12 texels below the floor to 60 above it.
      float strip=vAlphaMapUv.y*6., x=vAlphaMapUv.x, h=(fract(strip)*80.-16.)/60.;
      int kind=int(strip);
      float pixel=max(fwidth(x),fwidth(h));
      float seam=min(fract(x),1.-fract(x));
      float detail=1.-smoothstep(.025,.16,pixel);
      vec3 slab=diffuseColor.rgb, iron=vec3(.063,.057,.05);
      vec3 c=iron;
      if ((kind==3 || kind==4) && h<.82) {
        if (kind==4) slab*=vec3(.69,.61,.54);
        vec2 p=vec2(x+dot(vSpot.xz,vec2(.17,.13)),vSpot.y);
        float stain=patches(p*vec2(4.,.74));
        float drip=1.-smoothstep(.008,.058,seam);
        float grain=patches(p*vec2(29.,2.3));
        c=slab*(.82+.19*stain+.09*grain);
        if (h<0.) {
          c*=.77+.2*smoothstep(-.19,-.12,h);
          c*=1.-.4*smoothstep(-.05,-.015,h);
          c*=1.-.29*drip*grain;
        } else {
          if (kind==4) {
            float row=h/.065;
            vec2 brick=vec2(x*6.+.5*mod(floor(row),2.),row);
            vec2 edge=abs(fract(brick)-.5);
            float mortar=smoothstep(.43,.49,max(edge.x,edge.y));
            c=vec3(.275,.148,.106)*(.83+.34*speck(floor(brick))*detail+.17*(1.-detail));
            c=mix(c,vec3(.51,.42,.34),mortar*.64*detail);
          } else c*=1.-.28*(1.-smoothstep(.001,.007+pixel,seam))*detail;
          c*=.79+.21*smoothstep(0.,.09,h);
          c*=1.-.37*(drip*.6+grain*stain)*smoothstep(.1,.8,h);
          c*=1.-.46*smoothstep(.71,.767,h);
          if (h>.77) c=slab*(.74+.21*stain);
        }
      } else if (kind==5 && h<.92 && seam>.036) {
        vec3 view=normalize(vViewPosition), N=normalize(vNormal);
        float oblique=1.-abs(dot(view,N));
        c=vec3(.21,.35,.4)*(.75+.4*h+oblique);
        c+=.07*smoothstep(.44,.49,abs(fract(x)-.5));
        vec3 ray=reflect(-view,N)*mat3(viewMatrix);
        if (ray.y>.0) totalEmissiveRadiance+=clouds(ray)*(.14+.42*oblique)*smoothstep(0.,.24,ray.y);
      } else {
        if (kind>=2) c=vec3(.103,.116,.117);
        c*=1.+.68*smoothstep(.976,1.,h);
      }
      diffuseColor.rgb=c;`)
    glass(shader)
  }
  material.customProgramCacheKey=()=>'parapetti'
})

export const cellAtlas=(material:THREE.MeshLambertMaterial,mixed=false)=>cells(material,mixed && surface('plaster')!==null)

export function surface(style:'roof'|'stone'|'plaster'|'modern'|'soil'|'palazzi'|'duomo-stone'|'insegne') {
  if (typeof document==='undefined') return null
  if (maps.has(style)) return maps.get(style)!
  if (style==='roof' || style==='soil') return null
  if (style==='palazzi') return paint(style,paintPalazzi(side(1024)))
  if (style==='insegne') return paint(style,paintInsegne(side(1024)))
  const rand=random(84744)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=style==='plaster'?side(1024,768):512
  const g=canvas.getContext('2d')!
  const rect=(color:string,x:number,y:number,w:number,h:number)=>{
    g.fillStyle=color
    g.fillRect(x,y,w,h)
  }
  rect('#faf9f7',0,0,canvas.width,canvas.height)
  if (style==='stone') {
    rect('#bcb7b1',0,0,512,512)
    for (let row=0;row<20;row++) {
      const y=row*25.6
      for(let x=-rand()*40;x<512;) {
        const w=30+rand()*53
        const l=Math.round(204+rand()*50)
        rect('rgb('+l+','+(l-3)+','+(l-6)+')',x+.6,y+.7,w-1.2,24.3)
        rect('#ffffff65',x+1,y+1,w-2,1.3)
        x+=w
      }
    }
  } else {
    const modern=style==='modern'
    const size=canvas.width/8
    for(let row=0;row<8;row++) for(let col=0;col<8;col++) {
      g.save()
      g.translate(col*size,row*size)
      g.scale(size/128,size/128)
      const french=!modern && frenchWindow(col,row)
      const w=modern?58:38+rand()*6, x=64-w/2
      const blind=rand()<(modern?.22:.3), top=modern?28:30, h=modern?63:french?86:58+rand()*6
      const tint=(modern?['#4a624f','#486860','#746252','#56544a','#576c59']:['#5d5f4c','#6b5644','#7a6652','#5a5148','#6f6a58','#4f5b50'])[Math.floor(rand()*(modern?5:6))]
      if (!modern) {
        for (let i=0;i<3;i++) {
          const stain=g.createLinearGradient(0,20,0,128)
          stain.addColorStop(0,'rgba(92,80,64,'+(.05+rand()*.12)+')')
          stain.addColorStop(1,'rgba(92,80,64,0)')
          g.fillStyle=stain
          g.fillRect(rand()*116,top+h*rand(),4+rand()*16,128)
        }
        if (row%4===1) {
          rect('#8a7d6c55',0,5,128,3)
          rect('#ffffff66',0,0,128,5)
        }
        if (blank(col,row)) {g.restore();continue}
      } else if (row%3===0) {
        rect('#a79a9170',0,6,128,4)
        rect('#ffffff',0,0,128,5)
      }
      rect('#75675e9c',x-6,top-7,w+12,h+15)
      rect(modern?'#f2eee5':rand()<.55?'#d8cbb8':'#c4b39d',x-5,top-6,w+10,h+10)
      rect('#a99a86',x-2,top-3,w+4,h+5)
      rect('#292725',x,top,w,h)
      rect(tint,x+3,top+5,w-6,h-8)
      if (!blind) {
        const sky=rand(), pane=g.createLinearGradient(0,top,0,top+h)
        pane.addColorStop(0,sky<.64?'#72888d':'#364046')
        pane.addColorStop(.55,sky<.27?'#a4a8a4':'#393936')
        pane.addColorStop(1,sky<.27?'#70706c':'#231f1c')
        g.fillStyle=pane
        g.fillRect(x+3,top+5,w-6,h-8)
        if (sky>.83) rect('#e2d9bfaa',x+4,top+7,w*.3,h-10)
        rect('#cdc1ac',63,top+4,2,h-6)
        rect('#c1bbad',x+2,top+24,w-4,2)
        rect('#d5e0e62e',x+5,top+6,w/2-9,15)
      }
      rect('#1f2020a8',x,top,w,9)
      rect('#16141677',x,top,6,h)
      if (!modern && !blind && rand()<.58) for (const a of [x-20,x+w+3]) {
        rect('#53443b66',a+2,top+3,17,h)
        rect(tint,a,top,17,h)
        for(let i=3;i<h-1;i+=5) rect('#282c2d80',a+2,top+i,13,1.3)
      }
      if (blind) for(let i=5;i<h;i+=6) rect('#2e3332',x+2,top+i,w-4,1.4)
      rect('#66584b',x-8,top+h+3,w+16,8)
      rect('#d6c6ad',x-8,top+h,w+16,6)
      rect('#f1e7d4',x-6,top+h,w+12,3)
      if (modern && row%2===0) {
        rect('#82878b',9,79,110,24)
        rect('#edecea',7,102,114,9)
      }
      g.restore()
    }
  }
  const pixels=g.getImageData(0,0,canvas.width,canvas.height)
  const data=pixels.data
  // The grain of a half-size atlas would look twice as coarse at the same distance.
  const grain=(style==='stone'?39:19)*canvas.width/(style==='plaster'?1024:512)
  for(let i=0;i<data.length;i+=4) {
    const offset=(rand()-.5)*grain
    for(let j=0;j<3;j++) data[i+j]+=offset
  }
  g.putImageData(pixels,0,0)
  return paint(style,canvas)
}

function paint(style:string,canvas:HTMLCanvasElement) {
  const texture=freeAfterUpload(new THREE.CanvasTexture(canvas),canvas)
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping
  texture.colorSpace=THREE.SRGBColorSpace
  texture.anisotropy=4
  return keep(style,texture)
}

/** A photograph of the ground. The build only knows its name: the game puts the picture in its place. */
export function named(name:string) {
  if (maps.has(name)) return maps.get(name)!
  const texture=new THREE.Texture()
  texture.name=name
  return keep(name,texture)
}

/** Makes a texture known by name to `surface()` and to the shaders. */
export function keep(name:string,texture:THREE.Texture) {
  maps.set(name,texture)
  uniform(name).value=texture
  return texture
}

export function projectSurface(geometry: THREE.BufferGeometry, repeat:number) {
  const pos=geometry.getAttribute('position'), norm=geometry.getAttribute('normal')
  const uv=new Float32Array(pos.count*2)
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i)
    const flat=Math.abs(norm.getY(i))>.65
    uv[i*2]=(flat || Math.abs(norm.getX(i))<.7 ? x:z)/repeat
    uv[i*2+1]=(flat?z:y)/repeat
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2))
}
