import * as THREE from 'three'
import { crown, icosphere, reference } from './chioma.ts'
import { type Ground, type Network, random } from './geo.ts'
import { uniform } from './ricette.ts'

// Kinds as written by scripts/streets.py: height_dm + 1000 * kind (7 = reed, only from the river banks,
// 8 = pyramidal conifer, only from the rows of scripts/alberi-rilievi.json).
// A fourth number, when present, is the crown radius in dm measured on the LiDAR.
export const kinds = { broadleaf:0, pine:1, cypress:2, olive:3, poplar:4, willow:5, shrub:6, reed:7, conifer:8 } as const
const tints: string[][] = [
  ['#46593a','#3f5233','#4f6338','#38492e','#586b3a','#4a5f3c','#5f6a3a','#2f4129'],
  ['#2f4430','#364d34','#2a3d2c'],
  ['#21352a','#293f2e','#1e2f26'],
  ['#76825f','#7f8a66','#6c7a58','#868f6e'],
  ['#76893f','#6d8238','#819547'],
  ['#889a48','#7f9342','#92a44f'],
  ['#52633a','#626b37','#4a5a33','#726f3f'],
  ['#8a9450','#9b9757','#7a8847'],
  ['#44532f','#4d5c36','#3b4a2b','#4f562f'],
]
const width = [.4,.34,.09,.5,.13,.4,.8,.28,.25]
// The shader's crown is narrower than its radius parameter for the flame and column shapes.
const fill = [1,1,1.35,1,1.15,.95,1,1.1,1]
const STRIDE = 10
const INSTANCE = STRIDE+2

// A plant is [x, y, z, kind, height, crown radius, seed, r, g, b].
export type Plant = number[]
const pending: Plant[] = []
export function plant(x:number, y:number, z:number, kind:number, dm:number, rand:()=>number, spread=1, crown?:number): Plant {
  const h=dm/10, tint=new THREE.Color(tints[kind][Math.floor(rand()*tints[kind].length)]).multiplyScalar(.82+rand()*.36)
  const guess=h*width[kind]*spread*(.82+rand()*.4)
  const radius=crown===undefined ? guess : crown/10*fill[kind]*spread*(.94+rand()*.12)
  return [x,y,z,kind,h,radius,rand(),tint.r,tint.g,tint.b]
}
// Plants created before vegetation() (river banks) join the same instanced sets.
export function addPlants(list: Plant[]) { pending.push(...list) }

