import * as THREE from 'three'
import { corsoTile, eastTile, extensions, linkTile, northTile, oldTownTile, rendeTile, type Area } from '../areas.ts'
import { loadTexture, photos, upload } from '../loading.ts'
import { uniform } from '../ricette.ts'

export type Point={x:number,z:number}
const plan={city:oldTownTile,corso:corsoTile,collegamento:linkTile,est:eastTile,nord:northTile,rende:rendeTile}

function distance({x,z}:Point,tile:Area) {
  return Math.hypot(Math.max(0,Math.abs(x-tile.x)-tile.width/2),Math.max(0,Math.abs(z-tile.z)-tile.depth/2))
}

export function orthophotos(renderer:THREE.WebGLRenderer,assets:THREE.LoadingManager,mobile:boolean,
  locate:(file:string)=>string,blockUrl:(file:string)=>string,previews:Record<string,string>|undefined,check:boolean) {
  const sheets=photos(renderer,assets,mobile,locate)
  let reading=0
  const read=async <T>(load:()=>Promise<T>)=>{
    reading++
    try { return await load() }
    finally { if (!--reading) sheets.dispose() }
  }
  const fine=(name:string,low=false)=>sheets.load(name,name!=='sky',low)
  const sky=read(()=>fine('sky')).then(texture=>{
    texture.colorSpace=THREE.SRGBColorSpace
    texture.wrapS=THREE.RepeatWrapping
    return texture
  })
  sky.catch(()=>{})
  const maps=new Map<string,THREE.Texture>()
  const pending=new Map<string,Promise<void>>(), detail=new Set<string>(), retry=new Map<string,number>()
  const reach=mobile?1050:1400
  let materials:THREE.Material[]=[]
  const set=(name:string,texture:THREE.Texture)=>{
    texture.colorSpace=THREE.SRGBColorSpace
    texture.anisotropy=name==='valley' && !mobile?16:4
    const previous=maps.get(name)
    maps.set(name,texture)
    uniform(name).value=texture
    return previous
  }

  async function first(points:Point[]) {
    await read(async ()=>{
      await Promise.all([...Object.entries(plan),['valley',null] as const].map(async ([name,tile])=>{
        const preview=previews?.[name]
        const reduced=preview && tile && !check && !points.some(p=>distance(p,tile)<reach)
        const valley=name==='valley' && !mobile && !check
        const small=()=>loadTexture(blockUrl(preview!),assets)
        const full=()=>fine(name,valley).then(texture=>{
          if (!valley) detail.add(name)
          return texture
        })
        const texture=reduced?await small().catch(full):await full().catch(error=>{
          if (!preview || check) throw error
          return small()
        })
        set(name,texture)
      }))
      return sky
    })
  }

  function upgrade(name:string) {
    if (detail.has(name) || performance.now()<(retry.get(name)??0)) return
    const existing=pending.get(name)
    if (existing) return existing
    const result=read(()=>fine(name)).then(async texture=>{
      texture.colorSpace=THREE.SRGBColorSpace
      texture.anisotropy=name==='valley'?16:4
      await upload(renderer,[texture])
      const previous=set(name,texture)
      for (const mat of materials as THREE.MeshLambertMaterial[]) if (mat.map===previous) mat.map=texture
      for (const id of ['ovest',...extensions.map(area=>area.id)]) {
        const slot=uniform<THREE.Texture>(id)
        if (slot.value===previous) slot.value=texture
      }
      previous?.dispose()
      detail.add(name)
    }).catch(error=>{
      retry.set(name,performance.now()+8000)
      console.warn('Ortofoto non disponibile · '+name,error)
    }).finally(()=>pending.delete(name))
    pending.set(name,result)
    return result
  }

  return {
    maps,sky,first,
    materials(value:THREE.Material[]) { materials=value },
    update(points:Point[]) {
      for (const [name,tile] of Object.entries(plan)) {
        if (pending.size>=2) break
        if (points.some(p=>distance(p,tile)<reach)) void upgrade(name)
      }
      if (!mobile && pending.size<2) void upgrade('valley')
    },
    horizon:()=>read(async ()=>{
      const result=await Promise.all([fine('orizzonte'),fine('orizzonte-rilievo')])
      return result
    }),
    district: (name:string)=>read(()=>fine(name)),
  }
}
