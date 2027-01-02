import * as THREE from 'three'
import { portalY, squareWorld } from './plan.ts'
import { lane, outline } from './piazza.ts'
import { patch } from '../ricette.ts'

const f = (n: number) => { const s = n.toFixed(4); return s.includes('.') ? s : s + '.' }
const [ox, oz] = squareWorld(0, 0), [ax, az] = squareWorld(1, 0)
const list = (points: [number, number][]) => `vec2[${points.length}](${points.map(([x, z]) => `vec2(${f(x)},${f(z)})`).join(',')})`

/**
 * Paving of Piazza Duomo in world coordinates, shared by the terrain and by the steps. The drawing in the middle is a regular
 * octagon with eight white petals in a white frame, measured on rectified photographs: circumradius 1.4 and 2.5 m, and a frame 10 m wide.
 * `squareTilt` leans the normals over the stones, so that the sun of the hour models them.
 */
export const squareShader = /* glsl */`
vec2 squareTilt=vec2(0.);
float sqHash(vec2 p) { vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float sqNoise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(sqHash(i),sqHash(i+vec2(1.,0.)),f.x),mix(sqHash(i+vec2(0.,1.)),sqHash(i+1.),f.x),f.y);
}
vec2 squareFrame(vec2 p) {
  p-=vec2(${f(ox)},${f(oz)});
  vec2 side=vec2(${f(ax - ox)},${f(az - oz)});
  return vec2(dot(p,side),dot(p,vec2(side.y,-side.x)));
}
float sqBand(float x,float halfWidth,float px) { return (1.-smoothstep(halfWidth-px,halfWidth+px,abs(x)))*min(1.,halfWidth/px); }

// Distance from the joint, a random number for the stone and the offset from its centre.
vec4 sqStones(vec2 p,float jitter) {
  vec2 cell=floor(p), f=fract(p), near=vec2(0.), away=vec2(0.);
  float a=9., b=9.;
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) {
    vec2 g=vec2(x,y), r=g+.5+jitter*(vec2(sqHash(cell+g),sqHash(cell+g+41.3))-.5)-f;
    float d=dot(r,r);
    if (d<a) { b=a; a=d; near=cell+g; away=r; }
    else if (d<b) b=d;
  }
  return vec4(sqrt(b)-sqrt(a),sqHash(near+7.9),away);
}

// Stones of a given size on their mortar. From afar only their mean colour is left.
// With round_ they are river pebbles set apart in the mortar, otherwise cut stones side by side.
vec3 sqCobbles(vec2 q,vec2 size,float jitter,float gap,float round_,vec3 dark,vec3 light,vec3 mortar,float px) {
  float fine=1.-smoothstep(.35,1.1,px/size.y);
  vec3 mean=mix(mix(dark,light,.45),mortar,.2+.2*round_);
  if (fine<=0.) return mean;
  vec4 s=sqStones(q/size,jitter);
  float edge=mix(s.x,min(s.x*1.3,.5+.2*fract(s.y*7.)-length(s.zw)),round_);
  float stone=smoothstep(gap*.3-px/size.y*.4,gap+px/size.y*.4,edge);
  vec3 color=mix(dark,light,s.y)*(1.+.16*(sqHash(vec2(s.y,3.))-.5)*vec3(1.,0.,-1.));
  color*=1.08-.7*dot(s.zw,s.zw);
  squareTilt=s.zw*size/size.y*-.55*stone*fine;
  return mix(mean,mix(mortar,color,stone),fine);
}

vec3 sqSlab(vec2 along,float size,float px) {
  float row=along.x/size, joint=(abs(fract(row)-.5)-.5)*size;
  float fine=1.-smoothstep(.03,.2,px);
  return vec3(.15,.15,.156)*(1.+.2*(sqHash(vec2(floor(row),floor(along.y)))-.5))*(1.-.45*fine*sqBand(joint,.012,px));
}

// The basalt of Corso Telesio, in courses across the lane as in src/walk/paving.ts: metres along the street and across it.
vec3 sqBasalt(vec2 at,float px) {
  float row=floor(at.x/.286), across=(at.y+.28*mod(row,2.)+.12*sqHash(vec2(row,3.)))/.56;
  vec2 joint=(abs(fract(vec2(at.x/.286,across))-.5)-.5)*vec2(.286,.56);
  float fine=1.-smoothstep(.02,.14,px), gap=max(sqBand(joint.x,.007,px),sqBand(joint.y,.007,px));
  return mix(vec3(.131,.133,.133),vec3(.131,.133,.133)*(.8+.4*sqHash(vec2(row,floor(across))))*(1.-.6*gap),fine);
}

vec3 squarePaving(vec2 p,float px) {
  vec2 at=squareFrame(p);
  float broad=sqNoise(p*.22), patchy=sqNoise(p*.9+19.);
  vec3 mortar=vec3(.262,.254,.232);
  vec3 color=sqCobbles(p,vec2(.092,.074),.85,.13,1.,vec3(.128,.127,.126),vec3(.33,.322,.302),mortar,px);
  color*=.82+.3*broad+.12*patchy;
  float weeds=smoothstep(.58,.95,broad*.55+patchy*.45+.14*smoothstep(4.,9.,at.x)+.25*sqBand(at.y-9.8,.2,.3)
    +.2*sqBand(at.y-12.6,.35,.3)*step(abs(at.x+.24),5.4)+.18*sqBand(abs(at.x+.24)-5.2,.22,.2)*step(at.y,20.));

  // The two lanes of Corso Telesio and the cobbled strip between them.
  const vec2 lane[${lane.length}]=${list(lane)};
  float off=1e3, along=0., run=0.;
  for (int i=0;i<${lane.length - 1};i++) {
    vec2 d=lane[i+1]-lane[i], r=p-lane[i];
    float l=length(d), t=clamp(dot(r,d)/(l*l),0.,1.), e=length(r-d*t);
    if (e<abs(off)) { off=e*sign(r.x*d.y-r.y*d.x); along=run+t*l; }
    run+=l;
  }
  float ragged=(sqNoise(p*2.1+5.)-.5)*.07;
  float slabs=smoothstep(-3.6-px,-3.6+px,off+ragged)*(1.-smoothstep(2.15-px,2.15+px,off+ragged))*smoothstep(.5-px,.5+px,abs(off+ragged*.5));
  // Up Via Salfi, above the mouth of the square, the street is round cobbles from wall to wall (C3D-61476AA8, foto 8).
  float mouth=smoothstep(27.,28.5,p.y);
  slabs*=mouth;
  float kerb=(1.-smoothstep(-3.6-px,-3.6+px,off+ragged))*mouth;
  if (kerb>0. && at.y>-1. && at.x<4.) color=mix(color,vec3(.225,.215,.2)*(.85+.3*patchy),kerb*.75);
  if (slabs>0.) {
    color=mix(color,sqBasalt(vec2(along,off),px)*(.84+.2*broad+.14*patchy),slabs);
    weeds*=1.-slabs;
    squareTilt*=1.-slabs;
  }

  vec2 q=at-vec2(-.24,18.1);
  float ring=max(max(abs(q.x),abs(q.y)),(abs(q.x)+abs(q.y))*.70711);
  float frame=q.y<0.?abs(q.x):ring;
  if (frame<5.4 && at.y<24.) {
    // Eight lines from the inner octagon to the corners of the frame.
    float turn=atan(q.y,q.x), wedge=mod(turn,.7853982)-.3926991;
    float spoke=length(q)*sin(wedge);
    float side=q.y<0.?at.y*1.:turn*5.;
    vec3 slab=sqSlab(vec2(side,frame*2.),1.05,px);
    vec2 tilt=squareTilt;
    if (at.y<12.77) {
      if (abs(frame-4.87)<.2) { color=mix(color,slab,sqBand(frame-4.87,.16,px)); squareTilt=tilt*.3; }
    } else {
      vec3 field=sqCobbles(p+3.3,vec2(.08,.064),.8,.14,.8,vec3(.13,.125,.118),vec3(.25,.24,.225),vec3(.19,.18,.165),px);
      vec2 pick=floor(p*vec2(5.6,7.));
      field*=.86+.2*broad+.16*patchy;
      field=mix(field,vec3(.36,.35,.32),(1.-smoothstep(.02,.07,px))*step(.965,sqHash(pick))*(1.-smoothstep(.2,.32,length(fract(p*vec2(5.6,7.))-.5))));
      vec2 fieldTilt=squareTilt;
      vec3 white=sqCobbles(p*mat2(.8,.6,-.6,.8)+9.,vec2(.085,.062),.7,.13,1.,vec3(.34,.335,.315),vec3(.52,.51,.48),vec3(.3,.285,.25),px);
      white*=.9+.14*patchy;
      float petals=1.-smoothstep(2.31-px,2.31+px,ring), band=sqBand(frame-4.46,.25,px);
      float pale=max(petals,band);
      vec3 inner=mix(field,white,pale);
      squareTilt=mix(fieldTilt,squareTilt,pale);
      float lines=max(sqBand(spoke,ring>2.31?.06:.075,px)*step(1.29,ring),sqBand(ring-1.36,.07,px));
      lines=max(lines,sqBand(at.y-12.92,.155,px));
      inner=mix(inner,slab,lines);
      float border=smoothstep(4.71-px,4.71+px,frame);
      inner=mix(inner,slab,border);
      squareTilt*=1.-.8*max(lines,border);
      float cover=1.-smoothstep(5.03-px,5.03+px,frame);
      color=mix(color,inner,cover);
      squareTilt=mix(tilt,squareTilt,cover);
      weeds*=1.-.92*cover;
    }
  }
  vec3 green=mix(vec3(.105,.12,.055),vec3(.17,.175,.095),sqNoise(p*5.));
  float tuft=smoothstep(.35,.75,sqNoise(p*7.)+.35*sqNoise(p*19.)-.1);
  return mix(color,green,weeds*mix(.4,tuft,1.-smoothstep(.05,.3,px))*.7);
}

/** Colour of the square and how much of the ground it covers. */
vec4 squareGround(vec2 p,float px) {
  vec2 r=p-vec2(90.,45.);
  if (dot(r,r)>1300.) return vec4(0.);
  const vec2 edge[${outline.length}]=${list(outline)};
  bool hit=false;
  for (int i=0;i<${outline.length};i++) {
    vec2 a=edge[i], b=edge[i==0?${outline.length - 1}:i-1];
    if ((a.y>p.y)!=(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) hit=!hit;
  }
  return hit?vec4(squarePaving(p,px),1.):vec4(0.);
}
`