const noise=`float hash31(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){
  vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);
}
`
// Atlas tile of a kind and variant, see src/foglie.ts.
const kindTiles=[0,2, 8,9, 10,11, 6,7, 13,13, 14,14, 12,1, 15,15, 8,9]
const tileGlsl = /* glsl */`
const int kindTiles[${kindTiles.length}]=int[${kindTiles.length}](${kindTiles.join(',')});
vec2 tileUv(float kind, float slot, vec2 local) {
  int tile=kindTiles[int(kind+.5)*2+(slot>.5?1:0)];
  float col=float(tile-tile/4*4), row=float(tile/4);
  return vec2((col+.012+local.x*.976)*.25,1.-(row+1.-.012-local.y*.976)*.25);
}
`
const common = /* glsl */`
attribute vec3 offset;
attribute vec4 shape;
attribute vec3 tint;
attribute float part;
attribute vec3 aux;
attribute vec2 foliageUv;
uniform float seconds;
varying vec4 vTree;
varying vec3 vLocal;
varying vec3 vTint;
varying vec3 vAux;
varying vec2 vMaskUv;
${noise}${tileGlsl}
#ifdef EIGHT
// Where the vertex is from the middle of a round crown, in units of its size, which is zero for the others.
vec3 eightFrom=vec3(0.), eightSize=vec3(0.);
#endif
vec3 treeLocal(vec3 d, float part, vec4 s, out float vert) {
  int k=int(s.x+.5);
  float H=s.y, W=s.z, seed=s.w;
  float b=k==0?.36:k==1?.6:k==2?.04:k==3?.3:k==4?.15:k==5?.24:k==8?.2:0.;
  #ifdef FAR
  b=min(b,.2);
  #endif
  if (part<.5) {
    float r=k==1?.03:k==3?.05:k==4||k==2?.012:k==5?.032:k==6||k==7?0.:k==8?.022:.026;
    vert=d.y*.25;
    return vec3(d.x,0.,d.z)*r*H*(1.-.5*d.y)+vec3(0.,d.y*H*(b+.5*(1.-b)),0.);
  }
  if (part>1.5 && k==7) { vert=0.; return vec3(0.,H*.6,0.); }
  float amp=k==0?.3:k==1?.22:k==2?.1:k==3?.34:k==4?.12:k==5?.2:k==6?.36:k==8?.16:.2;
  float y01=clamp(d.y*.5+.5,0.,1.), f=1., yy=d.y, lo=-1., hi=1.;
  if (k==2) f=pow(1.-y01,.62)*(.5+.5*smoothstep(0.,.4,y01));
  if (k==4) f=pow(1.-y01,.42)*(.62+.38*smoothstep(0.,.3,y01));
  if (k==7) f=pow(1.-y01,.5);
  if (k==5) f=1.12-.3*y01;
  if (k==1) { lo=-.3; hi=.78; yy=d.y>0.?d.y*.78:d.y*.3; }
  if (k==6 || k==7) { lo=-.22; hi=1.; yy=d.y>0.?d.y:d.y*.22; }
  if (k==8) {
    // A straight pyramid, widest near its foot: most vertices go low, and the roundness of the sphere is undone without letting the
    // sprigs that stick out of it stick out of the pyramid. The coarsest sphere has no vertex above .85, taken as the tip.
    float v=clamp(d.y/1.7+.5,0.,1.); v*=v;
    float out_=max(length(d.xz),.001);
    f=.9*pow(1.-v,.8)*min(1.,1.35*out_/sqrt(max(1.-d.y*d.y,.16)))/out_; yy=2.*v-1.;
    #ifdef EIGHT
    f*=1.2; // six vertices alone would leave it thin
    #endif
  }
  #ifdef VFAR
  float fq=1.;
  #elif defined(FAR)
  float fq=1.2;
  #else
  float fq=1.8;
  #endif
  float n=vnoise(d*fq+seed*17.3)-.5, n2=vnoise(d*fq*2.5+seed*5.1)-.5;
  float n3=vnoise(d*7.1+seed*23.9)-.5;
  #ifdef VFAR
  float detailAmp=.2;
  #else
  float detailAmp=.075;
  #endif
  float lump=1.+amp*(n*1.8+n2*.9)+n3*(k==2?.025:detailAmp);
  vec3 p;
  p.xz=d.xz*W*f*lump;
  vert=clamp((yy-lo)/(hi-lo),0.,1.);
  p.y=H*(b+(1.-b)*vert)+n2*amp*(1.-b)*H*.25;
  #ifdef EIGHT
  if (k!=2 && k!=4 && k<7) {
    // The widest point of the crowns that are flat below is not half way up.
    float waist=-lo/(hi-lo), tall=H*(1.-b);
    vec3 middle=vec3(0.,H*b+tall*waist,0.);
    p=middle+1.2*(p-middle);
    eightFrom=(p-middle)/vec3(W,tall*(d.y<0.?waist:1.-waist),W);
    eightSize=vec3(W,tall*(1.-waist),W);
  }
  #endif
  return p;
}
vec3 treeRotate(vec3 p, float seed) {
  float a=seed*6.2831853, c=cos(a), s=sin(a);
  return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);
}
#ifdef NEAR
attribute vec3 anchor;
// The template is in metres of a reference tree: height and crown radius stretch separately, the leaves only by their mean.
vec3 nearLocal(out float vert) {
  float s=shape.y/float(REF_H), sw=shape.z/float(REF_W), seed=shape.w;
  // Columns stay narrow, whatever the measured crown.
  if (KIND==2 || KIND==4) sw=min(sw,1.3);
  float cs=clamp(sqrt(s*sw),.5,1.7);
  vec3 q;
  if (part<.5) {
    q=aux.x<.5?position*s:vec3(position.x*sw,position.y*s,position.z*sw);
  } else if (part<1.5) {
    q=vec3(position.x*sw,position.y*s,position.z*sw);
  } else {
    vec3 centre=vec3(anchor.x*sw,anchor.y*s,anchor.z*sw);
    // Some cards are missing, a different set on every tree.
    float gone=fract(aux.y*13.37+seed*7.9)<.05+.17*fract(seed*91.7)?0.:1.;
    q=centre+(position-anchor)*cs*gone;
  }
  vec2 lean=(vec2(fract(seed*37.1),fract(seed*53.7))-.5)*.09;
  q.xz+=lean*q.y;
  float top=smoothstep(0.,1.,q.y/shape.y);
  float t=seconds*1.4+seed*40.;
  q.xz+=vec2(sin(t)+.5*sin(t*2.3+1.),cos(t*.83)+.5*sin(t*1.9))*.035*top*top*clamp(shape.y/10.,.4,1.5);
  vert=clamp(q.y/shape.y,0.,1.);
  return q;
}
#endif
`

type Lod = 'near'|'lobe'|'mid'|'far'

// The two levels of one tree keep complementary pixels. Measure from its foot, even between updates of the instance buffers.
const blendVertex=/* glsl */`
  vBand=vec3(0.,1.,shape.w);
  if (transition.x!=transition.y) {
    float end=max(transition.x,transition.y);
    float t=smoothstep(min(transition.x,transition.y),end,distance(cameraPosition,offset));
    if (transition.x<transition.y) vBand.x=t;
    else vBand.y=t;
    if (vBand.x>=vBand.y) { gl_Position=vec4(2.,2.,2.,1.); return; }
    vCrown=(viewMatrix*vec4(offset+vec3(0.,shape.y*.6,0.),1.)).xyz*min(6.,420./end);
  }
`
const blendFragment=/* glsl */`
  if (vBand.x>0. || vBand.y<1.) {
    // The closest point on the view ray to the crown is the same for both models, even at different depths.
    vec3 ray=normalize(vViewPosition);
    vec3 q=(vCrown-dot(ray,vCrown)*ray)*mat3(viewMatrix);
    float grain=vnoise(q+vBand.z*17.);
    grain=mix(grain,smoothstep(.15,.85,grain),.8);
    if (grain<vBand.x || grain>=vBand.y) discard;
  }
`

const barkColor=/* glsl */`
vec3 barkColor(vec3 L, float seed, int k, out float rough) {
  float n1=vnoise(vec3(L.x*6.,L.y*1.5,L.z*6.)+seed*9.), n2=vnoise(vec3(L.x*15.,L.y*3.5,L.z*15.)+seed*3.);
  float n3=vnoise(vec3(L.x*2.,L.y*1.1,L.z*2.)+seed*21.);
  float ridge=smoothstep(.28,.72,n1*.62+n2*.38);
  rough=ridge;
  vec3 col;
  if (k==0 && fract(seed*3.7)<.35) {
    // plane: pale, with olive and brown patches where the bark has flaked
    col=mix(vec3(.12,.1,.07),vec3(.31,.28,.22),smoothstep(.38,.6,n3+.15*n1));
    col*=.8+.3*ridge;
  } else if (k==0) col=mix(vec3(.028,.022,.018),vec3(.15,.12,.093),ridge);
  else if (k==1) col=mix(vec3(.04,.02,.015),vec3(.15,.07,.042),smoothstep(.3,.7,vnoise(vec3(L.x*4.,L.y*3.,L.z*4.)+seed*7.)*.6+n2*.4));
  else if (k==2) col=mix(vec3(.05,.027,.02),vec3(.16,.085,.06),ridge);
  else if (k==3) col=mix(vec3(.035,.03,.026),vec3(.15,.138,.12),ridge);
  else if (k==4) col=mix(vec3(.035,.032,.024),vec3(.14,.13,.1),ridge);
  else if (k==5) col=mix(vec3(.025,.02,.014),vec3(.11,.09,.065),ridge);
  else col=mix(vec3(.04,.03,.018),vec3(.14,.11,.06),ridge);
  return col*(.62+.38*smoothstep(0.,.9,L.y));
}
`

