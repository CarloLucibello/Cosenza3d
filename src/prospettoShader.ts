import * as THREE from 'three'

// The shader of the generated façades. Each bay of a wall is a quad that carries `uv` = (metres from its left edge, metres above the
// ceiling of the ground floor) and four flat numbers, `bay`, packed by `pack` in src/prospetto.ts. Everything else is drawn here, in the
// metres of the wall: openings with reveals that follow the view, shutters, shopfronts, plinth, cornice, glass and dirt.
// Letter codes: UPPER '.WDBCLSANV-' and GROUND '.SPQAGHOWFREX' of src/prospetto.ts.

const lin=(hex:string)=>{
  const {r,g,b}=new THREE.Color(hex)
  return `vec3(${r.toFixed(4)},${g.toFixed(4)},${b.toFixed(4)})`
}
const list=(name:string,colors:string[])=>`const vec3 ${name}[${colors.length}]=vec3[${colors.length}](${colors.map(lin).join(',')});`

const shutters=['#4d5b48','#5d4a3b','#7a2f2a','#b9b6ae','#8c8a84','#d6d3ca','#a89c8a','#3d4247']
const frames=['#f3f1ea','#e6dcc6','#6b4a34','#33363a']
const rollers=['#8c8a84','#6e7377','#c9c5bb','#5e5147','#4a5b4f','#a39a8c','#d3b979','#3f4347']
const doors=['#4a3426','#33363a','#5a4a3a','#6d7378']
const garages=['#d8d6d0','#8d9094','#6d4d36','#3f5545','#b9b3a6','#7b7e80']

export const vertexDeclarations=/* glsl */`
  attribute vec4 bay;
  flat varying vec4 vBay;
  varying vec2 vWall;
`
export const vertexBody=/* glsl */`
  vBay=bay;
  vWall=uv;
`