export const squareNormal = 'normal=normalize(normal+mat3(viewMatrix)*vec3(squareTilt.x,0.,squareTilt.y));'

const spot = (shader: { vertexShader: string }) => {
  shader.vertexShader = 'varying vec3 vSpot;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSpot=(modelMatrix*vec4(position,1.)).xyz;')
}

/** Cobbled treads and the edge of the square, drawn as the ground around them. */
const cobbled = patch('piazza-ciottoli', (material: THREE.MeshLambertMaterial) => {
  material.onBeforeCompile = shader => {
    spot(shader)
    shader.fragmentShader = 'varying vec3 vSpot;\n' + squareShader + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float px=clamp(.55*max(length(dFdx(vSpot.xz)),length(dFdy(vSpot.xz))),.001,.7);
        diffuseColor.rgb*=squarePaving(vSpot.xz,px);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + squareNormal)
  }
  material.customProgramCacheKey = () => 'piazza-ciottoli'
})
export const cobbles = () => cobbled(new THREE.MeshLambertMaterial({ vertexColors: true }))

/** Grey slabs of the flights and of their walls: moss in the hollows, pale lichen on the edges. */
const slabbed = patch('piazza-lastre', (material: THREE.MeshLambertMaterial) => {
  material.onBeforeCompile = shader => {
    spot(shader)
    shader.fragmentShader = 'varying vec3 vSpot;\n' + squareShader + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 at=squareFrame(vSpot.xz);
      float px=clamp(.55*max(length(dFdx(vSpot)),length(dFdy(vSpot))),.001,.7);
      bool flat_=abs(normalize(cross(dFdx(vSpot),dFdy(vSpot))).y)>.6;
      float row=floor(flat_?at.y/.5:vSpot.y/.157), fine=1.-smoothstep(.02,.12,px);
      float joint=(abs(fract(at.x/1.15+.37*row)-.5)-.5)*1.15;
      float tone=sqHash(vec2(floor(at.x/1.15+.37*row),row));
      float broad=sqNoise(vSpot.xz*.5+vSpot.y*.7), spots=sqNoise(vec2(at.x*13.,(flat_?at.y:vSpot.y)*15.)+3.);
      diffuseColor.rgb*=.8+.16*tone+.3*broad;
      diffuseColor.rgb*=1.-.55*fine*sqBand(joint,.012,px);
      if (!flat_) diffuseColor.rgb*=.62+.38*smoothstep(0.,.09,mod(vSpot.y-.03,.157));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.72,.42),smoothstep(.45,.85,sqNoise(vSpot.xz*1.3+vSpot.y*2.)*.7+.3*spots)*(flat_?.25:.7));
      float flecks=sqNoise(vec2(at.x*48.,(flat_?at.y:vSpot.y)*71.));
      float lip=flat_?0.:smoothstep(.12,.15,mod(vSpot.y-.03,.157));
      diffuseColor.rgb+=vec3(.19,.178,.14)*smoothstep(.54,.9,spots*.55+.45*flecks+lip*.22)*fine*(.35+.65*broad);`)
  }
  material.customProgramCacheKey = () => 'piazza-lastre'
})
export const slabs = () => slabbed(new THREE.MeshLambertMaterial({ vertexColors: true }))

/** Rain stains on the stone of the facade: dark streaks that start under each cornice and fade downwards. */
export const drips = patch('colature', (material: THREE.MeshLambertMaterial) => {
  const before = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 from=vSpot.xz-vec2(${f(ox)},${f(oz)});
        float h=vSpot.y-${f(portalY)}, x=dot(from,vec2(${f(ax - ox)},${f(az - oz)}));
        float eave=abs(x)<6.?19.32-.35*abs(x):11.75-.32*(abs(x)-6.);
        vec4 ledges=vec4(eave,9.05,6.92,4.92);
        float stain=0.;
        // Only on the front of the church, not on its sides.
        if (dot(from,vec2(${f(az - oz)},${f(ox - ax)}))>-.4) for (int i=0;i<4;i++) {
          if ((i==2 && abs(x)>4.85) || (i==3 && abs(x-8.*sign(x))>1.6)) continue;
          float below=ledges[i]-h, reach=.26+1.6*patches(vec2(x*2.3,float(i)*7.));
          if (below>0. && below<reach) {
            float streak=patches(vec2(x*5.5,h*.7+float(i)*3.))*.65+patches(vec2(x*28.,h*3.))*.35;
            stain=max(stain,(1.-below/reach)*smoothstep(.43,.85,streak));
          }
        }
        diffuseColor.rgb*=1.-vec3(.36,.38,.4)*stain;
      }`)
  }
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + '-colature'
})
