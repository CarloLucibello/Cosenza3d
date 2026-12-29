import type { GroundKind } from './classi.ts'
import type { Point } from './geo.ts'
import { spatialIndex } from './ostacoli.ts'

const kinds=['asfalto','cemento','lastre','masselli','cubetti','asfalto-usurato','ghiaia-compatta','riquadri','ciottoli'] as const
const classes:GroundKind[]=['asfalto','cemento','lastre','lastre','lastre','asfalto','ghiaia','lastre','lastre']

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

export const pavingShader=kinds.map((kind,i)=>`const int paving_${kind.replaceAll('-','_')}=${i};`).join('\n')+/* glsl */`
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
  vec3 paving=tone*relief*light*(1.+.83*grit+.36*aggregate+.22*broad-wear);
  if (kind==paving_asfalto || kind==paving_asfalto_usurato) paving=mix(paving,ground,.32);
  return vec4(paving,coverage);
}
`