function shaders(material: THREE.Material, depth: boolean, level: Lod, branches: THREE.Texture, mobile: boolean) {
  const near=level==='near'
  material.onBeforeCompile = shader => {
    shader.uniforms.foliageMask={value:branches}
    shader.uniforms.seconds=uniform<number>('secondi')
    shader.uniforms.skylight=uniform('cielo-luce')
    const place = near ? 'float tv; vec3 treeP=nearLocal(tv);' : 'float tv; vec3 treeP=treeLocal(position,part,shape,tv);'
    // The shadow of a crown is lighter than the crown: holes, and a shell that stays inside the leaves.
    const shrink = depth && !near ? 'if (part>.5 && part<1.5) treeP.xz*=.88;' : ''
    const uv = near ? 'vMaskUv=foliageUv;' : 'vMaskUv=tileUv(shape.x,aux.x,foliageUv);'
    const vertex='vec3 transformed=treeRotate(treeP,shape.w)+offset;'+uv+'vAux=aux;'
    shader.vertexShader = shader.vertexShader.replace('#include <common>','#include <common>\n'+common)
    shader.fragmentShader='#define LEAVES\nuniform sampler2D foliageMask;\nuniform vec3 skylight;\nvarying vec2 vMaskUv;\nvarying vec3 vAux;\n'+shader.fragmentShader
      .replace('#include <alphamap_fragment>',`
        if (vTree.z>1.5) {
          vec4 leaf=texture2D(foliageMask,vMaskUv);
          diffuseColor=vec4(diffuseColor.rgb*leaf.rgb*${near?'1.7':'2.4'},leaf.a);
        }${depth && near ? `
        else if (vTree.z>.5 && vAux.z>.5) {
          float n=vnoise(vLocal*1.9+vTree.y*5.)*.6+vnoise(vLocal*5.+vTree.y*2.)*.4;
          diffuseColor.a=step(.4,n);
        }` : ''}${depth && !near ? `
        else if (vTree.z>.5) {
          float n=vnoise(vLocal*1.7+vTree.y*5.)*.55+vnoise(vLocal*4.3+vTree.y*2.)*.45;
          diffuseColor.a=step(.1+.12*(1.-vTree.x),n);
        }` : ''}`)
    if (depth) {
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',place+shrink+vertex+'vTree=vec4(tv,shape.w,part,shape.x); vLocal=treeP;')
      shader.fragmentShader='varying vec4 vTree;\nvarying vec3 vLocal;\n'+noise+shader.fragmentShader
    } else {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>','#include <common>\nattribute vec2 transition;\nflat out vec3 vBand, vCrown;\n#ifdef EIGHT\nvarying vec3 vFrom, vAlong;\n#endif')
        .replace('#include <beginnormal_vertex>',blendVertex+place+`
          int tk=int(shape.x+.5);
          vec3 objectNormal=treeRotate(normalize(normal+${near?'vec3(0.)':'vec3(0.,part<.5?0.:(tk==2||tk==4?.1:.42),0.)'}),shape.w);`)
        .replace('#include <begin_vertex>',vertex+`vTree=vec4(tv,shape.w,part,shape.x); vLocal=treeP; vTint=tint;
          #ifdef EIGHT
          vFrom=treeRotate(eightFrom,shape.w);
          vAlong=eightSize.x>0.?(transformed-cameraPosition)/eightSize:vec3(0.,1.,0.);
          #endif`)
      const tleaf=near ? `
            // Wood, the dark inner volume, and cards of leaves lit from outside, darker inside and below.
            int kd=int(vTree.w+.5);
            if (vTree.z>.5 && vTree.z<1.5 && vAux.z>.5) discard;
            if (vTree.z<.5) {
              float rough;
              diffuseColor.rgb=barkColor(vLocal,vTree.y,kd,rough);
            } else if (vTree.z<1.5) {
              diffuseColor.rgb*=vTint*(.5+.3*vnoise(vLocal*3.+vTree.y*9.));
            } else {
              float depth=clamp(vAux.x,0.,1.);
              float lit=mix(.55,1.,smoothstep(.1,.85,depth));
              float low=mix(.82,1.1,smoothstep(.2,.95,vTree.x));
              float tone=smoothstep(.15,.95,depth*.55+vAux.y*.45+(vAux.z-1.)*1.2);
              vec3 warm=vec3(1.1,1.03,.8), cool=vec3(.82,.95,1.);
              float along=fract(vMaskUv.y*4.);
              diffuseColor.rgb*=vTint*lit*low*(.84+.32*vAux.y)*mix(cool,warm,tone)*(1.+.35*pow(depth,5.))*mix(.8,1.15,smoothstep(.05,.9,along));
            }` : `
            float tdist=length(vViewPosition);
            if (vTree.z<.5) diffuseColor.rgb=vec3(.11,.085,.065)*(.75+.5*vTree.x);
            else {
            float vert=clamp(vTree.x,0.,1.), seed=vTree.y; // multisampling can extrapolate below zero
            float c=vnoise(vLocal*.48+seed*3.), seam=vnoise(vLocal*1.35+seed*7.);
            c=mix(c,seam,.42);
            float ao=mix(.5,1.08,pow(vert,.65));
            float s=ao*(.48+1.14*c)*(.74+.52*seam);
            vec3 warm=vec3(1.05,1.01,.86), cool=vec3(.78,.9,.92);
            diffuseColor.rgb*=vTint*s*mix(cool,warm,smoothstep(.3,.85,vert*.5+c*.6));
            // From the air the woods were too dark and all alike: lighter, and each tree leans to yellow-green or to blue-green.
            float lean=fract(seed*13.7+vTree.w*.37);
            diffuseColor.rgb*=1.24*mix(vec3(.9,1.,1.04),vec3(1.2,1.1,.68),lean);
            ${level==='far' || mobile && level==='mid' ? `
            if (vTree.z<1.5) {
              float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
              if (seam<.34*smoothstep(.35,.8,rim)) discard;
              #ifdef EIGHT
              // Eight faces draw a diamond: what the eye sees farther from the middle than a ball of leaves reaches goes away.
              float reach=dot(vFrom,normalize(vAlong));
              if (dot(vFrom,vFrom)-reach*reach>.5+.55*seam) discard;
              #endif
            }
            ` : `
            // Leaf clusters: light tips, dark gaps, and a frayed outline.
            float tleaf=1.-smoothstep(70.,520.,tdist);
            if (tdist<520.) {
              float leaves=vnoise(vLocal*2.8+seed*11.)*.56+vnoise(vLocal*6.7+seed*2.)*.44;
              float clump=smoothstep(.28,.7,leaves);
              float sun=vnoise(vLocal*.65+seed*19.);
              diffuseColor.rgb*=mix(1.,.4+.8*clump,tleaf);
              diffuseColor.rgb*=1.+tleaf*(sun-.5)*.24;
              if (tdist<240. && vTree.z<1.5) {
                vec2 patchUv=(vLocal.xz+vLocal.y*vec2(.73,.88))*.37+seed;
                vec4 leaf=textureGrad(foliageMask,tileUv(vTree.w,0.,fract(patchUv)),dFdx(patchUv)*.2,dFdy(patchUv)*.2);
                diffuseColor.rgb*=mix(1.,.72+leaf.g*leaf.a*1.6,1.-smoothstep(50.,190.,tdist));
                float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
                float ragged=smoothstep(.22,.9,rim)*(1.-smoothstep(90.,240.,tdist));
                float edgeNoise=vnoise(vLocal*4.9+seed*13.);
                if (leaves<.18+ragged*(.22+edgeNoise*.42) && ragged>.0) discard;
              }
            }
            `}
          }`
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>',`#include <common>
          flat in vec3 vBand, vCrown;
          varying vec4 vTree;
          varying vec3 vLocal;
          varying vec3 vTint;
          #ifdef EIGHT
          varying vec3 vFrom, vAlong;
          #endif
          ${noise}${tileGlsl}${near?barkColor:''}`)
        .replace('#include <color_fragment>',blendFragment+tleaf)
        .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
          if (vTree.z>1.5) normal=normalize(vNormal);`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          ${near ? `if (vTree.z<.5) {
            vec3 q=vLocal*vec3(9.,2.,9.)+vTree.y*7.;
            normal=normalize(normal+(vec3(vnoise(q),vnoise(q+17.1),vnoise(q+31.7))-.5)*.9);
          }` : ''}`)
        .replace('#include <opaque_fragment>',`
          #if NUM_DIR_LIGHTS>0
          if (vTree.z>1.5) {
            // Leaves let the sun through: yellow-green seen against it, and on the side that faces away from it.
            vec3 sunDirection=directionalLights[0].direction;
            float through=pow(clamp(-dot(normalize(vViewPosition),sunDirection),0.,1.),2.2);
            float away=smoothstep(-.1,.7,-dot(normal,sunDirection));
            ${near ? `float inside=.35+.65*clamp(vAux.x,0.,1.);
            outgoingLight+=diffuseColor.rgb*directionalLights[0].color*(.2*through+.07*away)*inside*vec3(1.,.98,.78);
            // Shaded foliage is about a fifth of the lit one, and greenish.
            outgoingLight+=diffuseColor.rgb*vec3(.12,.16,.07)*skylight;` : `outgoingLight+=diffuseColor.rgb*directionalLights[0].color*(.12*through+.04*away)*vec3(1.,.98,.78);
            outgoingLight+=diffuseColor.rgb*vec3(.06,.08,.04)*skylight;`}
          }
          #endif
          #include <opaque_fragment>`)
    }
  }
  material.customProgramCacheKey = () => level+(depth?'d':'l')+(mobile?'m':'c')+((material as {defines?:Record<string,number>}).defines?.KIND??'')
}

