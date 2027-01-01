import * as THREE from 'three'
import { cityTile, valleyTile, type Area } from './areas.ts'
import { squareNormal, squareShader } from './duomo/selciato.ts'
import { classGrid, gridOf, woodlandWallOffset, woodlandWallStart } from './classi.ts'
import { patch, uniform } from './ricette.ts'
import { streetShader } from './roadShader.ts'
import { laneShader } from './stradeLontane.ts'

/** A photograph blended on top of a sheet. The map, and the opacity when it has a name, are shared values that can change during the game. */
export type Overlay={ photo:string, area:Area, opacity?:string, classes?:string }

// Albedo of each class in linear light (ignoto, asfalto, lastre, cemento, ghiaia, terra, erba, incolto), and the mean brightness of the
// generated sheets under it, which turns a sheet into a relative brightness: shade, crowns and dry patches survive in it.
const albedo=['.2,.2,.2','.15,.15,.145','.25,.235,.205','.2,.195,.18','.27,.245,.2','.25,.18,.115','.09,.12,.04','.2,.17,.085']
const sheetLuma=[.22,.26,.33,.28,.2,.25,.2,.235]

/** The 5 m triangles of the ground show as steps on the shading of a road on a slope: on the road they count for little. */
const roadFlat='normal=normalize(mix(normal,normalize(mat3(viewMatrix)*vec3(0.,1.,0.)),.85*gRoad));\n'

/** Bumps from the micro-relief of the classes, by the derivatives of its height on the screen. Computers only. */
const groundBump=`
  {
    vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
    float hx=clamp(dFdx(gHeight),-.25,.25), hy=clamp(dFdy(gHeight),-.25,.25);
    vec3 r1=cross(sy,normal), r2=cross(normal,sx);
    float det=dot(sx,r1);
    vec3 grad=sign(det)*(hx*r1+hy*r2);
    normal=normalize(abs(det)*normal-grad*.004*(1.-smoothstep(25.,70.,length(vViewPosition))));
  }`