export const fragmentDeclarations=(phone:boolean)=>/* glsl */`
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
uniform sampler2D signs;
flat varying vec4 vBay;
varying vec2 vWall;
${list('shutterPalette',shutters)}
${list('framePalette',frames)}
${list('rollerPalette',rollers)}
${list('doorPalette',doors)}
${list('garagePalette',garages)}
vec2 gF, gDx, gDy;
vec3 gV, gVw, gNw, gTw;
vec3 gCol, gEmit, gWall, gSkyHi, gSkyLo, gSunDir, gSunCol, gFrame, gShutter;
float gW, gSt, gSeed, gDepth, gSize, gSill, gHood, gDirt, gGd;
int gShutterKind;
bool gFlip;

float h2(float a,float b){ return speck(vec2(a,b)); }
float cov(float x,float a,float b,float f){
  f=max(f,.0001);
  return clamp((x-a)/f+.5,0.,1.)-clamp((x-b)/f+.5,0.,1.);
}
float rect(vec2 p,vec2 lo,vec2 hi){ return cov(p.x,lo.x,hi.x,gF.x)*cov(p.y,lo.y,hi.y,gF.y); }
float arch(vec2 p,vec2 lo,vec2 hi){
  float r=(hi.x-lo.x)*.5;
  vec2 c=vec2((lo.x+hi.x)*.5,hi.y-r);
  float body=rect(p,lo,vec2(hi.x,c.y));
  float round_=clamp((r-length(p-c))/max(gF.x,.0001)+.5,0.,1.)*step(c.y-.01,p.y);
  return max(body,round_);
}
void paint(vec3 c,float a){ gCol=mix(gCol,c,clamp(a,0.,1.)); }
vec3 slatted(vec3 c,float y,float pitch,float f){
  float s=abs(fract(y/pitch)-.5)*2.;
  return c*(1.-.22*smoothstep(.45,.95,s)*(1.-smoothstep(.15,.9,f/pitch)));
}

// Sky as the glass sees it. The sun shows as a glint only on the panes tilted the right way.
vec3 reflection(float seed,out vec3 glint){
  vec3 R=reflect(-gVw,gNw);
  vec2 tilt=(vec2(h2(seed,31.),h2(seed,32.))-.5)*vec2(.2,.12);
  R=normalize(R+gTw*tilt.x+vec3(0.,tilt.y,0.));
  float fres=.07+.93*pow(1.-clamp(dot(gVw,gNw),0.,1.),4.);
  vec3 sky=mix(gSkyLo,gSkyHi,smoothstep(-.05,.75,R.y));
  vec3 street=gSkyLo*.32;
  vec3 seen=mix(street,sky,smoothstep(-.14,.1,R.y));
  glint=gSunCol*pow(max(dot(R,gSunDir),0.),90.)*.1;
  return seen*fres;
}

// What is behind the glass of a window: a dark room, sometimes with a curtain.
vec3 room(vec2 q,vec2 lo,vec2 hi,float seed){
  vec2 u=(q-lo)/(hi-lo);
  float tone=h2(seed,17.);
  vec3 c=mix(vec3(.028,.025,.024),vec3(.085,.074,.062),tone)*(.55+.9*u.y);
  float kind=h2(seed,3.);
  if (kind<.34) {
    float width=.22+.4*h2(seed,5.), side=h2(seed,6.)<.5?0.:1.;
    float inside=side<.5?smoothstep(width+.03,width-.03,u.x):smoothstep(1.-width-.03,1.-width+.03,u.x);
    if (kind<.12) inside=max(inside,smoothstep(1.-width-.03,1.-width+.03,u.x));
    vec3 cloth=mix(vec3(.5,.47,.41),vec3(.46,.45,.5),h2(seed,8.));
    c=mix(c,cloth*(.88+.12*cos(u.x*(hi.x-lo.x)*38.)),inside*.9);
  } else if (kind<.5) {
    c=mix(c,vec3(.3,.29,.27)*(.6+.5*u.y),.55);
  }
  return c;
}

// The leaf of a window: glass over a room, with a frame and bars. emit is the reflection.
vec3 pane(vec2 q,vec2 lo,vec2 hi,float seed,out vec3 emit){
  float ft=.05;
  float glass=rect(q,lo+ft,hi-ft);
  float w=hi.x-lo.x, h=hi.y-lo.y, mid=(lo.x+hi.x)*.5;
  float bars=0.;
  if (w>.85) bars+=cov(q.x,mid-.022,mid+.022,gF.x)*step(lo.y,q.y)*step(q.y,hi.y);
  if (h>1.6) bars+=cov(q.y,lo.y+h*.76-.02,lo.y+h*.76+.02,gF.y)*step(lo.x,q.x)*step(q.x,hi.x);
  float frameCov=clamp(1.-glass+bars,0.,1.);
  vec3 glint;
  vec3 sky=reflection(seed,glint);
  emit=(sky+glint)*glass*(1.-bars);
  return mix(room(q,lo,hi,seed),gFrame,frameCov);
}

// A recessed opening in the wall: the reveals, the window deep inside, a roller blind in between.
// Returns how much of the pixel the outer edge covers.
float recess(vec2 p,vec2 lo,vec2 hi,float depth,float seed,float blind,vec3 blindColor){
  float outer=rect(p,lo,hi);
  if (outer<.003) return 0.;
  vec2 shift=gV.xy/max(gV.z,.12)*depth;
  vec2 q=p-shift;
  vec3 seen;
  if (q.y<lo.y) seen=gWall*vec3(1.06,1.03,.97);
  else if (q.y>hi.y) seen=gWall*.3;
  else seen=gWall*(q.x<lo.x?.58:.5);
  vec3 emit=vec3(0.);
  float inside=rect(q,lo,hi);
  if (inside>0.) {
    vec3 e;
    vec3 c=pane(q,lo,hi,seed,e);
    seen=mix(seen,c,inside);
    emit=e*inside;
  }
  if (blind>0.) {
    vec2 qb=p-shift*.35;
    float drop=blind*(hi.y-lo.y);
    float cover=rect(qb,vec2(lo.x,hi.y-drop),vec2(hi.x,hi.y+.02));
    vec3 c=slatted(blindColor,qb.y,.052,gF.y);
    seen=mix(seen,c*(.9+.1*cov(qb.y,hi.y-drop-.05,hi.y-drop,gF.y)),cover);
    emit*=1.-cover;
  }
  paint(seen,outer);
  gEmit+=emit*outer;
  return outer;
}

// A two-leaf louvred shutter, folded back on the wall or shut.
void leaves(vec2 p,vec2 lo,vec2 hi,float state){
  float lw=(hi.x-lo.x)*.5;
  vec3 c=gShutter;
  if (state<.1) {
    paint(slatted(c,p.y,.046,gF.y)*.92,rect(p,lo-vec2(.02),hi+vec2(.02)));
  } else {
    float a=rect(p,vec2(lo.x-lw-.03,lo.y),vec2(lo.x-.02,hi.y));
    if (state>=.22) a+=rect(p,vec2(hi.x+.02,lo.y),vec2(hi.x+lw+.03,hi.y));
    else a+=rect(p,vec2(lo.x+lw*.04,lo.y),vec2(hi.x+.02,hi.y));
    paint(slatted(c,p.y,.046,gF.y),a);
  }
}

void streak(vec2 p,float x,float y,float length,float strength){
  float n=patches(vec2(x*40.+gSeed,p.y*.6));
  float width=.05+.07*n;
  float along=smoothstep(y-length,y,p.y)*step(p.y,y);
  float a=along*cov(p.x,x-width,x+width,gF.x)*strength;
  gCol*=1.-a*(.5+.5*patches(vec2(p.y*5.,x*9.)));
}

// One window of the upper floors, in the metres of its floor.
void upperOpening(vec2 p,int kind,float j,float top){
  if (kind==0 || kind==10) return;
  float seed=gSeed*1.37+j*11.1;
  float cx=gW*.5, sill=.98, head=2.28, ww=clamp(gW*.4*gSize,.78,1.5);
  float depth=gDepth, shutterOK=1.;
  if (kind==8) {
    ww=.62; sill=gSt*.5-.1+.25*(h2(gSeed,2.)-.5); head=sill+.96; shutterOK=0.;
  } else if (kind==6) {
    ww=gW-.2; sill=.95; head=2.15; shutterOK=0.;
  } else if (kind==9) {
    ww=gW*.84; sill=.12; head=2.3; shutterOK=0.; depth=.05;
  } else if (kind==5) {
    ww=gW*.7; sill=.05; head=2.5; depth=1.35; shutterOK=0.;
  } else if (kind==7) {
    ww=clamp(gW*.34,.8,1.1); sill=.62; head=2.5;
  } else if (kind>=2) {
    ww=clamp(gW*.36*gSize,.82,1.3); sill=.02; head=2.26;
  } else {
    float tall=h2(gSeed,4.);
    head=sill+(tall<.3?1.5:tall<.7?1.32:1.2);
  }
  if (top>.5 && kind<5) head=min(head,gSt-.68);
  vec2 lo=vec2(cx-ww*.5,sill), hi=vec2(cx+ww*.5,head);
  if (kind!=6 && kind!=9 && kind!=5) {
    if (gSill>.5) {
      float out_=gSill>1.5?.1:.06;
      paint(gWall*vec3(1.1,1.09,1.05)+.04,rect(p,vec2(lo.x-out_,lo.y-.06),vec2(hi.x+out_,lo.y)));
      paint(gWall*.62,rect(p,vec2(lo.x-out_,lo.y-.1),vec2(hi.x+out_,lo.y-.06)));
    }
    if (gHood>.5) {
      float over=gHood>1.5?.12:.08;
      paint(gWall*vec3(1.08,1.07,1.03)+.03,rect(p,vec2(lo.x-over,hi.y),vec2(hi.x+over,hi.y+(gHood>1.5?.2:.12))));
      paint(gWall*.6,rect(p,vec2(lo.x-over,hi.y-.03),vec2(hi.x+over,hi.y)));
    }
    if (sill>.5) {
      streak(p,lo.x+.03,lo.y-.08,1.0*(.5+gDirt),.5*gDirt);
      streak(p,hi.x-.03,lo.y-.08,1.0*(.5+gDirt),.5*gDirt);
    }
  }
  float state=h2(seed,9.);
  float blind=0., leaf=1.;
  if (shutterOK>.5) {
    if (gShutterKind==2) blind=state<.4?0.:state<.62?.15+.5*h2(seed,10.):state<.86?.75:1.;
    else if (gShutterKind==1) leaf=state<.1?.05:state<.2?.15:1.;
  }
  if (gShutterKind==1 && shutterOK>.5 && leaf<.1) { leaves(p,lo,hi,leaf); return; }
  if (kind==7) {
    float a=arch(p,lo,hi);
    if (a>.003) {
      vec2 q=p-gV.xy/max(gV.z,.12)*depth;
      vec3 e; vec3 c=pane(q,lo,hi,seed,e);
      paint(c,a); gEmit+=e*a;
    }
  } else recess(p,lo,hi,depth,seed,blind,gShutter);
  if (shutterOK>.5 && gShutterKind==1) leaves(p,lo,hi,leaf);
}

// The room behind a shop window: lit shelves a few metres back.
vec3 shopRoom(vec2 q,vec2 lo,vec2 hi,float seed,out vec3 emit){
  vec2 u=(q-lo)/(hi-lo);
  ${phone?'vec2 b=q;':'vec2 b=q-gV.xy/max(gV.z,.12)*3.;'}
  float warm=h2(seed,2.);
  vec3 back=mix(vec3(.36,.3,.22),vec3(.42,.42,.4),warm);
  vec2 cell=floor(vec2(b.x*3.2,b.y*2.4));
  float thing=h2(seed+cell.x*3.1,cell.y*5.7);
  vec3 goods=mix(vec3(.34,.28,.22),vec3(.62,.56,.46),thing)*(.85+.3*h2(seed+cell.x,cell.y*1.3));
  float on=step(.45,h2(seed+7.,cell.x*1.7+cell.y*2.9))*step(.08,fract(b.y*2.4))*step(.15,fract(b.x*3.2));
  vec3 c=mix(back,goods,on*.7);
  float shelf=smoothstep(.07,.03,fract(b.y*2.4));
  c=mix(c,c*.35,shelf);
  float lamp=smoothstep(.82,.95,u.y);
  c=mix(c,vec3(.9,.85,.7),lamp*.5);
  emit=c*.2*(.5+.7*u.y);
  return c*.18;
}

// Sign band of a shop, from the lettering atlas.
void shopSign(vec2 p,float y0,float y1,float word,float seed){
  float x0=.14, x1=gW-.14;
  float a=rect(p,vec2(x0,y0),vec2(x1,y1));
  if (a<.003) return;
  vec2 u=vec2((p.x-x0)/(x1-x0),(p.y-y0)/(y1-y0));
  float mirror=gFlip?-1.:1.;
  if (gFlip) u.x=1.-u.x;
  float col=mod(word,4.), row=floor(word/4.);
  vec2 at=vec2((col+u.x)*.25,1.-(row+1.-u.y)*.25);
  vec2 gx=vec2(mirror*gDx.x/(x1-x0)*.25,-gDx.y/(y1-y0)*.25), gy=vec2(mirror*gDy.x/(x1-x0)*.25,-gDy.y/(y1-y0)*.25);
  vec3 c=textureGrad(signs,at,gx,gy).rgb;
  c*=.85+.15*smoothstep(.0,.2,u.y);
  paint(c,a);
  gEmit+=c*a*.06;
  paint(gWall*.55,rect(p,vec2(x0-.03,y0-.03),vec2(x1+.03,y0))*.8);
}

float graffiti(vec2 p,float seed){
  vec2 c=floor(p*vec2(1.6,2.2)+seed);
  float on=step(.62,h2(seed,c.x*3.+c.y*7.));
  vec2 f=fract(p*vec2(1.6,2.2)+seed)-.5;
  float line=abs(sin(f.x*9.+h2(seed,c.x)*6.)*.18+f.y)-.035;
  return on*clamp(-line/max(gF.x*3.,.01)+.5,0.,1.);
}

void groundFloor(vec2 p,uint kind,float word,float seed){
  float gd=gGd;
  float x0=.2, x1=gW-.2;
  vec2 lo=vec2(.2,.4), hi=vec2(gW-.2,gd-.78);
  if (kind==1u || kind==4u || kind==5u || kind==6u || kind==12u) {
    // Shop: sign band over a window, or a roller shutter, or a closed shop.
    float bandLo=gd-.7, bandHi=gd-.14;
    if (kind==12u) {
      paint(gWall*.8,rect(p,vec2(.14,bandLo),vec2(gW-.14,bandHi)));
    } else shopSign(p,bandLo,bandHi,word,seed);
    float state=h2(seed,41.);
    if (kind==5u || kind==6u) {
      // Roller shutter lowered by a random amount over the window.
      vec3 cl=rollerPalette[int(h2(seed,43.)*8.)];
      float drop=state<.55?1.:.3+.6*h2(seed,44.);
      float opening=rect(p,lo,hi);
      if (opening>.003) {
        float cover=rect(p,vec2(lo.x,hi.y-drop*(hi.y-lo.y)),vec2(hi.x,hi.y+.04));
        vec2 shop=lo;
        if (cover<.999) {
          vec2 q=p-gV.xy/max(gV.z,.12)*.18;
          vec3 e; vec3 c=shopRoom(q,lo,hi,seed,e);
          paint(gWall*.35,opening); paint(c,opening*rect(q,lo,hi)); gEmit+=e*opening*rect(q,lo,hi);
        }
        vec3 slats=slatted(cl,p.y,.078,gF.y);
        float g=graffiti(p,seed)*step(.55,h2(seed,45.));
        slats=mix(slats,vec3(.1,.1,.11)+.25*vec3(.5+.5*sin(seed*3.),.5,.5+.5*cos(seed*5.)),g*.55);
        paint(slats,cover*opening);
      }
      paint(cl*.8,rect(p,vec2(lo.x-.04,hi.y+.04),vec2(hi.x+.04,hi.y+.1)));
    } else if (kind==12u) {
      float opening=recess(p,lo,hi,.2,seed,0.,vec3(0.));
      paint(vec3(.62,.6,.55),rect(p,lo,hi));
      paint(vec3(.7,.35,.3),rect(p,vec2(lo.x+.3,lo.y+.5),vec2(lo.x+.9,lo.y+1.2))*step(.5,h2(seed,46.)));
    } else {
      float opening=rect(p,lo,hi);
      if (opening>.003) {
        vec2 q=p-gV.xy/max(gV.z,.12)*.22;
        paint(gWall*.4,opening);
        float inner=rect(q,lo+.04,hi-.04);
        vec3 e; vec3 c=shopRoom(q,lo+.04,hi-.04,seed,e);
        vec3 glint; vec3 sky=reflection(seed,glint);
        paint(mix(gFrame,c,inner),opening);
        gEmit+=(e*inner+(sky+glint)*inner)*opening;
        // A door and the mullions.
        float dx=mix(lo.x+.6,hi.x-.6,h2(seed,47.));
        float bars=cov(q.x,dx-.02,dx+.02,gF.x)+cov(q.x,dx+.92,dx+.96,gF.x)*step(.4,h2(seed,48.));
        bars+=cov(q.y,hi.y-.62,hi.y-.58,gF.y);
        paint(gFrame,clamp(bars,0.,1.)*opening*rect(q,lo,hi));
      }
    }
    // Stall riser.
    paint(gWall*.72,rect(p,vec2(x0-.06,0.),vec2(x1+.06,lo.y)));
  } else if (kind==2u || kind==3u) {
    // Main door, with a surround and an intercom.
    float dw=clamp(gW*.5,1.25,1.7), dh=min(2.55,gd-.35);
    vec2 dlo=vec2(gW*.5-dw*.5,.0), dhi=vec2(gW*.5+dw*.5,dh);
    paint(gWall*vec3(1.1,1.09,1.05)+.04,rect(p,dlo-vec2(.2,0.),dhi+vec2(.2,.22)));
    vec3 leaf=doorPalette[int(h2(seed,51.)*4.)];
    float o=kind==3u?arch(p,dlo,dhi):recess(p,dlo,dhi,.22,seed,0.,vec3(0.));
    if (kind==3u) paint(leaf*.8,o);
    vec2 q=p-gV.xy/max(gV.z,.12)*.2;
    float panelDoor=rect(q,dlo+vec2(.08,.08),dhi-vec2(.08,.08));
    paint(leaf,rect(q,dlo,dhi)*rect(p,dlo,dhi));
    float glassA=rect(q,vec2(dlo.x+.16,dlo.y+1.0),dhi-vec2(.16,.2));
    vec3 e; vec3 c=room(q,vec2(dlo.x+.16,dlo.y+1.0),dhi-vec2(.16,.2),seed);
    float bars=step(.5,fract((q.x-dlo.x)/.1))*glassA*.4;
    paint(mix(c,gFrame*.4,bars),glassA*rect(p,dlo,dhi));
    paint(gWall*.6,rect(p,vec2(dlo.x-.3,0.),vec2(dhi.x+.3,.16)));
    // Intercom.
    float side=h2(seed,52.)<.5?-1.:1.;
    float ix=side<0.?dlo.x-.46:dhi.x+.3;
    if (ix>.08 && ix+.16<gW-.05) {
      paint(vec3(.35,.36,.38),rect(p,vec2(ix,1.15),vec2(ix+.16,1.62)));
      for (int i=0;i<4;i++) paint(vec3(.8,.8,.72),rect(p,vec2(ix+.03,1.2+float(i)*.1),vec2(ix+.13,1.26+float(i)*.1)));
    }
  } else if (kind==10u) {
    // Garage door.
    vec2 glo=vec2(.3,0.), ghi=vec2(gW-.3,min(2.45,gd-.4));
    vec3 cl=garagePalette[int(h2(seed,61.)*6.)];
    paint(gWall*.6,rect(p,glo-vec2(.06,0.),ghi+vec2(.06,.12)));
    vec3 leaf=slatted(cl,p.y,.62,gF.y);
    float panel=rect(p,glo,ghi);
    paint(leaf,panel);
    if (h2(seed,62.)<.45) paint(vec3(.05,.06,.07),rect(p,vec2(glo.x+.2,ghi.y-.5),vec2(ghi.x-.2,ghi.y-.3))*panel);
    paint(vec3(.1),rect(p,vec2(gW*.5-.15,.9),vec2(gW*.5+.15,.96))*panel);
  } else if (kind==11u || kind==7u) {
    // Open entrance hall.
    vec2 elo=vec2(gW*.5-.85,0.), ehi=vec2(gW*.5+.85,min(2.7,gd-.35));
    paint(gWall*vec3(1.08,1.07,1.03)+.03,rect(p,elo-vec2(.18,0.),ehi+vec2(.18,.2)));
    vec2 q=p-gV.xy/max(gV.z,.12)*2.;
    float a=rect(p,elo,ehi);
    vec3 c=mix(vec3(.01),vec3(.12,.1,.08),smoothstep(.2,2.,q.y)*(.5+.5*smoothstep(.5,1.5,1.-abs(q.x-gW*.5))));
    paint(c,a);
    gEmit+=vec3(.03,.025,.02)*a;
  } else if (kind==8u) {
    // High window with a grate, over the plinth.
    float ww=clamp(gW*.34,.7,1.1);
    vec2 wlo=vec2(gW*.5-ww*.5,1.15), whi=vec2(gW*.5+ww*.5,2.25);
    recess(p,wlo,whi,.2,seed,0.,vec3(0.));
    float bars=step(.45,fract((p.x-wlo.x)/.11))*rect(p,wlo,whi);
    paint(vec3(.06),bars*.8);
    paint(gWall*vec3(1.1,1.09,1.05)+.04,rect(p,vec2(wlo.x-.08,wlo.y-.06),vec2(whi.x+.08,wlo.y)));
  } else if (kind==9u) {
    // Portal with two glass doors.
    vec2 plo=vec2(.35,0.), phi=vec2(gW-.35,min(2.7,gd-.4));
    paint(gWall*vec3(1.1,1.09,1.05)+.04,rect(p,plo-vec2(.15,0.),phi+vec2(.15,.2)));
    float a=rect(p,plo,phi);
    vec2 q=p-gV.xy/max(gV.z,.12)*.25;
    vec3 e; vec3 c=shopRoom(q,plo,phi,seed,e);
    vec3 glint; vec3 sky=reflection(seed,glint);
    paint(mix(gFrame,c,rect(q,plo+.04,phi-.04)),a);
    gEmit+=(e+sky+glint)*a*.6;
    paint(gFrame,cov(q.x,gW*.5-.03,gW*.5+.03,gF.x)*a);
  } else {
    // Blank wall with a vent or two.
    float v=step(.45,h2(seed,71.));
    float vx=mix(.4,gW-.7,h2(seed,72.));
    paint(vec3(.08,.08,.08),rect(p,vec2(vx,.3),vec2(vx+.34,.44))*v);
    paint(slatted(vec3(.4),p.y,.04,gF.y),rect(p,vec2(vx,.3),vec2(vx+.34,.44))*v*.5);
  }
}
`

