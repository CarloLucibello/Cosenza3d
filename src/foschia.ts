import * as THREE from 'three'
import { uniform } from './ricette.ts'

/** Unit vector towards the sun, or towards the moon at night. src/daylight.ts moves it with the hour. */
export const sunward=new THREE.Vector3()

/** The air between the eye and what it sees, in linear light: close by, on the horizon, and what it gains looking into the sun. */
export const haze={
  hazeNear:{value:new THREE.Color(.21,.335,.47)},
  hazeFar:{value:new THREE.Color(.54,.66,.76)},
  hazeGlare:{value:new THREE.Color(.4,.26,.12)}
}

/** `veil` lays the air over a point `d` metres away in the direction `dir`. */
export const hazeShader=/* glsl */`
  uniform vec3 hazeNear, hazeFar, hazeGlare;
  vec3 veil(vec3 rgb,vec3 dir,float d,vec3 sun) {
    float mist=1.-exp(-d*(.000125+.000000062*d));
    vec3 air=mix(hazeNear,hazeFar,smoothstep(1300.,5900.,d))+hazeGlare*pow(max(0.,dot(dir,sun)),6.);
    return mix(rgb,air,mist);
  }
`

/** 0 by day, 1 when lamps and windows are lit, in between at dusk and dawn. Every shader may ask for it by name. */
export const night=uniform<number>('notte')
night.value=0