/** Colour of the nearest squares of the class raster, blended. */
const classShader=/* glsl */`
uniform sampler2D groundClasses;
uniform sampler2D groundDetail;
uniform vec2 groundOrigin;
const vec3 groundAlbedo[8]=vec3[8](${albedo.map(a=>`vec3(${a})`).join(',')});
const float groundLuma[8]=float[8](${sheetLuma.join(',')});
float gHeight=0.;
float gTurf=0.;
float gConcrete=0.;
float gAsphalt=0.;
float gPaved=0.;
float groundByte(ivec2 c) {
  ivec2 groundCells=textureSize(groundClasses,0);
  c=clamp(c,ivec2(0),groundCells-1);
  // Only the original image is flipped on upload. Extra sheets are byte arrays.
  #ifndef GROUND_EXTRA
  c.y=groundCells.y-1-c.y;
  #endif
  return floor(texelFetch(groundClasses,c,0).r*255.+.5);
}
// Brightness of the micro-relief of a class, centred on zero.
float groundGrain(int k, vec4 d) {
  if (k==0) return d.a+d.b*.65;
  if (k==1) return d.a*.75;
  if (k==2 || k==3) return d.a*.6;
  if (k==4) return d.b*2.4;
  if (k==5) return d.g*1.8+d.b*.4;
  if (k==6) return d.r*1.9;
  return d.r*1.1+d.g*1.2;
}
// Patches of the colour of a class on the scale of metres, with two noises of 6 m and 1.5 m.
vec3 groundPatches(int k, vec3 c, float a, float b) {
  if (k==1) return c*(1.+.34*(a-.5)+.14*(b-.5));
  if (k==0 || k==2 || k==3) return c*(1.+.25*(a-.5)+.16*(b-.5));
  if (k==4) return c*(.78+.45*b)*mix(vec3(1.),vec3(1.12,1.,.86),a);
  if (k==5) return mix(c,vec3(.34,.25,.16),smoothstep(.5,.8,a)*.55)*(.82+.36*b);
  if (k==6) {
    c=mix(c,vec3(.14,.15,.05),smoothstep(.5,.8,a)*.5);
    return mix(c,vec3(.05,.09,.022),smoothstep(.55,.8,b)*.5);
  }
  if (k==7) {
    c=mix(c,vec3(.09,.12,.04),smoothstep(.55,.8,a)*.7);
    return mix(c,vec3(.27,.2,.12),smoothstep(.62,.85,b)*.45);
  }
  return c;
}
vec3 woodlandPatches(float a, float b) {
  vec3 litter=mix(vec3(.122,.091,.058),vec3(.150,.118,.074),a);
  return mix(litter,vec3(.082,.111,.047),smoothstep(.42,.75,b)*smoothstep(.25,.55,a));
}
vec3 groundCorner(float kind, vec4 d, float a, float b, vec2 p, out float relief, out float luma) {
  int k=int(kind+.5);
  float gr=groundGrain(k,d);
  relief=gr;
  luma=groundLuma[k];
  vec3 c=groundPatches(k,groundAlbedo[k],a,b);
  if (k==2) {
    // Slabs of 50 × 50 cm, set in rows with the joints out of step.
    vec2 q=p*2.;
    q.x+=.5*mod(floor(q.y),2.);
    vec2 t=abs(fract(q)-.5);
    float joint=smoothstep(.45,.5,max(t.x,t.y));
    c*=1.+(h21(floor(q))-.5)*.2-joint*.4;
    relief-=joint*.9;
  }
  return c*max(.25,1.+gr*.9);
}
#ifdef GROUND_PHONE
// From a hundred metres on: the four squares around the point, without what is smaller than a pixel. The noise of 1.5 m fades into its mean.
vec3 groundFar(vec2 p, out float luma, float dist) {
  vec2 g=(p-groundOrigin)*.5-.5;
  ivec2 i=ivec2(floor(g));
  vec2 f=g-vec2(i);
  vec4 raw=vec4(groundByte(i),groundByte(i+ivec2(1,0)),groundByte(i+ivec2(0,1)),groundByte(i+ivec2(1,1)));
  vec4 kind=mod(raw,8.), share=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
  float na=n2(p*.16+3.7), nb=dist<450.?mix(n2(p*.65+9.1),.5,smoothstep(250.,450.,dist)):.5;
  int k=int(kind.x+.5);
  vec3 color=groundPatches(k,groundAlbedo[k],na,nb);
  luma=groundLuma[k];
  if (!all(equal(kind,kind.xxxx))) {
    color*=share.x;
    luma*=share.x;
    for (int m=1;m<4;m++) {
      k=int(kind[m]+.5);
      color+=share[m]*groundPatches(k,groundAlbedo[k],na,nb);
      luma+=share[m]*groundLuma[k];
    }
  }
  gTurf=dot(share,step(128.,raw));
  gConcrete=dot(share,step(2.5,kind)*(1.-step(3.5,kind)));
  gAsphalt=dot(share,step(.5,kind)*(1.-step(1.5,kind)));
  gPaved=dot(share,1.-step(3.5,kind));
  return color;
}
#endif
vec3 groundNear(vec2 p, out float luma, float dist) {
  vec2 g=(p-groundOrigin)*.5-.5;
  ivec2 i=ivec2(floor(g));
  vec2 f=g-vec2(i);
  vec4 raw=vec4(groundByte(i),groundByte(i+ivec2(1,0)),groundByte(i+ivec2(0,1)),groundByte(i+ivec2(1,1)));
  vec4 kind=mod(raw,8.);
  vec4 coded=mod(floor(raw/8.),16.), wooded=step(${woodlandWallStart-.5},coded);
  coded-=wooded*${woodlandWallOffset}.;
  vec4 flag=step(128.,raw);
  vec4 wall=mix(-.2-.4*(4.-coded),(min(coded,8.)-5.)*.25,step(4.5,coded));
  float closeUp=1.-smoothstep(4.,15.,dist);
  vec4 fine=texture2D(groundDetail,p/1.8,-.25)-.5;
  #ifdef GROUND_PHONE
  vec4 d=fine;
  #else
  vec4 d=fine*.8+(texture2D(groundDetail,mat2(.62,.37,-.37,.62)*p/4.7+.37)-.5)*1.1+(texture2D(groundDetail,p/19.)-.5)*1.3;
  #endif
  // Up close the coarse octaves bury the blades and pebbles.
  d.rgb=mix(d.rgb,fine.rgb*1.6+.38*d.rgb,closeUp);
  float na=n2(p*.16+3.7), nb=n2(p*.65+9.1);
  // Keep the ragged verge at walking distance. Taper displacement at cell edges to avoid seams.
  float aerial=smoothstep(12.,100.,dist);
  vec2 offset=(vec2(n2(p*.9),n2(p*.9+31.7))-.5)*1.1+d.rg*.9;
  vec2 w=f+min(6.*f*(1.-f),1.)*offset;
  w=mix(smoothstep(.4,.6,w),f,aerial);
  vec4 share=vec4((1.-w.x)*(1.-w.y),w.x*(1.-w.y),(1.-w.x)*w.y,w.x*w.y);
  vec3 color=vec3(0.);
  float relief=0.;
  luma=0.;
  // A footprint can contain open passages. Give them a worn mineral floor instead of showing the roof colour.
  if (all(equal(kind,kind.xxxx))) color=groundCorner(kind.x,d,na,nb,p,relief,luma);
  else for (int m=0;m<4;m++) {
    float s=share[m];
    if (s<=0.) continue;
    float r,l;
    color+=s*groundCorner(kind[m],d,na,nb,p,r,l);
    relief+=s*r;
    luma+=s*l;
  }
  float woodland=mix(mix(wooded.x,wooded.y,f.x),mix(wooded.z,wooded.w,f.x),f.y)*(1.-smoothstep(12.,38.,dist));
  if (woodland>0.) {
    float grain=d.g*1.35+d.b*.65;
    color=mix(color,woodlandPatches(na,nb)*max(.25,1.+grain*.9),woodland);
    relief=mix(relief,grain,woodland);
    luma=mix(luma,.16,woodland);
  }
  gHeight=relief;
  gTurf=dot(share,flag);
  gConcrete=dot(share,step(2.5,kind)*(1.-step(3.5,kind)));
  gAsphalt=dot(share,step(.5,kind)*(1.-step(1.5,kind)));
  gPaved=dot(share,1.-step(3.5,kind));
  // Where a wall meets the ground: a strip of earth and weeds along its foot.
  float away=mix(mix(wall.x,wall.y,f.x),mix(wall.z,wall.w,f.x),f.y);
  float foot=(1.-smoothstep(.12,.62,away+(nb-.5)*.55))*smoothstep(-.4,.05,away)*(1.-smoothstep(40.,80.,dist));
  vec3 dirt=vec3(.2,.15,.1)*(.7+.6*d.g);
  vec3 weeds=vec3(.06,.1,.028)*(.8+.8*d.r);
  color=mix(color,mix(dirt,weeds,smoothstep(.55,.75,n2(p*5.1+2.))),foot*.8);
  return color;
}
`

