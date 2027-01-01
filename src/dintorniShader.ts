import type * as THREE from 'three'
import { patch, uniform } from './ricette.ts'

const noise=/* glsl */`
float dHash(vec2 p) { vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float dNoise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(dHash(i),dHash(i+vec2(1.,0.)),f.x),mix(dHash(i+vec2(0.,1.)),dHash(i+1.),f.x),f.y);
}
`
const noise3=/* glsl */`
float dHash3(vec3 p) { p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float dNoise3(vec3 x) {
  vec3 i=floor(x), f=fract(x);
  f=f*f*(3.-2.*f);
  return mix(mix(mix(dHash3(i),dHash3(i+vec3(1,0,0)),f.x),mix(dHash3(i+vec3(0,1,0)),dHash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(dHash3(i+vec3(0,0,1)),dHash3(i+vec3(1,0,1)),f.x),mix(dHash3(i+vec3(0,1,1)),dHash3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
`

/** What a wall with windows and balconies comes to where they are smaller than a pixel, as a factor of its colour. */
export const windowed=.8
/** Added to u on the walls of a shed, which have a band of glass under the eaves in the place of windows. */
export const shed=1000

/**
 * The houses beyond the city, all of them: the only material they have. `uv` counts bays along the walls and storeys from the ground; blind walls have
 * u = -9 and roofs u = -30. Without `windows` the walls are plain, and the vertices already have their average colour.
 */
export const distantHouses=patch('case-lontane',(material:THREE.MeshLambertMaterial,windows:boolean)=>{
  material.customProgramCacheKey=()=>'case-lontane-'+windows
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vPlace;\n'+(windows?'varying vec2 vBay;\n':'')+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vPlace=(modelMatrix*vec4(position,1.)).xyz;'+(windows?'\n vBay=uv;':''))
    shader.fragmentShader='varying vec3 vPlace;\n'+(windows?'varying vec2 vBay;\nfloat openPane=0.;\n':'')+noise+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb*=.84+.32*dNoise(vPlace.xz*.23+vPlace.y*.31);
      ${windows?`if (vBay.x>-20.) {
        vec3 wall=diffuseColor.rgb;
        if (vBay.x>-1.) {
          bool hall=vBay.x>${shed/2}.;
          vec2 bay=floor(vBay), cell=fract(vBay), pixel=fwidth(vBay)+.001;
          vec2 house=floor(vColor.rg*211.);
          float own=dHash(bay+house), column=dHash(vec2(bay.x,house.x+house.y*3.)), style=dHash(house+7.), plain=dHash(house+19.);
          vec3 seen=wall;
          // Windows, some of them behind shutters; doors and garages on the ground floor. The staircase or the kitchen leaves a column without.
          float half_=mix(.13,.2,style);
          vec2 low=hall?vec2(.06,.66):vec2(.5-half_,bay.y<1.?.03:mix(.36,.27,plain)), high=hall?vec2(.94,.84):vec2(.5+half_,bay.y<1.?.7:.8);
          vec2 inside=smoothstep(low-pixel*.5,low+pixel*.5,cell)*(1.-smoothstep(high-pixel*.5,high+pixel*.5,cell));
          float open=inside.x*inside.y*step(hall?0.:.1,own)*step(hall?0.:.14,column)*step(0.,vBay.y);
          // Where a light may be on at night: not in a shed, nor behind a closed shutter.
          openPane=hall || own>.55?0.:open;
          vec3 shutter=mix(wall*.42,mix(vec3(.13,.085,.05),vec3(.07,.12,.08),step(.5,style)),step(.4,plain));
          vec3 pane=own>.55?shutter:vec3(.075,.085,.095)+.1*own;
          seen=mix(seen,pane,open);
          // A balcony on some columns of some of the taller houses: the parapet, and its shade on the wall below.
          float balcony=step(.55,column)*step(.38,plain)*step(1.,bay.y)*(hall?0.:1.)*smoothstep(.08-pixel.x*.5,.08+pixel.x*.5,cell.x)*(1.-smoothstep(.92-pixel.x*.5,.92+pixel.x*.5,cell.x));
          float parapet=1.-smoothstep(.3-pixel.y*.5,.3+pixel.y*.5,cell.y), shade=smoothstep(.72-pixel.y*.5,.78+pixel.y*.5,cell.y);
          seen=mix(seen,wall*1.05,balcony*parapet);
          seen*=1.-.42*balcony*shade;
          diffuseColor.rgb=mix(seen,wall*${windowed},smoothstep(.4,.95,max(pixel.x,pixel.y)));
        }
        // Down the slope the house stands on a base of concrete.
        diffuseColor.rgb=mix(vec3(.2,.19,.17),diffuseColor.rgb*(.82+.18*smoothstep(0.,.9,vBay.y)),smoothstep(-.03,.03,vBay.y));
      }`:''}`)
  }
})

/** The crowns beyond the city, drawn like the far trees of src/vegetation.ts: a lumpy ball, dark and mottled, with ragged edges. */
export const distantCrowns=patch('chiome-lontane',(material:THREE.MeshLambertMaterial)=>{
  material.customProgramCacheKey=()=>'chiome-lontane'
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vCrown;\nvarying vec2 vSeed;\n'+noise+noise3+shader.vertexShader
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(normal+vec3(0.,.42,0.));')
      .replace('#include <begin_vertex>',`
        vec3 foot=instanceMatrix[3].xyz;
        vSeed=vec2(dHash(foot.xz),dHash(foot.zx+17.));
        float lump=1.+1.05*(dNoise3(position*1.5+vSeed.x*17.3)-.5)+.7*(dNoise3(position*3.7+vSeed.y*9.1)-.5);
        // Flat underneath, where the lower branches spread.
        vec3 transformed=position*vec3(lump,(position.y<0.?.62:.9)*(.6+.4*lump),lump);
        vCrown=transformed*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vSeed.y=position.y*.5+.5;`)
    shader.uniforms.skylight=uniform('cielo-luce')
    shader.fragmentShader='#define LEAVES\nuniform vec3 skylight;\nvarying vec3 vCrown;\nvarying vec2 vSeed;\n'+noise3+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      {
        float vert=clamp(vSeed.y,0.,1.), seam=dNoise3(vCrown*1.35+vSeed.x*7.), c=mix(dNoise3(vCrown*.48+vSeed.x*3.),seam,.42);
        diffuseColor.rgb*=mix(.5,1.08,pow(vert,.65))*(.48+1.14*c)*(.74+.52*seam)*1.24
          *mix(vec3(.78,.9,.92),vec3(1.05,1.01,.86),smoothstep(.3,.85,vert*.5+c*.6))*mix(vec3(.9,1.,1.04),vec3(1.2,1.1,.68),fract(vSeed.x*13.7));
        float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
        if (seam<.42*smoothstep(.3,.8,rim)) discard;
      }`)
      .replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS>0
        {
          // Leaves let the sun through, as in src/vegetation.ts.
          vec3 sun=directionalLights[0].direction;
          float through=pow(clamp(-dot(normalize(vViewPosition),sun),0.,1.),2.2), away=smoothstep(-.1,.7,-dot(normal,sun));
          outgoingLight+=diffuseColor.rgb*directionalLights[0].color*(.12*through+.04*away)*vec3(1.,.98,.78)+diffuseColor.rgb*vec3(.06,.08,.04)*skylight;
        }
        #endif
        #include <opaque_fragment>`)
  }
})
