import type * as THREE from 'three'
import { patch, uniform } from './ricette.ts'

/** The stones of the Corso: `style` picks their size, `uv` are metres along the courses. */
export const paved=patch('lastricato',(material:THREE.MeshLambertMaterial)=>{
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float style; varying float vStyle; varying vec2 vStone;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vStyle=style; vStone=uv;')
      // Two thousandths nearer to the eye, to win over the ground from afar. A polygon offset would grow with the slope and leave a
      // step in the depths wherever the ground bends, which the ambient shade draws as a dark line.
      .replace('#include <project_vertex>','#include <project_vertex>\n gl_Position=projectionMatrix*vec4(.998*mvPosition.xyz,1.);')
    shader.fragmentShader=`varying float vStyle; varying vec2 vStone;
      float h21(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      {
        bool arcs=vStyle>.5 && vStyle<1.5;
        bool grate=vStyle>12.5, gravel=vStyle>11.5 && !grate, plates=vStyle>10.5 && vStyle<11.5, cord=vStyle>7.5 && vStyle<10.5, band=vStyle>6.5 && vStyle<7.5, seamless=vStyle>5.5 && vStyle<6.5 || gravel;
        // Strips along a path, with x measured from their axis: a middle course between two edges of another stone.
        float reach=abs(vStone.x)-(vStyle<8.5?.25:vStyle<9.5?.22:.16), blur=fwidth(vStone.x)+.001;
        bool edging=cord && reach>0.;
        if (cord) diffuseColor.rgb*=mix(vec3(1.),vStyle<8.5?vec3(.80,.70,.72):vStyle<9.5?vec3(2.45,2.3,1.9):vec3(2.15,2.2,2.1),smoothstep(-blur,blur,reach));
        bool setts=arcs || (vStyle>4.5 && vStyle<5.5) || (cord && vStyle>9.5 && !edging);
        float worn=step(.2,fract(vStyle+.05));
        vec2 size=grate?vec2(1.2,2.4):plates?vec2(.95,1.3):setts?vec2(.1):band||cord?vec2(1000.,vStyle<8.5 && edging?.38:.66):vStyle>3.5?vec2(1./3.):vStyle>2.5?vec2(.3,.6):vec2(.55,.27);
        vec2 q=vStone/size, pixel=fwidth(q);
        if (arcs) {
          // Circular courses with radial joints, staggered by half a stone.
          float x=mod(vStone.x+.7,1.4)-.7;
          q.y+=sqrt(1.12-x*x)/size.y;
          q.x-=(fract(q.y)-.5)*x;
        }
        if (band) q.x=.5;
        if (cord && !setts) {
          q.x=min(.5,abs(reach)*1.8);
          if (edging) q.y+=.37*sign(vStone.x);
        }
        if (vStyle<2.5) q.x+=.5*mod(floor(q.y),2.);
        float detail=1.-smoothstep(.32,1.35,max(cord && !setts?0.:pixel.x,pixel.y));
        vec2 edge=.5-abs(fract(q)-.5);
        float chip=h21(floor(vStone*96.))-.5;
        float gap=min(edge.x,edge.y)+(setts?.045:.009)*chip;
        float joint=1.-smoothstep(.0,setts?mix(.10,.17,worn):plates?.012:.027,gap);
        float shade=h21(floor(q))-.5, hue=h21(floor(q)+71.)-.5;
        vec3 stone=vec3(shade*(setts?.52:.29))+hue*vec3(.21,.015,-.09);
        if (!setts && (vStyle>2.5 || vStyle<.5)) stone*=.38;
        stone*=mix(1.,.42,worn);
        // Worn setts: rounded stones, and gaps that are pale with mortar in some patches and dark with moss in others.
        float mortar=smoothstep(.3,.7,.5+.5*sin(1.7*vStone.x+2.*sin(1.1*vStone.y)));
        if (setts) stone+=worn*(.12*smoothstep(.05,.4,gap)-.07);
        vec3 seam=setts?mix(vec3(.32),mix(vec3(-.44,-.34,-.5),vec3(.16),mortar),worn):plates?vec3(.24):vec3(-.33);
        if (plates) stone+=.16*(h21(floor(vStone*3.))-.5)*h21(floor(q)+13.)+.1*sin(vStone.x*1.3+sin(vStone.y*.9))*sin(vStone.y*1.1);
        if (seamless) { stone=vec3(.55*chip*(1.-smoothstep(.004,.03,max(fwidth(vStone.x),fwidth(vStone.y))))); joint=0.; }
        if (gravel) {
          // Broken stones of four to six centimetres: the nearest of the centres scattered around, and the dark between two of them.
          vec2 p=vStone/.055, cell=floor(p); float first=9., second=9., own=0.;
          for (int i=-1;i<2;i++) for (int j=-1;j<2;j++) {
            vec2 c=cell+vec2(float(i),float(j)), d=c+.15+.7*vec2(h21(c),h21(c+37.))-p; float l=dot(d,d);
            if (l<first) { second=first; first=l; own=h21(c+11.); } else second=min(second,l);
          }
          float near=1.-smoothstep(.3,1.3,max(fwidth(p.x),fwidth(p.y)));
          detail=1.; stone=vec3(near*(.62*(own-.5)-.5*(1.-smoothstep(.02,.34,sqrt(second)-sqrt(first))))+.14*sin(vStone.x*.9+sin(vStone.y*1.7))*sin(vStone.y*1.3))+(own-.5)*near*vec3(.1,0.,-.08);
        }
        if (grate) {
          // Bars every 3 cm one way and 11 the other over the dark of the shaft: from afar only their mean is left.
          vec2 bar=abs(fract(vStone/vec2(.034,.11))-.5), thin=fwidth(vStone/vec2(.034,.11));
          float open=min(smoothstep(.07,.07+thin.x+.04,.5-bar.x),smoothstep(.03,.03+thin.y+.03,.5-bar.y)), near=1.-smoothstep(.35,1.1,max(thin.x,thin.y));
          stone=vec3(mix(-.42,.3-.9*open,near));
          detail=1.; joint*=-.8;
        }
        if (vStyle>2.5 && vStyle<3.5)
          stone+=.09*cos(vStone.x*125.664)*(1.-smoothstep(.03,.16,pixel.x));
        diffuseColor.rgb*=1.+detail*(stone+chip*.09+joint*seam);
      }`)
  }
})

