import type { GroundKind } from './classi.ts'
import type { Point } from './geo.ts'
import { spatialIndex } from './ostacoli.ts'

const kinds=['asfalto','cemento','lastre','masselli','cubetti','asfalto-usurato','ghiaia-compatta','riquadri','ciottoli','quindici-marzo','lastroni',
  'pietra-chiara','lastroni-chiari','travertino-spina','mattoni-rossi'] as const
const classes:GroundKind[]=['asfalto','cemento','lastre','lastre','lastre','asfalto','ghiaia','lastre','lastre','lastre','lastre','lastre','lastre','lastre','lastre']

export type Paving={id:string, kind:typeof kinds[number], axis:Point, ring:Point[], holes:Point[][]}

export function pavingReader(paving:Paving[]) {
  const at=spatialIndex(paving.map(({ring,holes},i)=>({ring,holes,top:i})),0)
  return (x:number,z:number):GroundKind|undefined=>{
    const index=at(x,z)
    return index<0?undefined:classes[kinds.indexOf(paving[index].kind)]
  }
}

export function pavingBounds({ring}:Pick<Paving,'ring'>) {
  const x=ring.map(p=>p[0]), z=ring.map(p=>p[1])
  return [Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)] as const
}

/** Only the edges of interest to a row of cells. A single parity test includes the holes. */
export function pavingRecord(paving:Paving,box:ReturnType<typeof pavingBounds>,top:number,bottom:number) {
  const {kind,axis,ring,holes}=paving
  const edges=[ring,...holes].flatMap(r=>r.flatMap((a,i)=>{
    const b=r[(i+1)%r.length]
    return Math.max(a[1],b[1])<top || Math.min(a[1],b[1])>bottom?[]:[...a,...b]
  }))
  return [...box,edges.length/4,kinds.indexOf(kind),...axis,...edges]
}

/** Piazza XV Marzo: river stones, crossed by bands of basalt and lines of white pebbles around the monument to Telesio. Metres along and across the axis
 *  of the theatre, read on the photographs straightened on the ground. See docs/places/rendano.md. */
