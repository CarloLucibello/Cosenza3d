import type { Index } from './formato.ts'

export const cityFormat=3
export const phoneManifest=`citta/telefono-v${cityFormat}.json`
export type CityFile={size:number, hash:string}
export type CityManifest={format:number, revision:number, id:string, index:string, files:Record<string,CityFile>}

export function cityFiles(name:string,index:Index) {
  return new Set([name,...Object.values(index.files),...index.blocks.map(block=>block.file),
    ...Object.values(index.orthophotos??{}),
    ...[index.regions?.collisions,index.regions?.trees,index.regions?.streets].flatMap(region=>Object.values(region?.files??{})),
    ...index.textures.flatMap(texture=>texture.file?[texture.file]:[])])
}

const cityIndex=/^citta\/indice-[0-9a-f]{14}\.json$/
const asset=/^(?:citta\/[\w-]+\.(?:bin|json|webp|ktx2)|data\/[\w-]+\.(?:bin|json|webp)|data\/telefono\/[\w-]+\.ktx2)$/
const fingerprint=/^[0-9a-z]{14}$/

export function isCityManifest(value:unknown):value is CityManifest {
  const manifest=value as Partial<CityManifest>|null
  if (!manifest || manifest.format!==cityFormat || !Number.isSafeInteger(manifest.revision) ||
      typeof manifest.id!=='string' || !fingerprint.test(manifest.id) ||
      typeof manifest.index!=='string' || !cityIndex.test(manifest.index) ||
      !manifest.files || !Object.hasOwn(manifest.files,manifest.index)) return false
  return Object.entries(manifest.files).every(([path,file])=>asset.test(path) && file &&
    typeof file.hash==='string' && fingerprint.test(file.hash) && Number.isSafeInteger(file.size) && file.size>0)
}
