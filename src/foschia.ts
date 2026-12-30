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
/** The shares of windows and of shops with the light on. */
export const awake=uniform<THREE.Vector2>('luci-accese')
awake.value=new THREE.Vector2()
/** What is left of the light of a clear sky, 1 by day: for the reflections of the panorama and the colours that no lamp lights. */
export const skylight=uniform<THREE.Color>('cielo-luce')
skylight.value=new THREE.Color(1,1,1)
