import type * as THREE from 'three'

export type Recipe=[name:string,...args:unknown[]][]

type Change=(material:THREE.Material,...args:unknown[])=>void
const patches=new Map<string,Change>()
const uniforms=new Map<string,{value:unknown}>()

/** The holder of a value shared by the shaders. Whoever has the value fills it in, before or after the shaders ask for it. */
export function uniform<T>(name:string) {
  if (!uniforms.has(name)) uniforms.set(name,{value:null})
  return uniforms.get(name) as {value:T}
}

/** The names under which the shaders ask for a value. */
export const uniformNames=(value:unknown)=>[...uniforms].filter(([,u])=>u.value===value).map(([name])=>name)
export const uniformValues=()=>[...uniforms.values()].map(u=>u.value)

/**
 * A change to the shader of a material, with a name. The material notes the names and the arguments of its changes: that is
 * how the build stores a material and the game makes it again. The arguments must survive JSON.
 */
export function patch<M extends THREE.Material,A extends unknown[]>(name:string,apply:(material:M,...args:A)=>void) {
  if (patches.has(name)) throw new Error('Ricetta già presente · '+name)
  patches.set(name,apply as unknown as Change)
  return <T extends M>(material:T,...args:A):T=>{
    (material.userData.recipe??=[] as Recipe).push([name,...args])
    apply(material,...args)
    return material
  }
}

export function cook<M extends THREE.Material>(material:M,recipe:Recipe):M {
  for (const [name,...args] of recipe) {
    const apply=patches.get(name)
    if (!apply) throw new Error('Ricetta sconosciuta · '+name)
    apply(material,...args)
  }
  material.userData.recipe=recipe
  return material
}

export const supportsRecipe=(recipe:Recipe)=>recipe.every(([name])=>patches.has(name))