const quindiciMarzo=/* glsl */`
vec3 squareOfTelesio(vec2 point, float px, float broad) {
  vec2 d=point-vec2(280.34,326.03);
  float u=dot(d,vec2(.78801,-.61566)), v=dot(d,vec2(.61566,.78801));
  float oct=max(max(abs(u),abs(v)),(abs(u)+abs(v))*.70711), patchy=n2(point*.9+7.);
  vec3 tone=sqCobbles(point,vec2(.112,.088),.9,.13,1.,vec3(.124,.128,.132),oct<5.4?vec3(.34,.332,.31):vec3(.272,.275,.272),vec3(.165,.164,.156),px);
  tone*=.86+.22*broad+.18*patchy;
  // Eight lines leave the corners of the octagon. The two towards the sides of the theatre are wide and edged in white.
  float turn=mod(atan(v,u),.7853982)-.3926991, away=smoothstep(8.2,8.35,oct), spoke=length(d)*sin(turn);
  vec2 arm=vec2(-.42262,sign(v)*.90631);
  float along=dot(d,arm), across=u*arm.y-v*arm.x, wide=step(6.,along)*step(abs(across),2.6);
  float dark=max(sqBand(oct-5.4,.24,px),away*(1.-wide)*sqBand(spoke,.1,px));
  dark=max(dark,step(5.5,oct)*step(6.,along)*sqBand(across,.27,px));
  dark=max(dark,(1.-wide)*sqBand(oct-8.27,.06,px));
  float dash=smoothstep(.12,.3,abs(fract((abs(u)+abs(v)*1.7)*2.2)-.5)+.35*patchy);
  float white=dash*max((1.-wide)*sqBand(oct-8.1,.075,px),step(8.,oct)*step(6.,along)*sqBand(abs(across)-2.3,.075,px));
  vec2 tip=vec2(u+.7,v-5.75);
  white=max(white,step(0.,tip.y)*(1.-smoothstep(-px,px,tip.y+abs(tip.x)*1.15-2.3)));
  float row=(abs(turn)<.2?oct:u+v)*1.4;
  vec3 basalt=vec3(.092,.093,.097)*(.86+.3*h21(vec2(floor(row),floor(oct*2.))));
  tone=mix(tone,basalt,dark);
  tone=mix(tone,vec3(.56,.55,.52)*(.8+.25*patchy),white);
  squareTilt*=1.-dark;
  return tone;
}
`
export const pavingShader=quindiciMarzo+kinds.map((kind,i)=>`const int paving_${kind.replaceAll('-','_')}=${i};`).join('\n')+/* glsl */`
// Bricks of travertine laid in herringbone, a unit being half the short side: the zigzag runs along the axis of the paving.
float herringbone(vec2 uv, float unit, float px) {
  vec2 cell=vec2(uv.x-uv.y,uv.x+uv.y)*.70711/unit, id=floor(cell), origin=id;
  float phase=mod(id.x-id.y,4.);
  if (phase>.5 && phase<1.5) origin.x-=1.;
  else if (phase>1.5 && phase<2.5) origin.y-=1.;
  vec2 size=phase<1.5?vec2(2.,1.):vec2(1.,2.), edge=min(cell-origin,origin+size-cell)*unit;
  float seam=min(edge.x,edge.y);
  return 1.+(1.-smoothstep(.035,.18,px))*((h21(origin)-.5)*.2-.4*band(seam,.008,px)+.1*band(seam-.014,.005,px));
}
vec4 pavingAt(int index, vec3 ground, vec2 point, vec2 gx, vec2 gy, float px, float luma) {
  vec4 box=texelFetch(streetData,streetAddress(index),0);
  if (any(lessThan(point,box.xy-1.)) || any(greaterThan(point,box.zw+1.))) return vec4(0.);
  vec4 style=texelFetch(streetData,streetAddress(index+1),0);
  vec2 nearest=vec2(0.);
  float best=1.e10;
  bool inside=false;
  int end=index+2+int(style.x);
  for (int i=index+2;i<end;i++) {
    vec4 edge=texelFetch(streetData,streetAddress(i),0);
    vec2 p=point-edge.xy, d=edge.zw-edge.xy;
    if ((edge.y>point.y)!=(edge.w>point.y) && p.x<d.x*p.y/d.y) inside=!inside;
    vec2 offset=p-d*clamp(dot(p,d)/max(dot(d,d),1.e-6),0.,1.);
    float q=dot(offset,offset);
    if (q<best) { best=q; nearest=offset; }
  }
  float sd=sqrt(best)*(inside?1.:-1.);
  vec2 outward=nearest/max(.001,sqrt(best));
  float lateral=clamp(.6*length(vec2(dot(gx,outward),dot(gy,outward))),.015,.55);
  float coverage=smoothstep(-lateral,lateral,sd);
  if (coverage<=0.) return vec4(0.);
  int kind=int(style.y);
  vec2 p=point-box.xy, u=normalize(style.zw);
  vec2 uv=vec2(dot(p,u),dot(p,vec2(-u.y,u.x)));
  vec4 detail=textureGrad(groundDetail,point/1.8,gx/1.8,gy/1.8);
  float grit=detail.a-.5;
  float aggregate=textureGrad(groundDetail,point/5.1,gx/5.1,gy/5.1).a-.5;
  float broad=n2(point*.17)-.5;
  float byEdge=1.-smoothstep(.06,.68,sd);
  vec3 tone=vec3(.178,.174,.163);
  float relief=1.;
  if (kind==paving_cemento) {
    tone=vec3(.233,.22,.199);
  } else if (kind==paving_riquadri) {
    vec2 grid=uv/2.6, gap=(.5-abs(fract(grid)-.5))*2.6;
    relief=1.-.20*band(min(gap.x,gap.y),.034,px)+.12*(h21(floor(grid))-.5);
    tone=vec3(.255,.244,.223);
  } else if (kind==paving_lastre || kind==paving_masselli || kind==paving_cubetti) {
    vec2 size=kind==paving_lastre?vec2(.54,.43):kind==paving_cubetti?vec2(.115,.108):vec2(.233,.153);
    relief=slabs(uv,size,px);
    tone=kind==paving_cubetti?vec3(.213,.205,.191):vec3(.243,.228,.206);
  } else if (kind==paving_lastroni) {
    // Square slabs of a metre, of concrete with the gravel in sight.
    vec2 grid=uv/1.01, gap=(.5-abs(fract(grid)-.5))*1.01;
    relief=1.-.24*band(min(gap.x,gap.y),.016,px)+.1*(h21(floor(grid))-.5);
    tone=vec3(.226,.216,.2);
    grit=1.35*(detail.b-.5);
  } else if (kind==paving_ciottoli) {
    tone=vec3(.236,.215,.182);
    vec2 grid=uv/vec2(.128,.102)+vec2(aggregate,grit)*.31;
    grid.x+=h21(vec2(floor(grid.y),9.));
    float stone=h21(floor(grid));
    vec2 r=abs(fract(grid)-.5);
    float edge=.45-mix(max(r.x,r.y),length(r),.57+.4*stone);
    float cover=smoothstep(-.045,.04,edge);
    relief=mix(1.,mix(.57,.84+.57*stone,cover),1.-smoothstep(.012,.065,px));
    grit+=.32*(detail.b-.5);
  } else if (kind==paving_lastroni_chiari) {
    // Slabs of 1.5 m in mid grey, with joints paler than the stone (Piazza Cenisio, C3D-102EAAFD 5–8).
    vec2 grid=uv/1.5, gap=(.5-abs(fract(grid)-.5))*1.5;
    relief=1.+.3*band(min(gap.x,gap.y),.012,px)+.12*(h21(floor(grid))-.5);
    tone=vec3(.27,.26,.24);
  } else if (kind==paving_travertino_spina) {
    relief=herringbone(uv,.2,px);
    tone=vec3(.36,.335,.29);
  } else if (kind==paving_mattoni_rossi) {
    // Red bricks of 23 × 11.5 cm in herringbone, as on the island of Piazza dei Valdesi (C3D-E014CA93/10) and the pavements of the Ponte Martire.
    relief=herringbone(uv,.115,px);
    tone=vec3(.22,.085,.06);
  } else if (kind==paving_pietra_chiara) {
    // Slabs of pale limestone in regular courses of 62 × 31 cm.
    relief=slabs(uv,vec2(.62,.31),px);
    tone=vec3(.34,.305,.26);
  } else if (kind==paving_ghiaia_compatta) {
    tone=vec3(.223,.217,.207);
    grit=1.5*(detail.b-.5);
  }
  float sediment=smoothstep(.15,.80,n2(point*2.7)+.42*broad);
  float wear=.07*byEdge*sediment;
  if (kind==paving_asfalto_usurato) {
    float loss=smoothstep(.35,.68,n2(point*1.6)+.25*broad)*(.65+.35*byEdge);
    tone=mix(vec3(.167,.165,.160),vec3(.228,.204,.167),loss);
    float fracture=abs(n2(point*.64)+.11*n2(point*5.)-.53);
    float cracks=band(fracture,.022,px*.4+.003)*smoothstep(.38,.60,n2(point*.18));
    wear+=.27*cracks+.20*byEdge*sediment;
    coverage*=1.-.25*byEdge*sediment;
  }
  float light=mix(1.,clamp(luma/.24,.68,1.45),.50);
  if (kind==paving_quindici_marzo) return vec4(squareOfTelesio(point,px,broad+.5)*(1.+.5*grit+.3*aggregate-wear),coverage);
  vec3 paving=tone*relief*light*(1.+.83*grit+.36*aggregate+.22*broad-wear);
  if (kind==paving_asfalto || kind==paving_asfalto_usurato) paving=mix(paving,ground,.32);
  return vec4(paving,coverage);
}
`