export const fragmentBody=(phone:boolean)=>/* glsl */`
  if (gl_FrontFacing) {
    uvec4 d=uvec4(vBay+.5);
    gW=float(d.x&255u)/32.;
    gSt=float((d.x>>8u)&31u)/20.+2.4;
    int floors=int((d.x>>13u)&15u);
    float gh=float((d.x>>17u)&127u)/16.;
    uint groundKind=d.y&15u, upperKind=(d.y>>4u)&15u, topKind=(d.y>>8u)&15u;
    gSeed=float((d.y>>12u)&255u)+1.;
    uint material=(d.y>>22u)&3u;
    float word=float(d.z&15u);
    gShutterKind=int((d.z>>4u)&3u);
    gShutter=shutterPalette[(d.z>>6u)&7u];
    gFrame=framePalette[(d.z>>9u)&3u];
    uint balcony=(d.z>>11u)&7u;
    float sizeCode=float((d.z>>14u)&3u);
    gSize=sizeCode<.5?1.:sizeCode<1.5?1.14:sizeCode<2.5?.88:1.25;
    gSill=float((d.z>>16u)&3u);
    gHood=float((d.z>>18u)&3u);
    uint plinth=(d.z>>20u)&3u;
    uint cornice=(d.z>>22u)&3u;
    uint family=(d.w>>15u)&3u;
    gDirt=float((d.w>>17u)&7u)/7.;
    bool flip=((d.w>>20u)&1u)==1u;
    gFlip=flip;
    bool first=((d.w>>21u)&1u)==1u, last=((d.w>>22u)&1u)==1u, bands=((d.w>>23u)&1u)==1u;
    gDepth=family==2u?.3:family==1u?.12:.18;
    gGd=min(gh,max(1.15*gSt,3.4));

    vec2 w=vWall;
    gF=max(fwidth(w),vec2(.0004));
    gDx=dFdx(w);
    gDy=dFdy(w);
    vec3 Nv=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
    gNw=normalize((vec4(Nv,0.)*viewMatrix).xyz);
    gVw=normalize((vec4(vViewPosition,0.)*viewMatrix).xyz);
    gTw=normalize(vec3(gNw.z,0.,-gNw.x))*(flip?-1.:1.);
    gV=vec3(dot(gVw,gTw),gVw.y,dot(gVw,gNw));
    #if NUM_HEMI_LIGHTS>0
      gSkyHi=hemisphereLights[0].skyColor*.4;
      gSkyLo=mix(hemisphereLights[0].skyColor,vec3(dot(hemisphereLights[0].skyColor,vec3(.33))),.45)*.3;
    #else
      gSkyHi=vec3(.6,.7,.85); gSkyLo=vec3(.45,.5,.55);
    #endif
    #if NUM_DIR_LIGHTS>0
      gSunDir=normalize((vec4(directionalLights[0].direction,0.)*viewMatrix).xyz);
      gSunCol=directionalLights[0].color*.3;
    #else
      gSunDir=vec3(0.,1.,0.); gSunCol=vec3(0.);
    #endif

    gWall=diffuseColor.rgb;
    gCol=gWall;
    gEmit=vec3(0.);
    float exposure=clamp(1.-dot(gSunDir,gNw)*.0,0.,2.);

    // The surface of the wall.
    float grain=patches(vec2(w.x*2.7+gSeed*3.7,w.y*2.7))*.6+patches(vec2(w.x*8.1,w.y*8.1))*.4;
    gCol*=mix(.93,1.05,grain);
    if (material==1u) {
      float row=w.y/.075;
      vec2 course=vec2((w.x+gSeed*1.7)/.245+.5*mod(floor(row),2.),row);
      vec2 cell=fract(course), edge=min(cell,1.-cell);
      float pixel=max(fwidth(course.x)*2.9,fwidth(course.y));
      float detail=1.-smoothstep(.35,1.1,pixel);
      float joint=1.-smoothstep(.055,.09+pixel*.27,min(edge.x*2.9,edge.y));
      gCol*=mix(1.,.86+.25*speck(floor(course)),detail);
      gCol=mix(gCol,gCol*vec3(1.19,1.29,1.34),.75*joint*detail);
    }
    gWall=gCol;

    float topH=float(floors)*gSt;
    float yg=w.y+gh;
    if (w.y>=0.) {
      float k=floor(w.y/gSt);
      float fy=w.y-k*gSt;
      int j=floors-1-int(k);
      if (j>=0 && w.y<topH) {
        vec2 p=vec2(w.x,fy);
        uint kind=j==0?topKind:upperKind;
        if (j>=1 && j<=7) {
          uint e=(d.w>>(2u*uint(j-1)))&3u;
          if (e==2u) kind=0u;
          else if (e==3u) kind=1u;
          else if (e==1u) kind=(kind==3u||kind==4u)?2u:kind==2u?1u:kind==1u?2u:kind==5u?1u:kind;
        }
        if (bands && k>0.) {
          paint(gWall*vec3(1.08,1.07,1.04)+.03,rect(p,vec2(-1.,-.1),vec2(gW+1.,.12)));
          paint(gWall*.7,rect(p,vec2(-1.,-.2),vec2(gW+1.,-.1)));
        }
        upperOpening(p,int(kind),float(j),j==0?1.:0.);
        if (balcony>0u && (kind==3u || kind==4u) && j>=0) {
          // The slab above the lower floor has left a stain on it.
        }
        // Dirt from the slab or the string course above.
        if (fy>gSt-.9) gCol*=1.-.16*gDirt*smoothstep(gSt-.9,gSt,fy)*(.5+.5*patches(vec2(w.x*3.,gSeed)));
      }
      // Cornice.
      if (cornice==2u) {
        paint(gWall*vec3(1.1,1.09,1.05)+.04,rect(w,vec2(-1.,topH-.5),vec2(gW+1.,topH+.5)));
        paint(gWall*.5,rect(w,vec2(-1.,topH-.63),vec2(gW+1.,topH-.5)));
      } else if (cornice==1u) {
        paint(gWall*vec3(1.08,1.07,1.04)+.03,rect(w,vec2(-1.,topH-.4),vec2(gW+1.,topH+.5)));
        paint(gWall*.65,rect(w,vec2(-1.,topH-.46),vec2(gW+1.,topH-.4)));
      } else if (cornice==3u) {
        paint(gWall*vec3(1.1,1.09,1.05)+.04,rect(w,vec2(-1.,topH-.14),vec2(gW+1.,topH+.5)));
        paint(gWall*.6,rect(w,vec2(-1.,topH-.22),vec2(gW+1.,topH-.14)));
      }
      if (w.y>topH-1.1) gCol*=1.-.12*gDirt*patches(vec2(w.x*5.,gSeed))*smoothstep(topH-1.1,topH-.55,w.y);
    } else {
      // Ground floor.
      float hh=w.y+gh;
      vec2 p=vec2(w.x,hh);
      float foot=0.;
      if (hh>-.001 && hh<gGd+.2) groundFloor(p,groundKind,word,gSeed*1.7);
      // Plinth.
      float ph=plinth==3u?gGd:plinth==0u?0.:.55+.5*h2(gSeed,81.);
      if (plinth>0u && hh<ph) {
        if (plinth==2u) paint(gWall*.82,cov(hh,-3.,ph,gF.y));
        else {
          vec2 st=vec2((w.x+gSeed*.7)/.6+.5*mod(floor(hh/.32),2.),hh/.32);
          vec2 cell=fract(st), edge=min(cell,1.-cell);
          float joint=1.-smoothstep(.04,.1+max(fwidth(st.x),fwidth(st.y)),min(edge.x*1.5,edge.y));
          vec3 stone=gWall*vec3(.88,.87,.85)*(.88+.2*speck(floor(st)));
          stone=mix(stone,stone*.7,joint*(plinth==3u?.8:.5));
          paint(stone,cov(hh,-3.,ph,gF.y));
        }
      }
      // Damp climbing the wall, and the buried part.
      float rise=.5+.7*patches(vec2(w.x*1.3+gSeed,.5));
      gCol*=1.-.3*gDirt*(1.-smoothstep(0.,rise,hh));
      if (hh<0.) gCol*=.6;
    }
    // Vertical staining at the ends of the wall, where the downpipes run.
    if (first || last) {
      float edge=first?w.x:gW-w.x;
      gCol*=1.-.35*gDirt*(1.-smoothstep(.0,.3,edge))*(.4+.6*patches(vec2(w.y*.8,gSeed)));
    }
    diffuseColor.rgb=gCol;
    totalEmissiveRadiance+=gEmit;
  }
`