const lobes = [[0,0,0,.8,1],[.56,.1,.12,.5],[-.52,.12,.36,.5],[.12,.18,-.6,.5],[-.12,.64,.08,.46],[.3,-.22,.5,.4],[-.42,-.12,-.42,.42]]
const octahedron = { pos:[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],
  faces:[[0,2,4],[4,2,1],[1,2,5],[5,2,0],[4,3,0],[1,3,4],[5,3,1],[0,3,5]] }

function template(lod: 'lobe'|'mid'|'far', detail: number) {
  const position:number[]=[], normal:number[]=[], uv:number[]=[], part:number[]=[], aux:number[]=[], index:number[]=[]
  const vertex=(p:number[],n:number[],u:number,v:number,kind:number,slot=0)=>{ position.push(...p); normal.push(...n); uv.push(u,v); part.push(kind); aux.push(slot,0,0) }
  const shapes=lod==='lobe'?lobes:[[0,0,0,lod==='mid' && detail<1?.55:1,0]]
  for (const [cx,cy,cz,r,level] of shapes) {
    const {pos,faces}=detail<0 ? octahedron : icosphere(lod==='lobe'?(level??0):detail)
    const base=position.length/3
    for (const p of pos) {
      const l=Math.hypot(...p), u=[p[0]/l,p[1]/l,p[2]/l]
      const q=[cx+u[0]*r,cy+u[1]*r,cz+u[2]*r], m=Math.hypot(...q)||1
      // Lobe and crown directions are mixed so the lobes read as one crown.
      const nx=u[0]*.55+q[0]/m*.45, ny=u[1]*.55+q[1]/m*.45, nz=u[2]*.55+q[2]/m*.45, nl=Math.hypot(nx,ny,nz)
      vertex(q,[nx/nl,ny/nl,nz/nl],0,0,1)
    }
    for (const f of faces) index.push(f[0]+base,f[1]+base,f[2]+base)
  }
  if (lod==='mid' && detail<1) {
    // Phones: a small dark core and crossed pairs of large cards, each a whole bough running out from the middle of the crown.
    const rand=random(431), count=10
    for (let i=0;i<count;i++) {
      const y=.85-1.2*i/(count-1), a=i*2.399963+rand()*.4, r=Math.sqrt(1-y*y)
      const out=new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r)
      const tangent=new THREE.Vector3().crossVectors(out,new THREE.Vector3(0,1,0))
      if (tangent.lengthSq()<.01) tangent.set(1,0,0)
      tangent.normalize()
      const bitangent=new THREE.Vector3().crossVectors(out,tangent).normalize()
      const slot=i%2, half=.56+rand()*.14, length=.58+rand()*.1, roll=rand()*Math.PI
      for (let plane=0;plane<2;plane++) {
        const angle=roll+plane*Math.PI/2, across=tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(bitangent,Math.sin(angle))
        const centre=out.clone().multiplyScalar(.28+length)
        const base=position.length/3
        const corners=[centre.clone().addScaledVector(across,-half).addScaledVector(out,-length),centre.clone().addScaledVector(across,half).addScaledVector(out,-length),
          centre.clone().addScaledVector(across,half).addScaledVector(out,length*.6),centre.clone().addScaledVector(across,-half).addScaledVector(out,length*.6)]
        for (const [j,p] of corners.entries()) vertex([p.x,p.y,p.z],[out.x,out.y,out.z],j===1||j===2?1:0,j>=2?1:0,2,slot)
        index.push(base,base+1,base+2,base,base+2,base+3)
      }
    }
  } else if (lod!=='far') {
    const rand=random(lod==='lobe'?827:973), sprigs=lod==='lobe'?68:22
    for (let i=0;i<sprigs;i++) {
      const a=rand()*Math.PI*2, y=(rand()-.49)*1.68, r=.86*Math.sqrt(1-y*y)
      const center=[Math.cos(a)*r,y,Math.sin(a)*r]
      const out=new THREE.Vector3(...center).normalize()
      const tangent=new THREE.Vector3().crossVectors(out,new THREE.Vector3(0,1,0))
      if (tangent.lengthSq()<.01) tangent.set(1,0,0)
      tangent.normalize()
      const bitangent=new THREE.Vector3().crossVectors(out,tangent).normalize()
      const slot=rand()<.5?0:1
      const base=position.length/3, width=.24+rand()*.12, height=.27+rand()*.12
      for (let plane=0;plane<2;plane++) {
        const angle=plane*Math.PI*.56+rand()*.35, u=tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(bitangent,Math.sin(angle))
        const v=new THREE.Vector3().crossVectors(out,u).addScaledVector(out,plane===0?.85:-1.6).normalize()
        const c=new THREE.Vector3(...center)
        const corners=[c.clone().addScaledVector(u,-width).addScaledVector(v,-height),c.clone().addScaledVector(u,width).addScaledVector(v,-height),
          c.clone().addScaledVector(u,width).addScaledVector(v,height),c.clone().addScaledVector(u,-width).addScaledVector(v,height)]
        for (const [j,p] of corners.entries()) vertex([p.x,p.y,p.z],[out.x,out.y,out.z],j===1||j===2?1:0,j>=2?1:0,2,slot)
        index.push(base+4*plane,base+4*plane+1,base+4*plane+2,base+4*plane,base+4*plane+2,base+4*plane+3)
      }
    }
  }
  const base=position.length/3
  const push=(x:number,y:number,z:number,nx:number,nz:number)=>vertex([x,y,z],[nx,0,nz],.125,.125,0)
  if (lod==='lobe') {
    for (const y of [0,1]) for (let i=0;i<4;i++) {
      const a=i*Math.PI/2+Math.PI/4
      push(Math.cos(a),y,Math.sin(a),Math.cos(a),Math.sin(a))
    }
    for (let i=0;i<4;i++) {
      const j=(i+1)%4
      index.push(base+i,base+j,base+4+i,base+j,base+4+j,base+4+i)
    }
  } else if (lod==='mid') {
    for (const a of [0,Math.PI/2]) for (const y of [0,1]) for (const s of [-1,1]) push(Math.cos(a)*s,y,Math.sin(a)*s,Math.cos(a)*s,Math.sin(a)*s)
    for (const o of [0,4]) index.push(base+o,base+o+1,base+o+3,base+o,base+o+3,base+o+2)
  }
  const g=new THREE.InstancedBufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3))
  g.setAttribute('foliageUv',new THREE.Float32BufferAttribute(uv,2))
  g.setAttribute('part',new THREE.Float32BufferAttribute(part,1))
  g.setAttribute('aux',new THREE.Float32BufferAttribute(aux,3))
  g.setIndex(index)
  return g
}

