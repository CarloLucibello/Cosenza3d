import * as THREE from 'three'
import { cityTile } from './areas.ts'
import { pavingShader } from './piazzali.ts'
import { uniform } from './ricette.ts'

// The shader groups the non-motorised paths together from 'paving' onwards.
export const roadKinds=['base','service','street','roundabout','single','avenue','motorway','magna','umberto','stadi',
  'fasce','cubetti','ciottoli','lastre','bus','aisle','paving','steps','mancini'] as const
export const roadKindBits=5, marginStep=4
export const manciniShoulder=1.6

// Origin, direction parallel to the facade and rectangles in metres from the doors.
export const stadiCourt={origin:[-2190,-2189],axis:[.929,-.371],rects:[[-19,19,-22.9,-5.1]],size:[.24,.16],color:[.236,.224,.205]}
export const forecourts=[
  stadiCourt,
  {origin:[-2468.03,-2678.95],axis:[.952,-.306],rects:[[0,27,-.3,30],[25,39,23,41]],size:[.22,.13],color:[.277,.236,.192]},
]

// Survey of the legibility of the approaches, docs/strati/README.md.
const existingKerbs=[
  [-113,-60,26,70], // Corso Vittorio Emanuele II, access to the west
  [-1038,-969,-1888,-1813], // Via Ludovico Ariosto, at Via Eduardo De Filippo
  [-1147,-998,-2201,-2152], // Strada dell’Unità d’Italia, at Via Padre Giglio
]

function courtShader({origin,axis,rects,size,color}:typeof forecourts[number]) {
  const [dx,dz]=axis, reach=Math.max(...rects.map(([u,v,a,b])=>Math.max(u*u,v*v)+Math.max(a*a,b*b)))+100
  const mask=(axis:string,a:number,b:number)=>`band(uv.${axis}-(${((a+b)/2).toFixed(3)}),${((b-a)/2).toFixed(3)},px)`
  const masks=rects.map(([u,v,a,b])=>`apron=max(apron,${mask('x',u,v)}*${mask('y',a,b)});`)
  return `{
    vec2 court=point-vec2(${origin});
    if (dot(court,court)<${reach.toFixed(2)}) {
      vec2 uv=vec2(dot(court,vec2(${dx},${dz})),dot(court,vec2(${-dz},${dx})));
      float apron=0.;
      ${masks.join('\n')}
      vec3 paving=vec3(${color})*slabs(uv,vec2(${size}),px);
      ground=mix(ground,paving*(.73+.5*n2(uv*.32)),fade*apron);
    }
  }`
}

// Cells of 16 m over the city, and texels in a row of the two tables that say which roads cross each cell.
export const cell=16, rowSize=1024
export const west=cityTile.x-cityTile.width/2, north=cityTile.z-cityTile.depth/2
export const columns=Math.ceil(cityTile.width/cell), rows=Math.ceil(cityTile.depth/cell)
export const unloadedRoad=2**24-1