/** The ground beyond the sheets: the pixels of its photograph are 3 to 6 m wide, and up close they need some grain of their own. */
const valleyShader=(mobile:boolean)=>/* glsl */`
vec3 valleyGround(vec3 c, vec2 p, float dist) {
  float light=dot(c,vec3(.2126,.7152,.0722)), woody=1.-smoothstep(.1,.17,light);
  // Asphalt and yards have hardly any colour. The compressed photograph turns some of them purple: they go back to grey.
  float grown=max(smoothstep(.2,.5,1.-c.b/max(max(c.r,c.g),.01)),smoothstep(1.05,1.3,c.g/max(c.r,.01)));
  c=mix(light*vec3(1.05,1.02,.89),c,grown);
  float far=smoothstep(120.,900.,dist)*(1.-smoothstep(3000.,7000.,dist));
  ${mobile?`// What is smaller than a pixel would only sparkle: each noise fades into its mean.
  float crowns=0.;
  if (woody>0. && dist<2600.) crowns=(n2(p*.16+1.7)-.5)*.5*(1.-smoothstep(1300.,2600.,dist))+(dist<1000.?(n2(p*.42+8.3)-.5)*.35*(1.-smoothstep(500.,1000.,dist)):0.);`
  :'float crowns=(n2(p*.16+1.7)-.5)*.5+(n2(p*.42+8.3)-.5)*.35;'}
  float close=1.-smoothstep(350.,1500.,dist);
  if (close>0.) {
    // Tufts and bare patches, which break the wide pixels of the photograph.
    ${mobile?`float tuft=-.1*smoothstep(200.,600.,dist);
    if (dist<1100.) tuft+=(n2(p*.36+4.1)-.5)*.5*(1.-smoothstep(600.,1100.,dist));
    if (dist<420.) tuft+=(n2(p*1.05+2.3)-.5)*.3*(1.-smoothstep(200.,420.,dist));
    if (dist<160.) tuft+=(n2(p*2.9)-.5)*.2*(1.-smoothstep(80.,160.,dist));`
    :'float tuft=n2(p*.36+4.1)*.5+n2(p*1.05+2.3)*.3+n2(p*2.9)*.2*(1.-smoothstep(200.,600.,dist))-.5;'}
    c*=1.+(1.-woody)*close*tuft*mix(vec3(.18),vec3(.8,.62,.88),grown);
  }
  return c*(1.+woody*crowns*(.45+far)*(.4+far));
}
`
const rectangles=cityTile.parts!.map(({x,z,width,depth})=>`min(${width/2}.-abs(p.x-(${x}.)),${depth/2}.-abs(p.y-(${z}.)))`)
/** Metres from the outer edge of the sheets, negative beyond it. */
const rimDistance=`float rimOf(vec2 p) { return ${rectangles.reduce((a,b)=>`max(${a},${b})`)}; }\n`
/** Along the outer edge of the sheets the ground turns into that of the valley: the ground only, the roads cross it as they are. */
const rimShader=/* glsl */`
uniform sampler2D valleyMap;
vec3 towardsValley(vec3 c, vec2 p, float dist, float rim) {
  if (rim>170.) return c;
  vec2 uv=vec2(.5+(p.x-(${valleyTile.x}.))/${valleyTile.width}.,.5-(p.y-(${valleyTile.z}.))/${valleyTile.depth}.);
  if (any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.)))) return c;
  vec3 v=valleyGround(texture2D(valleyMap,uv).rgb,p,dist);
  return mix(v,c,smoothstep(0.,130.,rim-40.*n2(p*.021)));
}
`