function nearTemplate(kind: number, mobile: boolean) {
  const mesh=crown(kind,mobile?.55:1)
  const g=new THREE.InstancedBufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(mesh.position,3))
  g.setAttribute('normal',new THREE.Float32BufferAttribute(mesh.normal,3))
  g.setAttribute('foliageUv',new THREE.Float32BufferAttribute(mesh.uv,2))
  g.setAttribute('anchor',new THREE.Float32BufferAttribute(mesh.anchor,3))
  g.setAttribute('aux',new THREE.Float32BufferAttribute(mesh.aux,3))
  g.setAttribute('part',new THREE.Float32BufferAttribute(mesh.part,1))
  g.setIndex(mesh.index)
  return g
}

function instances(lod: Lod, capacity: number, detail: number, branches:THREE.Texture, mobile:boolean, kind=0) {
  const geometry=lod==='near' ? nearTemplate(kind,mobile) : template(lod,detail)
  const buffer=new THREE.InstancedInterleavedBuffer(new Float32Array(capacity*INSTANCE),INSTANCE)
  buffer.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('offset',new THREE.InterleavedBufferAttribute(buffer,3,0))
  geometry.setAttribute('shape',new THREE.InterleavedBufferAttribute(buffer,4,3))
  geometry.setAttribute('tint',new THREE.InterleavedBufferAttribute(buffer,3,7))
  geometry.setAttribute('transition',new THREE.InterleavedBufferAttribute(buffer,2,STRIDE))
  geometry.instanceCount=0
  // Three.js caches uploads by geometry. The shadow pass and the next camera pass share a frame id,
  // so give them distinct geometries over the same buffers to upload both lists of plants.
  const caster=new THREE.InstancedBufferGeometry()
  caster.setIndex(geometry.index)
  caster.attributes=geometry.attributes
  // Within any light, and out of the view of the camera of src/ombre.ts.
  caster.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e5)
  const defines:Record<string,number>|undefined=lod==='near' ? {NEAR:1,KIND:kind,REF_H:reference[kind][0],REF_W:reference[kind][1]}
    : lod==='far' ? {FAR:1,VFAR:1,...detail<0?{EIGHT:1}:{}} : lod==='mid'&&detail<1 ? {FAR:1} : undefined
  const material=new THREE.MeshLambertMaterial()
  const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide})
  for (const m of [material,depth]) { m.alphaTest=lod==='near'?.5:.31; m.side=THREE.DoubleSide }
  // With multisampling the edge of a leaf keeps a share of its coverage that the plain test would round away at a distance.
  material.alphaToCoverage=!mobile && lod!=='far'
  if (defines) for (const m of [material,depth]) Object.assign(m,{defines})
  shaders(material,false,lod,branches,mobile)
  shaders(depth,true,lod,branches,mobile)
  const mesh=new THREE.Mesh(geometry,material)
  mesh.customDepthMaterial=depth
  // The map of the district is drawn with every plant in the far set, the sharp one near the camera with the levels that are seen from there.
  mesh.castShadow=true
  mesh.receiveShadow=true
  mesh.frustumCulled=false
  mesh.visible=false
  return { mesh, buffer, geometry, caster, array:buffer.array as Float32Array, count:0, capacity }
}