/** Backlit lettering, shop windows and light strips. */
export const backlit=patch('retroilluminato',(material:THREE.MeshLambertMaterial)=>{
  material.onBeforeCompile=shader=>{
    shader.uniforms.lightBox=uniform('notte')
    shader.fragmentShader='uniform float lightBox;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=lightBox*diffuseColor.rgb*(.55+1.35*max(diffuseColor.g,diffuseColor.r));`)
  }
})

/** Red light under the canopy, confined to its furniture and paving. The city light map carries only street and flood light. */
export const redGlow=patch('luminarie',(material:THREE.Material,centre:number[])=>{
  const previous=material.onBeforeCompile, key=material.customProgramCacheKey()
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer)
    shader.uniforms.redNight=uniform('notte')
    shader.vertexShader='varying vec2 vUnderLights;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vUnderLights=(modelMatrix*vec4(position,1.)).xz-vec2('+centre.join(',')+');')
    shader.fragmentShader='uniform float redNight; varying vec2 vUnderLights;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      float pool=1.-smoothstep(.4,5.8,length(vUnderLights));
      vec3 surface=normal*mat3(viewMatrix);
      float angle=.22+.78*max(0.,surface.y);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.72,.012,.019)*pool*angle*redNight;
      #ifdef PHONG
        vec3 viewDirWorld=normalize(vViewPosition*mat3(viewMatrix));
        vec3 toBulbs=normalize(vec3(-vUnderLights.x,1.44,-vUnderLights.y));
        float shine=pow(max(0.,dot(reflect(-viewDirWorld,surface),toBulbs)),12.);
        reflectedLight.indirectSpecular+=vec3(.75,.16,.13)*shine*pool*redNight;
      #endif`)
  }
  material.customProgramCacheKey=()=>key+'-luminarie-'+centre
})

/** Cobbles in rings around a point. */
export const radial=patch('ciottoli-ad-anello',(material:THREE.MeshLambertMaterial,cx:number,cz:number)=>{
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 paving;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n paving=(modelMatrix*vec4(position,1.)).xz-vec2('+cx+','+cz+');')
    shader.fragmentShader='varying vec2 paving;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float row=length(paving)*6.;
      float count=floor((floor(row)+.5)*4.5);
      float col=atan(paving.y,paving.x)*count/6.283185+mod(floor(row),2.)*.5;
      vec2 cell=vec2(col,row);
      vec2 edge=abs(fract(cell)-.5);
      float joint=smoothstep(.39,.5,max(edge.x,edge.y));
      float seed=fract(sin(dot(floor(cell),vec2(65.22,7.597)))*458.4345);
      float detail=1.-smoothstep(.2,1.3,fwidth(row));
      diffuseColor.rgb*=1.+detail*((seed-.5)*.49-joint*.34);
    `)
  }
})

/** Lines stay one pixel wide, so the cables of a bridge must fade with the distance from its `centre`, or the fan becomes a solid sheet. */
export const threads=patch('stralli',(material:THREE.LineBasicMaterial,centre:number[])=>{
  material.onBeforeCompile=shader=>{
    shader.uniforms.night=uniform('notte')
    shader.fragmentShader='uniform float night;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      // Unlit lines: by night they take the violet of their own spotlights.
      diffuseColor.rgb*=mix(vec3(1.),vec3(.17,.125,.5),night);
      diffuseColor.a*=min(.6,75./distance(cameraPosition,vec3(${centre.map(v=>v.toFixed(2))})));`)
  }
  // The centre is written in the program.
  material.customProgramCacheKey=()=>'stralli-'+centre
})
