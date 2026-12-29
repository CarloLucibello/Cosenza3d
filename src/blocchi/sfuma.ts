import * as THREE from 'three'

/** The two models partition the same screen pattern, including when their silhouettes differ. */
export function faded(base:THREE.Material) {
  const material=base.clone(), band=new THREE.Vector2()
  material.customProgramCacheKey=()=>base.customProgramCacheKey()+'-fade'
  material.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile.call(material,shader,renderer)
    shader.uniforms.lodBand={value:band}
    // Stagger cars and fittings within a batch. All versions of an instance have the same origin.
    const phase=shader.instancing?'varying float vLodPhase;\n':''
    if (shader.instancing) shader.vertexShader=phase+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vLodPhase=fract(dot(instanceMatrix[3].xz,vec2(.371,.213)));
    `)
    shader.fragmentShader=phase+'uniform vec2 lodBand;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      float rank=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
      ${shader.instancing?'rank=mix(rank,vLodPhase,.4);':''}
      if (rank<lodBand.x || rank>=lodBand.y) discard;
    `)
  }
  return {material,band}
}

/** One uniform per simultaneous transition, reused across frames and blocks. */
export class Fades {
  private pools=new Map<THREE.Material,{list:ReturnType<typeof faded>[],used:number}>()

  begin() {
    for (const pool of this.pools.values()) pool.used=0
  }

  take(base:THREE.Material,low:number,high:number) {
    if (!this.pools.has(base)) this.pools.set(base,{list:[],used:0})
    const pool=this.pools.get(base)!
    const {material,band}=pool.list[pool.used++]??=faded(base)
    band.set(low,high)
    if ('map' in base && 'map' in material) material.map=base.map
    return material
  }
}