/** The plants of the city: those of `trees` and of the river banks, except where they would grow into an obstacle. */
export function forest(trees: Network['trees'], ground: Ground, mobile: boolean, obstacle: Ground, paved?:(x:number,z:number)=>boolean,
    shrubs?:Set<Plant>): Plant[] {
  const rand=random(6631)
  const all: Plant[]=[...pending]
  pending.length=0
  // Plants set by hand in the places stay: a tree of the data that stands within their crown is the same tree.
  const placed=new Map<number,Plant[]>(), key=(x:number,z:number)=>Math.floor(x/6)+Math.floor(z/6)*4096
  for (const p of all) { const k=key(p[0],p[2]); if (!placed.has(k)) placed.set(k,[]); placed.get(k)!.push(p) }
  const taken=(x:number,z:number,r:number)=>{
    for (let i=-1;i<=1;i++) for (let j=-1;j<=1;j++) for (const p of placed.get(key(x+6*i,z+6*j))??[]) {
      if ((p[0]-x)**2+(p[2]-z)**2<Math.max(1.2,.7*Math.max(p[5],r))**2) return true
    }
    return false
  }
  for (const [x,z,v,crown] of trees) {
    const kind=Math.floor(v/1000)
    if (Math.abs(x+88)<12 && Math.abs(z-284)<26) continue // approach to the castle gate
    // The rows read on photographs draw on numbers of their own: whole on phones, and the other trees stay as they were without them.
    const row=kind===kinds.conifer
    if (mobile && !row && (kind===kinds.shrub || rand()<(Math.max(Math.abs(x),Math.abs(z))>470?.6:.45))) continue
    const tree=plant(x,ground(x,z)-.1,z,kind,v%1000,row?random(Math.round(x*977+z)):rand,mobile && !row?1.22:1,crown)
    // No crown: a tree of the data that a row replaced, kept for the numbers it draws.
    if (crown===0 || paved?.(x,z)) continue
    const r=tree[5]*.73
    if (taken(x,z,tree[5]) || obstacle(x,z)>-Infinity || obstacle(x-r,z)>-Infinity || obstacle(x+r,z)>-Infinity ||
        obstacle(x,z-r)>-Infinity || obstacle(x,z+r)>-Infinity) continue
    if (kind===kinds.shrub) shrubs?.add(tree)
    all.push(tree)
  }
  return all
}
/** Plants with a trunk, which stop whoever walks. */
export const trunks=(plants:Plant[])=>plants.filter(p=>p[3]!==kinds.shrub && p[3]!==kinds.reed)

export const plantCell=96
const CELL=plantCell