/** The ground: a photograph over `area`, the overlays above it, the last one on top, and with `streets` the roads, Piazza Duomo and the materials of the classes. */
export const paintGround=patch('terreno',(material:THREE.MeshLambertMaterial,area:Area,layers:Overlay[],streets:boolean,mobile=false)=>{
  const extra=layers[0]?.classes, grid=extra?gridOf(layers[0].area):classGrid
  material.customProgramCacheKey=()=>`terrain-${layers.length}-${streets}-${mobile}-${!!extra}`
  material.onBeforeCompile = shader => {
    shader.uniforms.sheet={value:new THREE.Vector4(area.x,area.z,area.width,area.depth)}
    shader.vertexShader = 'uniform vec4 sheet; varying vec2 vGround;\n' + shader.vertexShader
      .replace('#include <uv_vertex>','vMapUv = .5+((modelMatrix*vec4(position,1.)).xz-sheet.xy)/vec2(sheet.z,-sheet.w);')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vGround = (modelMatrix*vec4(position,1.)).xz;')
    if (streets) Object.assign(shader.uniforms,{streetIndex:uniform('strade-indice'),streetData:uniform('strade-dati'),
      groundOrigin:{value:new THREE.Vector2(grid.west,grid.north)},groundClasses:uniform(extra??'suolo-classi'),
      groundDetail:uniform('suolo-dettaglio'),valleyMap:uniform('valley')})
    shader.uniforms.laneTable=uniform('strade-lontane')
    shader.uniforms.laneNight=uniform('notte')
    const overlays=layers.map(({photo,area,opacity},i)=>{
      shader.uniforms[`overlayMap${i}`]=uniform(photo)
      shader.uniforms[`overlayArea${i}`]={value:new THREE.Vector4(area.x,area.z,area.width,area.depth)}
      shader.uniforms[`overlayOpacity${i}`]=opacity?uniform(opacity):{value:1}
      // The class sheet spans the whole mesh. Blend the finished material into the valley, only once.
      if (extra) return `if (overlayOpacity${i}>0.) {
        vec4 r=overlayArea${i};
        diffuseColor.rgb=texture2D(overlayMap${i},vec2(.5+(vGround.x-r.x)/r.z,.5-(vGround.y-r.y)/r.w)).rgb;
      }`
      // Phones go from the top layer down, and stop where nothing of what lies below shows.
      if (mobile) return `if (below>.002 && overlayOpacity${i}>0.) {
        vec4 r=overlayArea${i};
        float edge=min(r.z*.5-abs(vGround.x-r.x),r.w*.5-abs(vGround.y-r.y));
        if (edge>0.) {
          float share=below*overlayOpacity${i}*smoothstep(0.,30.,edge);
          above+=share*textureGrad(overlayMap${i},vec2(.5+(vGround.x-r.x)/r.z,.5-(vGround.y-r.y)/r.w),groundX/vec2(r.z,-r.w),groundY/vec2(r.z,-r.w)).rgb;
          below-=share;
        }
      }`
      return `if (overlayOpacity${i}>0.) {
        vec4 r=overlayArea${i};
        float edge=min(r.z*.5-abs(vGround.x-r.x),r.w*.5-abs(vGround.y-r.y));
        if (edge>0.) {
          vec2 uv=vec2(.5+(vGround.x-r.x)/r.z,.5-(vGround.y-r.y)/r.w);
          diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(overlayMap${i},uv).rgb,overlayOpacity${i}*smoothstep(0.,30.,edge));
        }
      }`
    })
    const layered=mobile && layers.length && !extra?`vec3 above=vec3(0.);
      float below=1.;
      vec2 groundX=dFdx(vGround), groundY=dFdy(vGround);
      ${overlays.reverse().join('\n')}
      diffuseColor.rgb=above+below*diffuseColor.rgb;`:overlays.join('\n')
    shader.fragmentShader = `#define ON_GROUND
      varying vec2 vGround;
      ${layers.map((_,i)=>`uniform sampler2D overlayMap${i}; uniform vec4 overlayArea${i}; uniform float overlayOpacity${i};`).join('\n')}
      float h21(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
      ${valleyShader(!!mobile)}
      ${rimDistance}
      ${mobile?'#define GROUND_PHONE\n':''}
      ${extra?'#define GROUND_EXTRA\n':''}
      ${laneShader}
      ${streets?rimShader:''}
      ${streets?classShader:''}
      ${streets?squareShader:''}
      ${streets?streetShader:''}
      ` + shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      ${extra?'vec3 beforeSheet=diffuseColor.rgb;':''}
      ${layered}
      {
        float dist=length(vViewPosition);
        float luma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)), rim=rimOf(vGround);
        ${streets?`vec3 faceNormal=transpose(mat3(viewMatrix))*normalize(vNormal);
        float faceSteep=1.-clamp(faceNormal.y,0.,1.);
        #ifdef GROUND_EXTRA
        if (overlayOpacity0>0.) {
        #endif
        float classLuma;
        vec3 classed=${mobile?'dist>110.?groundFar(vGround,classLuma,dist):':''}groundNear(vGround,classLuma,dist);
        // The sheet only says how much lighter or darker than the average of its class the ground is.
        classed*=mix(1.,clamp(luma/classLuma,.45,1.6),.8);
        // From the air the sheet itself comes back in part, without its cast: the borders of the classes soften and the woods brighten.
        classed=mix(classed,diffuseColor.rgb*vec3(1.05,.92,.68),.2*smoothstep(40.,170.,dist)+.35*smoothstep(180.,600.,dist));
        // Concrete on a steep bank is a retaining wall: streaks of water run down it.
        // The 2 m class cells spill over the lip of the roadway onto the bank below.
        vec3 earth=vec3(.132,.115,.077)*clamp(luma/.14,.6,1.4)*(1.+gHeight*.7);
        #ifdef GROUND_EXTRA
        if (gAsphalt>0. && faceSteep>.025) {
          float scrub=smoothstep(.04,.64,n2(vGround*.21+7.)+.32*(n2(vGround*1.3)-.5)-faceSteep);
          earth=mix(vec3(.197,.131,.078),vec3(.085,.102,.034),scrub)*max(.25,1.+gHeight*1.8);
        }
        classed=mix(classed,earth,gAsphalt*smoothstep(.025,.11,faceSteep));
        #else
        classed=mix(classed,earth,gAsphalt*smoothstep(.055,.19,faceSteep));
        #endif
        ${mobile?'if (gConcrete>0. && faceSteep>.2 && dist<160.)':''} {
        float streak=n2(vec2(dot(vGround,vec2(-faceNormal.z,faceNormal.x))*4.,dot(vGround,faceNormal.xz)*.12))*.65+.35*n2(vec2(dot(vGround,vec2(-faceNormal.z,faceNormal.x))*17.,3.));
        classed*=1.-.42*streak*smoothstep(.2,.35,faceSteep)*gConcrete*(1.-smoothstep(60.,160.,dist));
        }
        // The large pitches (the flag of the class raster) are saturated green on the sheet: they keep it, with the grain of a lawn.
        float turf=gTurf*smoothstep(1.15,1.45,diffuseColor.g/max(diffuseColor.r,.01));
        vec3 sheet=diffuseColor.rgb*max(.5,1.+gHeight*.5);
        diffuseColor.rgb=towardsValley(mix(classed,sheet,turf),vGround,dist,rim);
        #ifdef GROUND_EXTRA
        }
        if (overlayOpacity0<1.) diffuseColor.rgb=mix(valleyGround(beforeSheet,vGround,dist),diffuseColor.rgb,overlayOpacity0);
        #endif
        `:`diffuseColor.rgb=valleyGround(diffuseColor.rgb,vGround,dist);`}
        ${streets?`diffuseColor.rgb=streets(diffuseColor.rgb,vGround,dist,faceSteep,luma);
        vec4 square=squareGround(vGround,clamp(.55*max(length(dFdx(vGround)),length(dFdy(vGround))),.001,.7));
        diffuseColor.rgb=mix(diffuseColor.rgb,square.rgb,square.a);`:''}
        diffuseColor.rgb=distantLanes(diffuseColor.rgb,vGround,dist,rim,${streets?'1.':'0.'});
      }`)
    if (streets) shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+roadFlat+squareNormal+(mobile?'':groundBump))
  }
})

/** Continuous courses across the triangles of a square, with joints, bevels and dirt collected at the edges. */
export const flagstones=patch('lastroni',(material:THREE.MeshLambertMaterial,origin:[number,number],axis:[number,number],chequered=false)=>{
  const jointWidth=chequered?'.003':'.005', gritScale=chequered?'.89':'.78', stainScale=chequered?'.34':'.31'
  const tintScale=chequered?'.28':'.16', mortarScale=chequered?'.54':'.72', lipScale=chequered?'.17':'.18'
  material.customProgramCacheKey=()=>'lastroni-'+chequered
  material.onBeforeCompile=shader=>{
    shader.uniforms.groundDetail=uniform('suolo-dettaglio')
    shader.uniforms.alignment={value:new THREE.Vector4(...origin,...axis)}
    shader.vertexShader='varying vec2 vPaving; uniform vec4 alignment;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 p=(modelMatrix*vec4(position,1.)).xz-alignment.xy;
        vPaving=vec2(dot(p,alignment.zw),dot(p,vec2(-alignment.w,alignment.z)));`)
    shader.fragmentShader=`varying vec2 vPaving;
      uniform sampler2D groundDetail;
      float stoneHash(vec2 p) {
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      {
        vec2 p=vPaving;
        vec2 size=${chequered?'vec2(.4)':'vec2(1.2,.6)'};
        vec2 q=p/size;
        ${chequered?`diffuseColor.rgb*=mix(1.,.59,mod(dot(floor(p*.5),vec2(1.)),2.));`:`q.x+=.5*mod(floor(q.y),2.);`}
        vec2 pixel=max(fwidth(p)*.5,vec2(.001));
        float detail=1.-smoothstep(.06,.32,max(pixel.x,pixel.y));
        float grit=texture2D(groundDetail,p/1.5).a-.5;
        float stain=texture2D(groundDetail,p/15.).a-.5;
        vec2 edge=(.5-abs(fract(q)-.5))*size+grit*.009;
        vec2 joint=(1.-smoothstep(vec2(${jointWidth})-pixel,vec2(${jointWidth})+pixel,edge))*min(${jointWidth}/pixel,1.);
        vec2 bevel=(1.-smoothstep(vec2(.012)-pixel,vec2(.012)+pixel,edge))*min(.012/pixel,1.);
        float mortar=max(joint.x,joint.y), lip=max(bevel.x,bevel.y)-mortar;
        float tint=stoneHash(floor(q))-.5;
        float dirty=(1.-smoothstep(.0,.08,min(edge.x,edge.y)))*smoothstep(-.05,.25,-stain+grit*.4);
        vec2 spot=p*4.;
        float speck=stoneHash(floor(spot));
        float gum=step(.93,speck)*(1.-smoothstep(.025,.079,length(fract(spot)-.5)+grit*.03))
          *(1.-smoothstep(.004,.023,max(pixel.x,pixel.y)));
        diffuseColor.rgb*=max(.25,1.+${gritScale}*grit+${stainScale}*stain+detail*(${tintScale}*tint-${mortarScale}*mortar+${lipScale}*lip-.19*dirty)-.44*gum);
      }`)
  }
})

