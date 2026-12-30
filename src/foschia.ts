import * as THREE from 'three'
import { uniform } from './ricette.ts'

/** Unit vector towards the sun, or towards the moon at night. src/daylight.ts moves it with the hour. */
export const sunward=new THREE.Vector3()

/** The air between the eye and what it sees, in linear light: close by, on the horizon, and what it gains looking into the sun. */
export const haze={
  hazeNear:{value:new THREE.Color(.21,.335,.47)},
  hazeFar:{value:new THREE.Color(.54,.66,.76)},
  hazeGlare:{value:new THREE.Color(.4,.26,.12)},
  /** Height of the eye, which the game keeps up to date. */
  hazeEye:{value:300}
}

/**
 * `veil` lays the air over a point `d` metres away in the direction `dir`. The haze lies in the valley and thins out with height, so
 * a range shows more clearly at its crest than at its foot, and takes more blue than red from what is behind it. `skyline` is what
 * the air alone looks like in the end: the sky takes that colour down on the horizon.
 */
export const hazeShader=/* glsl */`
  uniform vec3 hazeNear, hazeFar, hazeGlare;
  uniform float hazeEye;
  vec3 glare(vec3 dir,vec3 sun) { return hazeGlare*pow(max(0.,dot(dir,sun)),6.); }
  vec3 skyline(vec3 dir,vec3 sun) { return hazeFar+glare(dir,sun); }
  vec3 veil(vec3 rgb,vec3 dir,float d,vec3 sun) {
    float climb=dir.y*d/1400.;
    float thin=exp(-max(0.,hazeEye-200.)/1400.)*(abs(climb)<.02?1.-.5*climb:(1.-exp(-climb))/climb);
    float km=d*.001;
    // About 33% at 3 km, 65% at 10 km and 90% at 50 km: the line of sight to the far ranges leaves the haze of the valley.
    vec3 clear=exp(-thin*.17*km/(1.+km/22.)*vec3(.82,1.,1.22));
    vec3 air=mix(hazeNear,hazeFar,1.-exp(-km/25.))+glare(dir,sun);
    return mix(air,rgb,clear);
  }
`

/** 0 by day, 1 when lamps and windows are lit, in between at dusk and dawn. Every shader may ask for it by name. */
export const night=uniform<number>('notte')
night.value=0