/** The plants sorted by square of CELL metres, with the box that holds each square and what hangs from it. */
export function gridOf(data: Float32Array,origin?:[number,number]) {
  const n=data.length/STRIDE
  let x0=Infinity, z0=Infinity, x1=-Infinity, z1=-Infinity
  for (let i=0;i<n;i++) {
    const x=data[i*STRIDE], z=data[i*STRIDE+2]
    if (x<x0) x0=x; if (x>x1) x1=x; if (z<z0) z0=z; if (z>z1) z1=z
  }
  if (!n) { x0=z0=x1=z1=0 }
  else if (origin) {
    x0=origin[0]+Math.floor((x0-origin[0])/CELL)*CELL
    z0=origin[1]+Math.floor((z0-origin[1])/CELL)*CELL
  }
  const cols=Math.floor((x1-x0)/CELL)+1, rows=Math.floor((z1-z0)/CELL)+1
  const where=new Uint32Array(n), count=new Uint32Array(cols*rows+1)
  for (let i=0;i<n;i++) {
    where[i]=Math.floor((data[i*STRIDE+2]-z0)/CELL)*cols+Math.floor((data[i*STRIDE]-x0)/CELL)
    count[where[i]+1]++
  }
  for (let c=0;c<cols*rows;c++) count[c+1]+=count[c]
  const fill=count.slice(0,cols*rows), sorted=new Float32Array(data.length)
  for (let i=0;i<n;i++) sorted.set(data.subarray(i*STRIDE,i*STRIDE+STRIDE),fill[where[i]]++*STRIDE)
  const cells:number[]=[], boxes:number[]=[]
  for (let c=0;c<cols*rows;c++) {
    if (count[c]===count[c+1]) continue
    let lo=[Infinity,Infinity,Infinity], hi=[-Infinity,-Infinity,-Infinity], reach=0
    for (let i=count[c];i<count[c+1];i++) {
      const o=i*STRIDE, x=sorted[o], y=sorted[o+1]+sorted[o+4]*.5, z=sorted[o+2]
      lo=[Math.min(lo[0],x),Math.min(lo[1],y),Math.min(lo[2],z)]
      hi=[Math.max(hi[0],x),Math.max(hi[1],y),Math.max(hi[2],z)]
      reach=Math.max(reach,Math.max(sorted[o+4],sorted[o+5])+3)
    }
    cells.push(count[c],count[c+1])
    boxes.push(lo[0],lo[1],lo[2],hi[0],hi[1],hi[2],reach)
  }
  return {data:sorted,cells:Uint32Array.from(cells),boxes:Float32Array.from(boxes)}
}

