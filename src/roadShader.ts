import * as THREE from 'three'
import { cityTile } from './areas.ts'
import { uniform } from './ricette.ts'

// The shader groups the non-motorised paths together from 'paving' onwards.
export const roadKinds=['base','service','street','roundabout','single','avenue','motorway','magna','umberto','stadi',
  'paving','steps','mancini'] as const

// Cells of 16 m over the city, and texels in a row of the two tables that say which roads cross each cell.
export const cell=16, rowSize=1024
export const west=cityTile.x-cityTile.width/2, north=cityTile.z-cityTile.depth/2
export const columns=Math.ceil(cityTile.width/cell), rows=Math.ceil(cityTile.depth/cell)

const roadShader=/* glsl */`
uniform highp sampler2D streetIndex, streetData;
ivec2 streetAddress(int i) { return ivec2(i%streetStride, i/streetStride); }
int streetAt(int i) { return int(texelFetch(streetIndex,streetAddress(i),0).r); }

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

vec3 streets(vec3 ground, vec2 point, float range) {
  vec2 gx=dFdx(point), gy=dFdy(point);
  float px=clamp(.55*max(length(gx),length(gy)),.001,.7);
  ivec2 cell=ivec2(floor((point-streetOrigin)/streetCell));
  if (range>620. || any(lessThan(cell,ivec2(0))) || any(greaterThanEqual(cell,streetGrid))) return ground;
  float fade=1.-smoothstep(350.,620.,range);
  // The paved forecourt at Via degli Stadi 140 lies between the doors and the kerb.
  vec2 court=point-vec2(-2190.,-2189.);
  if (dot(court,court)<960.) {
    vec2 uv=vec2(dot(court,vec2(.929,-.371)),dot(court,vec2(-.371,-.929)));
    float apron=band(uv.x,19.,px)*band(uv.y-14.,8.9,px);
    vec3 paving=vec3(.236,.224,.205)*slabs(uv,vec2(.24,.16),px);
    ground=mix(ground,paving*(.73+.5*n2(uv*.32)),fade*apron);
  }
  int i=cell.x+streetGrid.x*cell.y, first=streetAt(i), last=streetAt(i+1);
  float best=-100., edge=-100., radius=0., across=0., along=0., zebra=0., crossing=100.;
  int kind=road_base;
  vec2 axis=vec2(0.), outward=vec2(0.);
  bool junction=false;
  for (int j=first;j<last;j++) {
    int index=streetAt(j);
    vec4 line=texelFetch(streetData,streetAddress(index),0);
    vec4 info=texelFetch(streetData,streetAddress(index+1),0);
    vec2 p=point-line.xy;
    float s=dot(p,line.zw), d=dot(p,vec2(-line.w,line.z));
    int k=int(info.z);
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
    if (k<road_paving && depth>-.35) {
      if (axis==vec2(0.)) axis=line.zw;
      else if (abs(dot(axis,line.zw))<.84) junction=true;
    }
    // A branch must cut through the pavement of the through road.
    float score=depth;
    if (k==road_paving || k==road_steps) score-=2.2;
    if (score>best) {
      best=score; kind=k; edge=depth; radius=info.y;
      along=info.w+s;
      across=sign(d)*(info.y-depth);
      outward=vec2(-line.w,line.z)*sign(d);
    }
  }
  if (kind==road_base) return ground;
  float dist=abs(across), width=.26;
  bool walk=kind>=road_paving;
  bool median=kind==road_magna && across<0.;
  if (walk) width=kind==road_mancini?(across>0.?1.6:.23):.38;
  if (kind==road_motorway) width=.55;
  if (median) width=4.8;
  float cover=smoothstep(-width-.08-px,-width+.08+px,edge)*fade;
  if (cover<=0.) return ground;

  vec2 uv=vec2(along,across);
  float wear=n2(point*.26)-.5;
  float broad=n2(point*.07)-.5;
  vec2 broken=point/1.2+vec2(.31*broad,.19*wear);
  float grain=(textureGrad(groundDetail,broken,gx/1.2,gy/1.2).a-.5)*2.7;
  grain=max(grain,-.32+min(.0,wear*.83));
  vec3 color;
  float kerbed=1.;
  if (kind==road_mancini) {
    color=vec3(.347,.103,.096)*(1.+grain*.3+wear*.38+broad*.27);
    float white=max(band(edge-.095,.047,px),band(across,.05,px)*band(mod(along,2.)-1.,.51,px));
    color=mix(color,vec3(.79,.76,.68),white*(.78+.21*wear));
    vec3 rim=vec3(.245,.224,.207)*slabs(uv,vec2(.31,.44),px)*(1.+.38*wear);
    color=mix(rim,color,smoothstep(-.05-px,.02+px,edge+wear*.15));
    color*=1.-.33*band(edge+.08,.042,px);
  } else if (walk) {
    color=vec3(.37,.35,.313);
    if (kind==road_steps) {
      color*=slabs(uv,vec2(.36,2.),px)*(1.-.36*band(mod(along,.36)-.06,.044,px));
    } else color*=slabs(uv,vec2(.46,.64),px);
    color*=1.+grain*.14+wear*.21;
  } else {
    float base=kind==road_stadi?.12:kind==road_magna?.19:kind==road_street?.185:.17;
    float roundabout=length(point-vec2(-1381.1,-2259.1));
    base=mix(.078,base,smoothstep(29.,50.,roundabout));
    float lane=radius*.51;
    float tracks=band(abs(dist-lane)-.79,.25,.32);
    mat2 bias=mat2(.113,.06,-.06,.113);
    float grit=(textureGrad(groundDetail,bias*point,bias*gx,bias*gy).a-.5)*2.4;
    color=vec3(.99,1.,1.02)*base*(1.+grain*.61+grit*.24+wear*.29+broad*.37-.12*tracks);
    color*=1.-.22*band(edge-.08,.13,px+.07);
    if (kind!=road_motorway && kind!=road_roundabout && !junction && crossing>2.1) {
      // Worn places of the carriageway, in blocks of 31 m along it: a patch of new asphalt, a trench, a crack.
      // The lateral offset runs from one side of the road to the other, so that nothing is cut at the axis.
      float blockAlong=along+5.;
      vec2 id=vec2(floor(blockAlong/31.),radius);
      float shape=h21(id), place=h21(id+3.7), size=h21(id+8.1), spare=max(radius-1.1,.2);
      float left=mod(blockAlong,31.);
      vec2 jitter=(vec2(n2(point*1.7),n2(point*1.7+9.))-.5)*.34;
      if (shape>.35) {
        // A patch: an irregular rectangle, with a sealed border.
        float length_=1.4+3.6*size, width_=min(.5+.8*h21(id+1.9),spare*.9), lat=(place*2.-1.)*(spare-width_);
        vec2 q=vec2(left-4.-place*10.,across-lat)+jitter;
        float inside=band(q.x,length_,.04+px)*band(q.y,width_,.04+px);
        float rim=inside-band(q.x,length_-.07,.03+px)*band(q.y,width_-.07,.03+px);
        float fresh=.62+.3*h21(id+5.3);
        color*=1.-inside*(1.-fresh);
        color*=1.-.34*clamp(rim,0.,1.);
      }
      if (shape<.55) {
        // A trench dug along the road and sealed.
        float length_=5.+14.*size, lat=(h21(id+6.2)*2.-1.)*spare;
        vec2 q=vec2(left-2.-place*8.,across-lat)+jitter*.6;
        float inside=band(q.x,length_,.04+px)*band(q.y,.18+.14*size,.03+px);
        color*=1.-inside*.3-.22*inside*band(q.y,.13,.03+px);
      }
      // Cracks along the carriageway, and across it where the ground has moved.
      float wobble=(n2(vec2(along*.35,radius))-.5)*.5+(n2(vec2(along*2.1,id.x))-.5)*.06;
      float crack=band(across-(place*2.-1.)*spare+wobble,.012,px)*smoothstep(.45,.6,n2(vec2(along*.11,id.x+place*30.)));
      float tick=band(mod(along+h21(id+2.)*40.,23.)-11.5,.012,px)*band(across+.3*(n2(vec2(along*.6,1.))-.5),radius*.7,.1)*step(.6,h21(id+11.));
      color*=1.-.4*max(crack,tick);
      color*=1.-.84*ironwork(vec2(mod(blockAlong,27.)-12.,edge-.52),px);
    }
    // Long stretches of other wear: a band of lighter, faded asphalt and a band of darker.
    color*=1.+.22*(n2(vec2(along*.045,across*.17+radius))-.5)*2.;
    bool bruzi=kind==road_umberto && point.x> -265. && point.x< -180.;
    if (bruzi) {
      float joint=across+.92+wear*1.36+.36*(n2(point*3.)-.5);
      vec3 stone=vec3(.119,.114,.11)*slabs(uv,vec2(.14,.11),px)*(1.+wear*.67+grain*.16);
      color=mix(stone,color*vec3(1.33,1.27,1.15),smoothstep(-.12-px,.06+px,joint));
      color*=1.+band(joint-.31,.32,px+.06)*(.41+.35*wear);
    }
    float paint=zebra;
    if (!bruzi && !junction && crossing>2.1 && roundabout>18. && (kind==road_avenue || kind==road_single || kind==road_umberto ||
        kind==road_magna || kind==road_stadi || kind==road_motorway)) {
      float shoulder=kind==road_motorway?1.22:.35;
      float border=band(edge-shoulder,.068,px);
      if (kind==road_magna && !median) border*=band(mod(along,6.)-3.,1.65,px);
      paint=max(paint,border);
      if (kind!=road_single && radius>3.1)
        paint=max(paint,band(across,.073,px)*band(mod(along,7.5)-3.75,1.55,px));
    }
    color=mix(color,vec3(.79,.77,.71)*(1.+grain*.28),paint*clamp(.79+wear*.4+grain*.26,.24,1.));
    vec3 sidewalk=vec3(.396,.371,.33)*slabs(uv,vec2(.48,.48),px);
    if (median) sidewalk=mix(vec3(.094,.137,.045),vec3(.25,.195,.127),
        smoothstep(-.35,.67,wear+broad+.35*grain))*(1.+grain*.6+grit*.36);
    if (kind==road_motorway) sidewalk=vec3(.201,.186,.154);
    vec3 kerb=vec3(.49,.461,.405)*(1.-.46*band(fract(along*.98)-.5,.012,px));
    // A kerb stands where the road meets a pavement or a paved place; elsewhere the asphalt crumbles into the verge.
    float beside=mod(groundByte(ivec2(floor((point+outward*(max(edge,0.)+1.5)-groundOrigin)*.5))),8.);
    kerbed=median||kind==road_motorway?1.:step(1.5,beside)*step(beside,3.5);
    sidewalk=mix(sidewalk,median?.5*kerb:kerb,band(edge+.111,.111,px));
    sidewalk*=1.+wear*.25+grain*.18;
    vec3 verge=mix(ground,vec3(.27,.235,.19)*(.8+.5*grit*.3+.4*wear),.55*smoothstep(-.7,-.1,edge+(n2(point*3.1)-.5)*.5));
    sidewalk=mix(verge,sidewalk,kerbed);
    float ragged=(n2(point*2.3)-.5)*.34+(n2(point*9.)-.5)*.1;
    color=mix(sidewalk,color,smoothstep(-px,px,edge+ragged*(1.-kerbed)));
    color*=1.-.46*band(edge-.015,.035,px)*kerbed;
  }
  return mix(ground,color,cover);
}
`

export const streetShader=roadKinds.map((name,i)=>`const int road_${name} = ${i};`).join('\n')+`
      const int streetStride=${rowSize};
      const ivec2 streetGrid=ivec2(${columns},${rows});
      const vec2 streetOrigin=vec2(${west}.,${north}.);
      const float streetCell=${cell}.;
      `+roadShader

/** Gives the tables of roadSurface() to the shader of the ground. */
export function layStreets({offsets,segments}:{offsets:Float32Array<ArrayBuffer>,segments:Float32Array<ArrayBuffer>}) {
  for (const [name,data,channels,format] of [['strade-indice',offsets,1,THREE.RedFormat],['strade-dati',segments,4,THREE.RGBAFormat]] as const) {
    const map=new THREE.DataTexture(data,rowSize,data.length/(rowSize*channels),format,THREE.FloatType)
    map.needsUpdate=true
    uniform(name).value=map
  }
}
