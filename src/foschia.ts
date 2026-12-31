import * as THREE from 'three'
import { uniform } from './ricette.ts'

/** Unit vector towards the light that casts the shadows: the sun, or the moon at night. src/daylight.ts moves it with the hour. */
export const sunward=new THREE.Vector3()
/** Unit vector towards the sun even when it has set: the side of the sky that glows. */
export const glowward=new THREE.Vector3()

/** The air between the eye and what it sees, in linear light: close by, on the horizon, and what it gains looking into the sun. */
export const haze={
  hazeNear:{value:new THREE.Color(.21,.335,.47)},
  hazeFar:{value:new THREE.Color(.54,.66,.76)},
  hazeGlare:{value:new THREE.Color(.4,.26,.12)},
  /** The mist of the dawn at the bottom of the valley, from 0 to 1. */
  hazeMist:{value:0},
  /** Height of the eye, which the game keeps up to date. */
  hazeEye:{value:300}
}

/**
 * `veil` lays the air over a point `d` metres away in the direction `dir`. The haze lies in the valley and thins out with height, so
 * a range shows more clearly at its crest than at its foot, and takes more blue than red from what is behind it. In the end only
 * hazeFar and the glare are left: the sky takes the same colour down on the horizon.
 */
export const hazeShader=/* glsl */`
  uniform vec3 hazeNear, hazeFar, hazeGlare;
  uniform float hazeEye, hazeMist;
  vec3 veil(vec3 rgb,vec3 dir,float d,vec3 sun) {
    float climb=dir.y*d/1400.;
    float thin=exp(-max(0.,hazeEye-200.)/1400.)*(abs(climb)<.02?1.-.5*climb:(1.-exp(-climb))/climb);
    float km=d*.001;
    // About 33% at 3 km, 65% at 10 km and 90% at 50 km: the line of sight to the far ranges leaves the haze of the valley.
    vec3 clear=exp(-thin*.17*km/(1.+km/22.)*vec3(.82,1.,1.22));
    vec3 glare=hazeGlare*pow(max(0.,dot(dir,sun)),6.), air=mix(hazeNear,hazeFar,1.-exp(-km/25.))+glare;
    if (hazeMist>0.) {
      // Forty metres thick, over the river at 200 m in the north and at 230 m in the old town.
      float fall=clamp(dir.y*d/40.,-40.,40.), low=exp(-max(-1.,(hazeEye-225.)/40.))*(abs(fall)<.02?1.-.5*fall:(1.-exp(-fall))/fall);
      rgb=mix(rgb,hazeFar*1.12+.8*glare,1.-exp(-min(3.,1.1*hazeMist*km*low)));
    }
    return mix(air,rgb,clear);
  }
`

/** 0 by day, 1 when lamps and windows are lit, in between at dusk and dawn. Every shader may ask for it by name. */
export const night=uniform<number>('notte')
night.value=0
/** The shares of windows and of shops with the light on. */
export const awake=uniform<THREE.Vector2>('luci-accese')
awake.value=new THREE.Vector2()
/** What is left of the light of a clear sky, 1 by day: for the reflections of the panorama and the colours that no lamp lights. */
export const skylight=uniform<THREE.Color>('cielo-luce')
skylight.value=new THREE.Color(1,1,1)