/** Draws the plants of forest(), written one after the other in `data`. `branches` is the atlas of src/foglie.ts. */
export function vegetation(scene: THREE.Scene, source: Float32Array, mobile: boolean, branches: THREE.Texture,
  count=source.length/STRIDE,origin?:[number,number]) {
  let {data,cells,boxes}=gridOf(source,origin)
  const n=count
  // On phones the wide shadow map fades out within 600 m.
  const litRange=mobile?760:Infinity
  const nearRange=mobile?34:60, nearCap=mobile?25:160, lobeRange=200, midRange=mobile?168:480, farRange=mobile?1100:1500
  const nearFade=mobile?6:9, lobeFade=20, midFade=mobile?32:30, farFade=64
  const nearKinds:number[]=mobile?[kinds.broadleaf,kinds.pine,kinds.cypress,kinds.olive,kinds.conifer]:[kinds.broadleaf,kinds.pine,kinds.cypress,kinds.olive,kinds.poplar,kinds.willow,kinds.shrub,kinds.conifer]
  const near=new Map(nearKinds.map(k=>[k,instances('near',nearCap,0,branches,mobile,k)]))
  // An update of a buffer in use makes the drivers of phones copy all of it: room for the woods around a point, not for the whole city.
  const room=(most:number)=>mobile?Math.min(n,most):n
  const sets={ lobe:instances('lobe',mobile?1:4200,0,branches,mobile), mid:instances('mid',room(4000),mobile?-1:1,branches,mobile), far:instances('far',room(14000),mobile?-1:0,branches,mobile) }
  const all=[...near.values(),...Object.values(sets)]
  const group=new THREE.Group()
  group.name='Alberi'
  group.userData.sets={...sets,near}
  group.userData.atlas=branches
  for (const s of all) group.add(s.mesh)
  scene.add(group)

  const frustum=new THREE.Frustum(), view=new THREE.Matrix4()
  const position=new THREE.Vector3(Infinity,0,0), look=new THREE.Vector3(), lastLook=new THREE.Vector3(), eye=new THREE.Vector3()
  let lastLens=0
  const turn=Math.cos((mobile?3:1.4)*Math.PI/180), step=mobile?9:4, slack=mobile?.05:.025
  let nextStep=step
  function replace(source:Float32Array) {
    ;({data,cells,boxes}=gridOf(source,origin))
    position.x=Infinity
  }
  type TreeSet=typeof sets.far
  function put(set:TreeSet,o:number,from=0,to=0) {
    if (set.count>=set.capacity) return
    const dst=set.count++*INSTANCE, out=set.array
    for (let k=0;k<STRIDE;k++) out[dst+k]=data[o+k]
    out[dst+STRIDE]=from
    out[dst+STRIDE+1]=to
  }
  // Keep both models within one step of the blend, so repartitioning never changes what is already visible.
  function pair(o:number,d:number,close:TreeSet,distant:TreeSet,start:number,end:number) {
    if (d<start-step) put(close,o)
    else if (end<=start) put(distant,o)
    else {
      put(close,o,start,end)
      put(distant,o,end,start)
    }
  }
  /** The wide shadow map takes every plant in range. The sharp one selects a single model from the viewer's distance. */
  function update(camera: THREE.Camera, seen: THREE.Camera|null) {
    const shadow=seen!==camera
    const e=camera.projectionMatrix.elements, lens=e[0]+e[5]*7.3
    camera.getWorldDirection(look)
    const {x:cx,y:cy,z:cz}=camera.getWorldPosition(eye)
    if (!shadow && lens===lastLens && look.dot(lastLook)>turn && position.distanceToSquared(eye)<nextStep*nextStep) return
    if (shadow) position.x=Infinity
    else { position.copy(eye); lastLook.copy(look); lastLens=lens }
    if (seen) frustum.setFromProjectionMatrix(view.multiplyMatrices(seen.projectionMatrix,seen.matrixWorldInverse))
    const pl=frustum.planes.map(p=>[p.normal.x,p.normal.y,p.normal.z,p.constant])
    for (const s of all) s.count=0
    const nearer:{o:number,d:number,visible:boolean}[]=[]
    const guard=shadow?0:step, nearEnd=nearRange+(shadow?0:nearFade)
    const midEnd=midRange+(shadow?0:midFade), lobeEnd=lobeRange+(shadow?0:lobeFade)
    for (let c=0;c<cells.length;c+=2) {
      const b=c*3.5, lox=boxes[b], loy=boxes[b+1], loz=boxes[b+2], hix=boxes[b+3], hiy=boxes[b+4], hiz=boxes[b+5], reach=boxes[b+6]
      const ddx=Math.max(lox-cx,0,cx-hix), ddy=Math.max(loy-cy,0,cy-hiy), ddz=Math.max(loz-cz,0,cz-hiz)
      const near2=Math.sqrt(ddx*ddx+ddy*ddy+ddz*ddz)
      if (near2>farRange+350+reach+guard) continue
      let inside=true,out=false
      if (seen) {
        const margin=reach+near2*slack+guard
        for (let k=0;k<6;k++) {
          const q=pl[k]
          const px=q[0]>0?hix:lox, py=q[1]>0?hiy:loy, pz=q[2]>0?hiz:loz
          if (q[0]*px+q[1]*py+q[2]*pz+q[3]<-margin) { out=true; break }
          const mx=q[0]>0?lox:hix, my=q[1]>0?loy:hiy, mz=q[2]>0?loz:hiz
          if (q[0]*mx+q[1]*my+q[2]*mz+q[3]<margin) inside=false
        }
        if (out && (shadow || near2>nearEnd+guard+reach)) continue
      }
      for (let i=cells[c];i<cells[c+1];i++) {
        const o=i*STRIDE, x=data[o], y=data[o+1], z=data[o+2]
        const dx=x-cx, dy=y-cy, dz=z-cz, d=Math.sqrt(dx*dx+dy*dy+dz*dz)
        const limit=farRange+350*data[o+6]
        if (d>limit+guard) continue
        if (!seen) { if (d<litRange) put(sets.far,o); continue }
        let visible=!out
        if (!inside && visible) {
          const r=Math.max(data[o+4],data[o+5])+3+d*slack+guard
          for (let k=0;k<6;k++) {
            const q=pl[k]
            if (q[0]*x+q[1]*(y+data[o+4]*.5)+q[2]*z+q[3]<-r) { visible=false; break }
          }
        }
        // Count all directions for the close budget: turning in a wood must not change the trees straight ahead.
        if (d<nearEnd+guard && near.has(data[o+3]) && (visible || !shadow)) {
          nearer.push({o,d,visible})
          continue
        }
        if (!visible) continue
        if (!mobile && d<lobeEnd+guard && sets.lobe.count<sets.lobe.capacity) {
          if (shadow) put(sets.lobe,o)
          else pair(o,d,sets.lobe,sets.mid,lobeRange-lobeFade,lobeEnd)
        } else if (d<midEnd+guard) {
          if (shadow) put(sets.mid,o)
          else pair(o,d,sets.mid,sets.far,midRange-midFade,midEnd)
        } else if (shadow || d<limit-farFade-guard) put(sets.far,o)
        else put(sets.far,o,limit-farFade,limit)
      }
    }
    if (nearer.length>nearCap) nearer.sort((a,b)=>a.d-b.d)
    const overflow=nearer[nearCap]?.d??Infinity
    // In a dense stand the first tree outside the budget bounds the blend too.
    const end=Math.min(nearEnd,overflow), start=Math.max(end*.5,end-2*nearFade)
    if (!shadow) {
      nextStep=Math.min(step,Math.max(.5,overflow-nearEnd))
      group.userData.step=nextStep
    }
    for (let i=0;i<nearer.length;i++) {
      const {o,d,visible}=nearer[i]
      if (!visible) continue
      const close=near.get(data[o+3])!, distant=mobile || sets.lobe.count>=sets.lobe.capacity ? sets.mid : sets.lobe
      if (i>=nearCap) put(distant,o)
      else if (shadow) put(close,o)
      else pair(o,d,close,distant,start,end)
    }
    for (const s of all) {
      s.mesh.geometry=shadow?s.caster:s.geometry
      s.mesh.geometry.instanceCount=s.count
      s.mesh.visible=s.count>0
      s.buffer.clearUpdateRanges()
      s.buffer.addUpdateRange(0,Math.max(1,s.count)*INSTANCE)
      s.buffer.needsUpdate=true
    }
  }
  const previous=scene.onBeforeRender
  scene.onBeforeRender=function (...args) {
    previous.apply(this,args)
    const [renderer,,camera]=args
    if (renderer.shadowMap.needsUpdate) {
      // The sharp map around the camera (a light of no colour) is drawn with the plants the way they are seen from there, cards included;
      // the map of the district takes every plant in the far set, so that trees outside the view still cast their shadow.
      const redrawn=(scene.children as THREE.DirectionalLight[]).filter(c=>c.isDirectionalLight && c.castShadow && c.shadow.needsUpdate)
      return update(camera,redrawn.length===1 && redrawn[0].color.getHex()===0 ? redrawn[0].shadow.camera : null)
    }
    update(camera,camera)
  }
  return replace
}
