import * as THREE from 'three'
import { patch } from '../ricette.ts'

/**
 * The paint of a car and all that is not paint, in one material. Each vertex says what it is made of (`kind`): paint takes the
 * colour of the instance, the rest the colour of the vertex. The sky, the horizon and the street are reflected analytically, with
 * a Fresnel term: weak on the paint, strong on the glass, which also shows a hint of the interior.
 */
export const lacquer=patch('vernice',(material:THREE.MeshPhongMaterial)=>{
  material.onBeforeCompile=shader=>{
    shader.vertexShader=`attribute vec2 kind;
      varying float vKind; varying vec3 vLocal; varying float vDust;
      `+shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
        vKind=kind.x;
        vLocal=position;
        #ifdef USE_INSTANCING
          vDust=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);
        #else
          vDust=.5;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb=kind.x<.5?instanceColor.rgb:color.rgb*color.rgb;
        #else
          vColor.rgb=color.rgb*color.rgb;
        #endif`)
    shader.fragmentShader=`varying float vKind; varying vec3 vLocal; varying float vDust;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
      `+shader.fragmentShader
      .replace('#include <specularmap_fragment>',`#include <specularmap_fragment>
        float kind=floor(vKind+.5);
        bool isPaint=kind<.5, isGlass=abs(kind-1.)<.5, isTyre=abs(kind-7.)<.5, isTrim=abs(kind-2.)<.5, isRim=abs(kind-8.)<.5;
        specularStrength=isPaint?1.:isGlass?1.8:isRim||abs(kind-3.)<.5?1.4:abs(kind-4.)<.5?1.6:isTyre||isTrim||kind>8.5?.15:.5;
        // Fine dust on the lower body, and a few streaks behind the arches.
        if (isPaint) {
          float low=1.-smoothstep(.2,.7,vLocal.y);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.82,.79,.74)+vec3(.02,.018,.014),low*(.2+.45*vDust));
        }`)
      .replace('#include <opaque_fragment>',`
        {
          vec3 V=normalize(vViewPosition);
          // The glass is gently curved: tilt the normal across its width and height.
          vec3 n=normal;
          if (kind>.5 && kind<1.5) n=normalize(normal+(vec3(vLocal.z*.1,vLocal.y*-.05+.05,vLocal.x*.08)*mat3(viewMatrix)).xyz*0.);
          float ndv=clamp(dot(n,V),0.,1.);
          vec3 R=inverseTransformDirection(reflect(-V,n),viewMatrix);
          #if NUM_HEMI_LIGHTS>0
            vec3 skyL=hemisphereLights[0].skyColor*.3183, groundL=hemisphereLights[0].groundColor*.3183;
          #else
            vec3 skyL=vec3(.5,.6,.75), groundL=vec3(.3,.28,.25);
          #endif
          vec3 zenith=skyL*vec3(.74,.9,1.12), horizon=skyL*vec3(1.15,1.12,1.06);
          // Across the street: house fronts darken the reflection under the roofs.
          vec3 houses=skyL*vec3(.62,.56,.5)+groundL*.08;
          vec3 street=groundL*vec3(.3,.28,.26);
          vec3 up=mix(horizon,zenith,smoothstep(.2,.8,R.y));
          vec3 env=mix(houses,up,smoothstep(.06,.4,R.y));
          env=mix(street,env,smoothstep(-.25,.02,R.y));
          float fresnel=pow(1.-ndv,4.);
          float mirror=0.;
          if (kind<.5) mirror=.07+.6*fresnel;
          else if (kind<1.5) mirror=.2+.75*fresnel;
          else if (abs(kind-3.)<.5 || abs(kind-8.)<.5) mirror=.3+.5*fresnel;
          else if (abs(kind-4.)<.5 || abs(kind-5.)<.5) mirror=.1+.6*fresnel;
          else if (kind<2.5 || abs(kind-7.)<.5) mirror=.015+.1*fresnel;
          vec3 base=outgoingLight;
          if (kind>.5 && kind<1.5) {
            // Behind the glass: a dark interior, lighter under the roof, and the black of the seats.
            vec3 inside=vec3(.022,.024,.028)+.045*smoothstep(1.,1.5,vLocal.y);
            float seat=smoothstep(.15,.0,abs(abs(vLocal.z)-.4)-.1)*smoothstep(.9,1.05,vLocal.y)*(1.-smoothstep(1.12,1.25,vLocal.y));
            inside=mix(inside,vec3(.008),seat);
            base=inside*(.35+.65*skyL.g)+reflectedLight.directSpecular;
          }
          outgoingLight=mix(base,env,clamp(mirror,0.,.95));
          // Contact with the ground: the lower body is in the shadow of the car itself.
          float down=mix(.55,1.,smoothstep(.17,.55,vLocal.y));
          outgoingLight*=kind<1.5?down:mix(.8,1.,down);
        }
        #include <opaque_fragment>`)
  }
})

/** A soft dark patch under a car: it does not depend on the sun, which the shadow map of the game draws too coarsely for a parked car. */
export const blob=patch('ombra-auto',(material:THREE.MeshBasicMaterial)=>{
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 vBlob;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vBlob=position.xz;')
    shader.fragmentShader='varying vec2 vBlob;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 q=abs(vBlob);
      float e=pow(pow(q.x,3.)+pow(q.y,3.),1./3.);
      diffuseColor.a*=.7*(1.-smoothstep(.3,1.,e));`)
  }
})