const roadShader=/* glsl */`
// Phones skip the wear that a pixel of px metres would smear anyway: it costs more than all the rest of the road.
#ifdef GROUND_PHONE
#define SHOWS(size) px<size
#else
#define SHOWS(size) true
#endif
uniform highp sampler2D streetIndex, streetData;
float gRoad=0.;
ivec2 streetAddress(int i) { return ivec2(i&(streetStride-1), i>>streetShift); }
int streetAt(int i) { return int(texelFetch(streetIndex,streetAddress(i),0).r); }

vec4 vergeKind(int pair, int side) {
  int kind=(pair>>side)&3;
  return vec4(equal(ivec4(kind),ivec4(0,1,2,3)));
}

int vergeAt(int sampleIndex) {
  vec4 samples=texelFetch(streetData,streetAddress(sampleIndex/4),0);
  return int(samples[sampleIndex%4]);
}

vec4 roadside(int profile, float fraction, float length_, float across, inout float edge) {
  int side=across<0.?0:2;
  if (profile<16) return vergeKind(profile,side);
  float steps=ceil(length_/${marginStep}.);
  float s=clamp(fraction,0.,1.)*steps;
  int base=profile-16, first=base+int(s), last=base+int(steps);
  int a=vergeAt(first), b=vergeAt(min(first+1,last));
  float t=smoothstep(0.,1.,fract(s));
  #ifdef GROUND_EXTRA
  int shift=across<0.?4:10;
  edge-=.1*mix(float((a>>shift)&63),float((b>>shift)&63),t);
  #endif
  return mix(vergeKind(a,side),vergeKind(b,side),t);
}

float band(float x, float halfWidth, float pixel) {
  return (1.-smoothstep(halfWidth-pixel,halfWidth+pixel,abs(x)))*min(1.,halfWidth/pixel);
}

float slabs(vec2 uv, vec2 size, float px) {
  vec2 p=uv/size;
  p.x+=.5*mod(floor(p.y),2.);
  vec2 gap=(.5-abs(fract(p)-.5))*size;
  float seam=min(gap.x,gap.y);
  float tile=h21(floor(p));
  return 1.+(1.-smoothstep(.035,.18,px))*((tile-.5)*.24
    -.42*band(seam,.009,px)+.12*band(seam-.016,.005,px));
}

float ironwork(vec2 uv, float px) {
  float frame=max(abs(uv.x),abs(uv.y));
  float slot=band(fract(uv.x*15.)-.5,.2,px*15.)*band(uv.y,.23,px);
  return band(frame,.3,px)*(.51+.36*slot+.34*band(frame-.276,.015,px));
}

${pavingShader}

// The stone streets of the old town: river stones, with or without the two dark tracks for the wheels, courses of basalt setts, slabs.
// Read on the photographs listed in scripts/fondi_rilievi.json, sizes estimated from the width of the street.
vec3 stoneStreet(int kind, vec2 point, vec2 uv, vec2 gx, vec2 gy, float px, float edge, float wear, float broad) {
  vec4 detail=textureGrad(groundDetail,point/1.8,gx/1.8,gy/1.8);
  float grit=detail.a-.5, aggregate=textureGrad(groundDetail,point/5.1,gx/5.1,gy/5.1).a-.5;
  float dirt=smoothstep(.1,.75,n2(point*1.9)+.5*broad+.35*(1.-smoothstep(.1,.9,edge)));
  float relief;
  vec3 tone;
  if (kind==road_cubetti) {
    // Courses across the street, a little wavy.
    vec2 q=vec2(uv.y,uv.x+.05*(n2(vec2(uv.y*.8,uv.x*.3))-.5));
    vec2 size=vec2(.205,.125), cellId=q/size;
    cellId.x+=.5*mod(floor(cellId.y),2.)+.35*h21(vec2(floor(cellId.y),3.));
    vec2 gap=(.5-abs(fract(cellId)-.5))*size;
    float stone=h21(floor(cellId));
    float cover=smoothstep(.004-px,.017+px,min(gap.x,gap.y)+.004*grit);
    relief=mix(.62,.86+.3*stone,mix(1.,cover,1.-smoothstep(.02,.11,px)));
    tone=mix(vec3(.112,.111,.109),vec3(.158,.149,.134),step(.78,stone)*.35);
    gHeight=cover*1.5+.5*stone+grit;
  } else if (kind==road_lastre) {
    relief=slabs(uv.yx,vec2(.6,.4),px);
    tone=vec3(.205,.197,.183);
  } else {
    // The stones of Piazza Duomo, squareShader. Weeds and earth between them where nobody drives.
    float quiet=kind==road_fasce?smoothstep(.95,1.5,abs(uv.y)):smoothstep(1.1,.1,edge);
    vec3 joints=mix(vec3(.2,.185,.158),mix(vec3(.13,.11,.08),vec3(.085,.105,.045),smoothstep(.4,.7,n2(point*.9+3.))),dirt*quiet);
    tone=sqCobbles(kind==road_ciottoli?point:uv,vec2(.105,.082),.82,.12,1.,vec3(.118,.115,.109),
      kind==road_ciottoli?vec3(.245,.235,.215):vec3(.31,.295,.262),joints,px);
    relief=1.;
    if (kind==road_fasce) {
      float across=abs(uv.y)-.69, track=band(across,.31,px+.006);
      vec2 size=vec2(.92,.62), slab=vec2(uv.x+(uv.y>0.?.37:0.),across+.31)/size, gap=(.5-abs(fract(slab)-.5))*size;
      vec3 basalt=vec3(.099,.1,.102)*(.88+.3*h21(floor(slab)+step(0.,uv.y)*7.))*(1.-.4*band(min(gap.x,gap.y),.007,px));
      // A thin joint holds the slabs.
      tone=mix(tone*(1.-.3*band(abs(across)-.335,.022,px)),basalt,track);
      squareTilt*=1.-track;
    }
  }
  return tone*relief*(1.+.7*grit+.3*aggregate+.3*broad+.18*wear-.16*dirt);
}

vec3 streets(vec3 ground, vec2 point, float range, float steep, float luma) {
  vec2 gx=dFdx(point), gy=dFdy(point);
  float px=clamp(.55*max(length(gx),length(gy)),.001,.7);
  ivec2 cell=ivec2(floor((point-streetOrigin)/streetCell));
  if (range>620. || any(lessThan(cell,ivec2(0))) || any(greaterThanEqual(cell,streetGrid))) return ground;
  float fade=1.-smoothstep(350.,620.,range);
  ${forecourts.map(courtShader).join('\n')}
  int i=cell.x+streetGrid.x*cell.y, first=streetAt(i), last=streetAt(i+1);
  if (first<last && streetAt(first)==${unloadedRoad}) return ground;
  float best=-100., edge=-100., radius=0., across=0., along=0., zebra=0., crossing=100.;
  float branch=-100., mainDepth=-100., cap=0., fraction=0., spanLength=0.;
  float paving=0.;
  int kind=road_base, profile=0;
  vec2 axis=vec2(0.), outward=vec2(0.), heading=vec2(1.,0.);
  bool junction=false;
  for (int j=first;j<last;j++) {
    int index=streetAt(j);
    if (index<0) {
      if (range<300.) {
        vec4 apron=pavingAt(-index-1,ground,point,gx,gy,px,luma);
        float cover=apron.a*(1.-smoothstep(100.,300.,range));
        ground=mix(ground,apron.rgb,cover);
        paving=max(paving,cover);
      }
      continue;
    }
    vec4 line=texelFetch(streetData,streetAddress(index),0);
    vec4 info=texelFetch(streetData,streetAddress(index+1),0);
    vec2 p=point-line.xy;
    float s=dot(p,line.zw), d=dot(p,vec2(-line.w,line.z));
    int data=int(info.z);
    if (data<0) {
      // One segment per row of stalls. Its last component is the pitch of the dividers.
      if (s>-.4 && s<info.x+.4 && abs(d)<info.y+.4 && range<180.) {
        float divider=abs(mod(s+.5*info.w,info.w)-.5*info.w);
        float border=abs(d)-info.y;
        float side=clamp(.55*length(vec2(dot(gx,line.zw),dot(gy,line.zw))),.001,px);
        vec2 n=vec2(-line.w,line.z);
        float front=clamp(.55*length(vec2(dot(gx,n),dot(gy,n))),.001,px);
        float ink=max(band(divider,.055,side)*band(d,info.y+.055,front),
          band(border,.055,front)*band(s-.5*info.x,.5*info.x+.055,side));
        float wear=n2(point*2.)+.5*n2(point*26.);
        ground=mix(ground,vec3(.77,.74,.67),ink*(.19+.57*smoothstep(.22,1.12,wear))*(1.-smoothstep(80.,180.,range)));
      }
      continue;
    }
    int k=data&${(1<<roadKindBits)-1};
    if (k==road_base) {
      if (abs(d)<info.y) {
        crossing=min(crossing,abs(s));
        float stripe=fract(d+.5)-.5;
        if (abs(d-stripe)<=info.y-.4)
          zebra=max(zebra,band(s,1.55,px)*band(stripe,.247,px));
      }
      continue;
    }
    float u=clamp(s,0.,info.x);
    float depth=info.y-length(p-line.zw*u);
    if (depth < -5.) continue;
    if (k<road_bus && depth>-2.4) {
      // Round the inside of a turn only where two different directions meet.
      bool other=abs(dot(axis,line.zw))<.80;
      if (depth>mainDepth) {
        if (other) branch=mainDepth;
        mainDepth=depth;
        axis=line.zw;
      } else if (other) branch=max(branch,depth);
    }
    // A branch must cut through the pavement of the through road.
    float score=depth;
    if (k==road_paving || k==road_steps) score-=2.2;
    if (score>best) {
      best=score; kind=k; edge=depth; radius=info.y; heading=line.zw;
      along=info.w+s;
      across=sign(d)*(info.y-depth);
      outward=(p-line.zw*u)/max(.001,info.y-depth);
      cap=abs(s-u);
      fraction=u/info.x;
      spanLength=info.x;
      profile=data>>${roadKindBits};
    }
  }
  gHeight*=1.-.63*paving;
  if (kind==road_base) return ground;
  if (kind==road_aisle || kind==road_bus) {
    // The parking aisle is flush with the apron on either side.
    if (edge< -1.8) return ground;
    float track=band(abs(across)-.83,.24,.34);
    gRoad=fade*smoothstep(-.30,.22,edge)*.64;
    float grain=textureGrad(groundDetail,point/1.8,gx/1.8,gy/1.8).a-.5;
    vec3 surface=vec3(.158,.157,.15)*(1.+grain*.95+.28*(n2(point*.18)-.5)-.14*track);
    vec3 apron=mix(ground,surface,gRoad);
    if (kind==road_bus && cap<.1) {
      float pxSide=clamp(.6*length(vec2(dot(gx,outward),dot(gy,outward))),.001,px);
      float line=band(edge-.21,.065,pxSide);
      apron=mix(apron,vec3(.76,.71,.55),line*(.58+.32*grain)*fade);
    }
    return apron;
  }
  float dist=abs(across), width=.34;
  bool walk=kind>=road_paving, stone=kind>=road_fasce && kind<=road_lastre;
  if (!walk && branch>-2.4) {
    float join=max(0.,1.5-(edge-branch));
    edge+=join*join/6.;
    junction=branch>-.35;
  }
  // At eye level the footprint of a pixel along the street can be metres long but only centimetres across.
  float lateral=clamp(.6*length(vec2(dot(gx,outward),dot(gy,outward))),.001,px);
  bool median=kind==road_magna && across<0.;
  bool motorway=kind==road_motorway;
  float roundabout=length(point-vec2(-1381.1,-2259.1));
  bool bruzi=kind==road_umberto && point.x> -265. && point.x< -180.;
  float existing=median || motorway || roundabout<32. || bruzi ? 1. : 0.;
  if (!walk && existing==0. && edge<1.4) {
    ${existingKerbs.map(([x0,x1,z0,z1])=>
      `existing=max(existing,smoothstep(-8.,0.,min(min(point.x-(${x0}.),${x1}.-point.x),min(point.y-(${z0}.),${z1}.-point.y))));`).join('\n    ')}
  }
  vec4 margin=vec4(0.,0.,0.,1.);
  #ifdef GROUND_EXTRA
  float paintedEdge=edge;
  bool byVerge=edge<1.4 || profile>=16;
  #else
  bool byVerge=edge<1.4;
  #endif
  if (!walk && !stone && existing<1. && byVerge) {
    margin=roadside(profile,fraction,spanLength,across,edge);
    width=mix(mix(.56,1.05,margin.x+margin.y),.34,existing);
  }
  if (walk) width=kind==road_mancini?(across>0.?${manciniShoulder}:.23):.38;
  if (motorway) width=.55;
  if (median) width=4.8;
  float cover=smoothstep(-width-.055-lateral,-width+.055+lateral,edge)*fade;
  if (kind==road_paving) cover*=1.-paving;
  if (!walk && !median)
    cover*=1.-existing*smoothstep(.10,.31,steep)*(1.-smoothstep(.0,.63*radius,edge));
  // Stone runs from wall to wall: it takes the paved ground on either side.
  if (stone) cover=max(cover,fade*smoothstep(-2.4,-1.7,edge)*smoothstep(.45,.8,gPaved)*(1.-smoothstep(.08,.2,steep)));
  if (cover<=0.) return ground;

  vec2 uv=vec2(along,across);
  float wear=n2(point*.26)-.5;
  float broad=n2(point*.07)-.5;
  vec2 broken=point/1.2+vec2(.31*broad,.19*wear);
  float grain=(textureGrad(groundDetail,broken,gx/1.2,gy/1.2).a-.5)*2.7;
  grain=max(grain,-.32+min(.0,wear*.83));
  vec3 color;
  float asphalt=1.;
  if (kind==road_mancini) {
    color=vec3(.347,.103,.096)*(1.+grain*.5+wear*.46+broad*.27);
    float worn=smoothstep(.15,.55,wear+.35*grain)*band(dist-.65,.24,.31);
    color=mix(color,vec3(.19,.165,.15)*(1.+grain*.48),worn*.65);
    float white=max(band(edge-.095,.047,px),band(across,.05,px)*band(mod(along,2.)-1.,.51,px));
    color=mix(color,vec3(.79,.76,.68),white*clamp(.78+.27*wear+.22*grain,.32,1.));
    vec3 rim=vec3(.245,.224,.207)*slabs(uv,vec2(.31,.44),px)*(1.+.38*wear+grain*.25);
    color=mix(rim,color,smoothstep(-.05-px,.02+px,edge+wear*.15));
    color*=1.-.33*band(edge+.08,.042,px);
  } else if (walk) {
    color=kind==road_steps?vec3(.235,.222,.2):vec3(.37,.35,.313);
    if (kind==road_steps) {
      // The steps themselves are models, src/scalinate.ts.
      color*=slabs(uv,vec2(.5,.38),px);
    } else color*=slabs(uv,vec2(.46,.64),px);
    color*=1.+grain*.14+wear*.21;
  } else {
    float base=kind==road_stadi?.12:kind==road_magna?.19:kind==road_street?.185:.17;
    base=mix(.078,base,smoothstep(29.,50.,roundabout));
    float lane=kind==road_single || radius<2.6?0.:radius*.51;
    float tracks=band(abs(dist-lane)-.79,.25,.32);
    mat2 bias=mat2(.113,.06,-.06,.113);
    float grit=(textureGrad(groundDetail,bias*point,bias*gx,bias*gy).a-.5)*2.4;
    float oldKerb=1.;
    if (existing>0. && !median && !motorway && edge<1.2) {
      vec2 middle=point+outward*(edge+1.5)+heading*((floor(along/9.)+.5)*9.-along);
      float paved=0.;
      for (int i=-1;i<=1;i++) paved+=step(mod(groundByte(ivec2(floor((middle+heading*(3.6*float(i))-groundOrigin)*.5))),8.),3.5);
      oldKerb=step(2.5,paved);
    }
    float kerbed=mix(margin.w,oldKerb,existing);
    if (stone) color=stoneStreet(kind,point,uv,gx,gy,px,edge,wear,broad);
    else {
    // Polished by the tyres: smoother and a little darker.
    color=vec3(.99,1.,1.02)*base*(1.+grain*.61*(1.-.45*tracks)+grit*.24+wear*.29+broad*.37-.08*tracks);
    // Dust collects against the stone. The tyres leave the centre of a one-lane road less polished.
    float gutter=band(edge-.105,.17,lateral+.05)*kerbed;
    float sediment=smoothstep(.15,.55,wear+.42*grit+.29*grain);
    color*=1.-.24*gutter-.13*tracks*(.5+broad);
    color=mix(color,vec3(.236,.192,.131)*(1.+grain*.65),gutter*sediment*.7);
    // Stones of the aggregate, 8 to 12 mm, some of them light.
    if (SHOWS(.05)) {
      vec2 gravel=point*90.;
      float stone=smoothstep(.46,.3,length(fract(gravel)-.5))*smoothstep(.05,.0,px);
      float tone=h21(floor(gravel));
      color*=1.+stone*(tone>.86?.5:tone<.22?-.3:0.);
    }
    // Oil dripped from parked cars along the kerb.
    if (SHOWS(.2)) color*=1.-.2*smoothstep(.74,.86,n2(vec2(along*2.3,edge*5.)+radius))*band(edge-.5,.5,px+.1)*step(.55,h21(vec2(floor(along/18.),radius)));
    // The fine network of cracks of old asphalt, where it is worn.
    float worn_=smoothstep(.45,.68,n2(point*.045+7.3)+.3*wear);
    if (SHOWS(.12)) {
    vec2 net=mat2(.94,.34,-.34,.94)*point/1.15+(vec2(n2(point*.9),n2(point*.9+5.))-.5)*.7;
    vec2 cellId=floor(net), within=fract(net);
    float dx=min(within.x,1.-within.x), dy=min(within.y,1.-within.y);
    float lineX=(1.-smoothstep(.0,.009+px*.9,dx))*step(.66,h21(vec2(within.x<.5?cellId.x:cellId.x+1.,cellId.y)+4.1));
    float lineY=(1.-smoothstep(.0,.009+px*.9,dy))*step(.66,h21(vec2(cellId.x,within.y<.5?cellId.y:cellId.y+1.)+9.7));
    color*=1.-.42*max(lineX,lineY)*worn_*smoothstep(.3,.55,n2(point*2.1+3.))*(.4+.6*n2(point*.7));
    }
    // From afar the cracks are a tone: what they darken on average.
    else color*=1.-.12*px*worn_;
    if (kind!=road_motorway && kind!=road_roundabout && !junction && crossing>2.1 && SHOWS(.5)) {
      // Worn places of the carriageway, in blocks of 31 m along it: a patch, a trench, a crack. Their edges are straight.
      float blockAlong=along+5.;
      vec2 id=vec2(floor(blockAlong/31.),radius);
      float shape=h21(id), place=h21(id+3.7), size=h21(id+8.1), spare=max(radius-1.1,.2);
      float left=mod(blockAlong,31.);
      float sealed=.34;
      if (shape<.16) {
        // One or two patches of new asphalt: clean rectangles of 1 to 4 m, with a sealed border.
        for (int n=0;n<2;n++) {
          if (n==1 && h21(id+2.2)<.65) break;
          float length_=(.5+1.5*h21(id+float(n)*3.1+1.4))*.9, width_=min(.4+.7*h21(id+float(n)*5.3+1.9),spare*.9);
          float lat=(h21(id+float(n)+6.7)*2.-1.)*(spare-width_);
          vec2 q=vec2(left-6.-place*10.-float(n)*length_*.8,across-lat-float(n)*.5);
          float box=band(q.x,length_,.03+px)*band(q.y,width_,.03+px);
          float rim=box-band(q.x,length_-.05,.025+px)*band(q.y,width_-.05,.025+px);
          color*=1.-box*(1.-(h21(id+5.3)<.7?.66:1.18));
          color*=1.-sealed*clamp(rim,0.,1.);
        }
      } else if (shape<.3) {
        // A trench along the lane, 40 to 70 cm wide, closed with a sealed line on both edges.
        float length_=3.+9.*size, w=.2+.15*h21(id+6.2), lat=(h21(id+4.4)*2.-1.)*(spare-w);
        vec2 q=vec2(left-2.-place*8.,across-lat);
        float box=band(q.x,length_,.03+px)*band(q.y,w,.03+px);
        float rim=box-band(q.x,length_-.04,.02+px)*band(q.y,w-.04,.02+px);
        color*=1.-box*(1.-(h21(id+5.9)<.6?.72:1.14));
        color*=1.-sealed*clamp(rim,0.,1.);
      } else if (shape<.38) {
        // A trench across the road, from side to side.
        float w=.22+.12*h21(id+6.6);
        vec2 q=vec2(left-4.-place*20.,0.);
        float box=band(q.x,w,.03+px)*band(across,radius+.05,.05);
        float rim=box-band(q.x,w-.04,.02+px)*band(across,radius+.05,.05);
        color*=1.-box*(1.-(h21(id+5.9)<.6?.74:1.12));
        color*=1.-sealed*clamp(rim,0.,1.);
      }
      // Cracks along the carriageway, and across it where the ground has moved.
      if (SHOWS(.08)) {
      float wobble=(n2(vec2(along*.35,radius))-.5)*.5+(n2(vec2(along*2.1,id.x))-.5)*.06;
      float crack=band(across-(place*2.-1.)*spare+wobble,.006,px)*smoothstep(.35,.5,n2(vec2(along*.11,id.x+place*30.)))*smoothstep(.3,.55,n2(vec2(along*.9,id.x)))*(.45+.55*n2(vec2(along*.3,5.)));
      float tick=band(mod(along+h21(id+2.)*40.,23.)-11.5,.006,px)*band(across+.3*(n2(vec2(along*.6,1.))-.5),radius*.7,.1)*step(.5,h21(id+11.));
      color*=1.-.5*max(crack,tick);
      }
      // Drain grates against the kerb, on one side only.
      float sideOfGrate=h21(id+13.)<.5?-1.:1.;
      if (SHOWS(.25)) color*=1.-.84*ironwork(vec2(mod(blockAlong,27.)-12.,edge-.52),px)*step(0.,across*sideOfGrate)*kerbed;
    }
    }
    // Long stretches of other wear: a band of lighter, faded asphalt and a band of darker.
    color*=1.+.22*(n2(vec2(along*.045,across*.17+radius))-.5)*2.;
    if (bruzi) {
      float joint=across+.92+wear*.3+.09*(n2(point*3.)-.5)+.05*(n2(point*11.)-.5);
      vec3 stone=vec3(.119,.114,.11)*slabs(uv,vec2(.14,.11),px)*(1.+wear*.67+grain*.16);
      color=mix(stone,color*vec3(1.33,1.27,1.15),smoothstep(-.12-px,.06+px,joint));
      color*=1.+band(joint-.16,.14,px+.05)*(.16+.3*wear);
    }
    float paint=zebra;
    if (!bruzi && !junction && cap<.33*radius && crossing>2.1 && roundabout>18. && (kind==road_avenue || kind==road_single || kind==road_umberto ||
        kind==road_magna || kind==road_stadi || kind==road_motorway)) {
      float shoulder=kind==road_motorway?1.22:.35;
      float worn=smoothstep(.34,.79,n2(point*2.7)+.33*wear+.4*grain);
      float border=band(edge-shoulder,.068,lateral)*(1.-.43*worn);
      #ifdef GROUND_EXTRA
      // Avoid drawing a stripe where a bank encroaches on a lane.
      border*=1.-smoothstep(.2,1.3,paintedEdge-edge);
      #endif
      if (kind==road_magna && !median) border*=band(mod(along,6.)-3.,1.65,px);
      paint=max(paint,border);
      if (kind!=road_single && radius>3.1)
        paint=max(paint,band(across,.073,lateral)*band(mod(along,7.5)-3.75,1.55,px)*(1.-.32*worn));
    }
    color=mix(color,vec3(.79,.77,.71)*(1.+grain*.28),paint*clamp(.79+wear*.4+grain*.26,.24,1.));
    vec3 oldColor=color;
    if (existing>0.) {
      vec3 shoulder=vec3(.396,.371,.33)*slabs(uv,vec2(.48,.48),px);
      if (median) shoulder=mix(vec3(.094,.137,.045),vec3(.25,.195,.127),
        smoothstep(-.35,.67,wear+broad+.35*grain))*(1.+grain*.6+grit*.36);
      if (motorway) shoulder=vec3(.201,.186,.154);
      float piece=floor(along*.9);
      float gap=step(.96,h21(vec2(piece,radius)+17.)), dirty=step(.8,h21(vec2(piece,radius)+23.));
      vec3 kerb=vec3(.42,.4,.36)*(1.-.5*dirty*(.5+.5*n2(point*4.)))*(1.-.46*band(fract(along*.9)-.5,.012,px))*(.9+.2*grain);
      kerb=mix(kerb,vec3(.27,.21,.15)*(.75+.5*n2(point*14.))*(1.+grit*.2),gap);
      vec3 channel=vec3(.36,.345,.32)*(1.+grain*.2)*(1.-.4*band(mod(along,2.)-1.,.01,px))*(1.-.35*band(abs(edge+.15)-.15,.012,px));
      float lowKerb=step(.45,h21(vec2(floor(along/90.),radius)));
      shoulder=mix(shoulder,median?.5*kerb:mix(channel,kerb,lowKerb),band(edge+mix(.15,.07,lowKerb),mix(.15,.07,lowKerb),lateral));
      shoulder*=1.+wear*.25+grain*.18;
      float wash=(n2(point*.78)-.5)*.5+(n2(point*3.1)-.5)*.29;
      vec3 verge=mix(ground,vec3(.235,.207,.153)*(.8+.32*grit+.4*wear+.51*grain),.54*smoothstep(-.61,-.02,edge+wash));
      float ragged=(n2(point*2.3)-.5)*.29+(n2(point*9.)-.5)*.13+.45*wash;
      oldColor=mix(mix(verge,shoulder,oldKerb),color,smoothstep(-lateral,lateral,edge+ragged*(1.-oldKerb)));
      oldColor*=1.-.46*band(edge-.015,.035,lateral)*oldKerb;
    }
    if (!stone && existing<1. && edge<1.4) {
      float lip=edge-.28*smoothstep(.10,.31,steep)*(1.-margin.w);
      float ragged=(n2(point*2.7)-.5)*.15+(n2(point*11.)-.5)*.055;
      float gravel=smoothstep(-.73,-.17,lip+ragged)*(.46+.22*n2(point*3.4));
      vec3 shoulder=mix(ground,vec3(.183,.16,.122)*(1.+.26*grit+.31*wear+.42*grain),gravel*margin.x);
      float channel=band(lip+.10,.10,lateral)*margin.z;
      vec3 concrete=vec3(.245,.224,.19)*(1.+.18*grain+.22*wear);
      shoulder=mix(shoulder,concrete,.62*channel);
      asphalt=dot(margin,vec4(smoothstep(-.018-lateral,.027+lateral,lip+ragged),
        smoothstep(-.70-lateral,.28+lateral,lip),smoothstep(-.055-lateral,.09+lateral,lip),
        smoothstep(-.32-lateral,-.13+lateral,edge)));
      color*=1.-.20*band(edge-.025,.06,lateral)*margin.w;
      color=mix(shoulder,color,asphalt);
    }
    color=mix(color,oldColor,existing);
    asphalt=mix(asphalt,1.,existing);
  }
  gRoad=cover*asphalt*step(.5,float(kind<road_paving));
  return mix(ground,color,cover);
}
`

export const streetShader=roadKinds.map((name,i)=>`const int road_${name} = ${i};`).join('\n')+`
      const int streetStride=${rowSize}, streetShift=${Math.log2(rowSize)};
      const ivec2 streetGrid=ivec2(${columns},${rows});
      const vec2 streetOrigin=vec2(${west}.,${north}.);
      const float streetCell=${cell}.;
      `+roadShader

/** Gives the tables of roadSurface() to the shader of the ground. */
export function layStreets({offsets,segments}:{offsets:Float32Array<ArrayBuffer>,segments:Float32Array<ArrayBuffer>}) {
  const maps:THREE.DataTexture[]=[]
  for (const [name,data,channels,format] of [['strade-indice',offsets,1,THREE.RedFormat],['strade-dati',segments,4,THREE.RGBAFormat]] as const) {
    const map=new THREE.DataTexture(data,rowSize,data.length/(rowSize*channels),format,THREE.FloatType)
    map.needsUpdate=true
    uniform(name).value=map
    maps.push(map)
  }
  return () => { for (const map of maps) map.needsUpdate=true }
}