/** Flowing water. The destination alpha records how much of the bank is still visible through it. `weirs` are [river, metres upstream of the confluence]. */
export const flowing=patch('acqua',(material:THREE.MeshPhongMaterial,weirs:[number,number][])=>{
  const tone=(hex:string)=>({value:new THREE.Color(hex)})
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,{
      seconds:uniform('secondi'), skylight:uniform('cielo-luce'), lips:{value:Array.from({length:Math.max(1,weirs.length)},(_,i)=>new THREE.Vector2(...weirs[i]??[-1,0]))},
      deep:tone('#424637'), shallow:tone('#958264'), horizon:tone('#deebef'), zenith:tone('#779ac1'), foamColor:tone('#e4ebe5'),
    })
    shader.vertexShader = `varying vec2 river; varying float vDepth; varying vec3 vWater; varying float vLane;
      attribute float depth; attribute float lane;
      ` + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n river = uv; vDepth = depth; vLane = lane;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vWater = (modelMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader = `uniform float seconds; uniform vec2 lips[${Math.max(1,weirs.length)}]; uniform vec3 deep, shallow, horizon, zenith, foamColor, skylight;
      varying vec2 river; varying float vDepth; varying vec3 vWater; varying float vLane;
      float h21(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
      ` + shader.fragmentShader
      .replace('#include <color_fragment>',`
        float u=river.x, s=river.y+seconds*1.1;
        float dp=max(vDepth,0.);
        if (dp<.01) discard;
        // A shared wave phase keeps the reflections continuous where the two rivers meet.
        vec2 wp=vWater.xz;
        // Bend the wave fronts, otherwise the sum reads as a woven pattern from above.
        vec2 bent=wp+vec2(n2(wp*.19),n2(wp*.19+13.7))*3.+vec2(n2(wp*1.1+5.),n2(wp*1.1+21.))*.65;
        vec2 g=vec2(0.); float h=0.;
        vec4 k1=vec4(1.7,.6,.7,0.), k2=vec4(-2.9,1.4,1.1,2.), k3=vec4(4.6,-2.1,1.9,4.), k4=vec4(.9,3.8,.8,1.), k5=vec4(-6.3,-3.6,2.4,3.), k6=vec4(8.1,4.4,3.1,5.);
        float ph;
        ph=dot(k1.xy,bent)+k1.w+seconds*k1.z; h+=.5*sin(ph);  g+=.5*k1.xy*cos(ph);
        ph=dot(k2.xy,bent)+k2.w+seconds*k2.z; h+=.4*sin(ph);  g+=.4*k2.xy*cos(ph);
        ph=dot(k3.xy,bent)+k3.w+seconds*k3.z; h+=.25*sin(ph); g+=.25*k3.xy*cos(ph);
        ph=dot(k4.xy,bent)+k4.w+seconds*k4.z; h+=.2*sin(ph);  g+=.2*k4.xy*cos(ph);
        ph=dot(k5.xy,bent)+k5.w+seconds*k5.z; h+=.12*sin(ph); g+=.12*k5.xy*cos(ph);
        ph=dot(k6.xy,bent)+k6.w+seconds*k6.z; h+=.08*sin(ph); g+=.08*k6.xy*cos(ph);
        g*=.6+.8*n2(wp*.35);
        h*=1.-.7*smoothstep(50.,240.,length(vViewPosition));
        float closeUp=1.-smoothstep(25.,170.,length(vViewPosition));
        vec2 q=wp*3.1; float a0=n2(q);
        g+=vec2(n2(q+vec2(.3,0.))-a0,n2(q+vec2(0.,.3))-a0)*(1./.3)*.55*closeUp;
        q=wp*8.3+7.7; a0=n2(q);
        g+=vec2(n2(q+vec2(.3,0.))-a0,n2(q+vec2(0.,.3))-a0)*(1./.3)*.4*closeUp;
        float calm=mix(.45,1.,smoothstep(.1,1.2,dp))*(1.-.75*smoothstep(90.,520.,length(vViewPosition)));
        vec3 wn=normalize(vec3(-g.x*.032*calm,1.,-g.y*.032*calm));
        vec3 V=normalize(cameraPosition-vWater);
        float cosv=clamp(dot(wn,V),0.,1.);
        float fres=.037+.77*pow(1.-cosv,3.55);
        vec3 R=reflect(-V,wn);
        vec3 sky=mix(horizon,zenith,smoothstep(.0,.65,R.y))*skylight;
        float depthT=smoothstep(.0,1.25,dp);
        vec3 body=mix(shallow,deep,depthT);
        body*=1.+h*.07*depthT+(n2(vec2(u*1.6,s*1.2))-.5)*.16;
        float shore=1.-smoothstep(.0,.45,dp);
        float wobble=n2(vec2(u*3.,s*2.2+seconds*.7));
        diffuseColor.rgb=body;
        // Foam at the weir and thin lines on the shallows.
        float d=-9.;
        for (int i=0;i<${Math.max(1,weirs.length)};i++) if (abs(lips[i].x-vLane)<.5) { float t=lips[i].y-river.y; if (t>-.6 && t<14.) d=t; }
        float streak=n2(vec2(u*5.5,s*.7))*.6+n2(vec2(u*13.,s*1.9))*.4;
        float drop=smoothstep(-.2,.35,d)*(1.-smoothstep(.5,1.2,d));
        float foam=smoothstep(.23,.9,d)*(1.-smoothstep(1.1,5.2,d+(streak-.5)*5.5+h*.6));
        float lace=shore*smoothstep(.55,.85,wobble)*.34;
        float fizz=n2(vec2(u*19.,s*6.));
        float whiteness=clamp(drop*(.18+streak*.86)+foam*(.11+streak*.48+fizz*.39)+lace,0.,1.);
        diffuseColor.rgb=mix(diffuseColor.rgb,foamColor,whiteness);
        // Keep exposed shallow margins visible through the water, as in the March view of the confluence.
        diffuseColor.a=smoothstep(.0,1.1,dp)*mix(.8,1.,depthT);
        float mirror=fres*(1.-whiteness)*(.6+.4*depthT);
      `)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
      .replace('#include <opaque_fragment>',`
        outgoingLight=mix(outgoingLight,sky*(.85+.3*smoothstep(.2,.9,h*.5+.5)),clamp(mirror,0.,.85));
        #include <opaque_fragment>`)
  }
})
