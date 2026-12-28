import * as THREE from 'three'
import { transcoder, within } from '../loading.ts'
import type { Index, PageRecord } from './formato.ts'

export type PageSource={
  read:(file:string,received:(bytes:number)=>void)=>Promise<THREE.CompressedTexture>
  dispose:()=>void
}

/** Desktop detail only. No WASM download or workers until the first local page is needed. */
export function pageSource(renderer:THREE.WebGLRenderer,base:string):PageSource {
  let decoder:ReturnType<typeof transcoder>|undefined
  return {
    async read(file,received) {
      const support=await (decoder??=transcoder(renderer,new THREE.LoadingManager(),2))
      if (!support) throw new Error('Texture compresse non disponibili')
      const response=await fetch(base+file,{signal:AbortSignal.timeout(20000)})
      if (!response.ok) throw new Error('Dati mancanti · '+file)
      const buffer=await response.arrayBuffer()
      received(buffer.byteLength)
      return within(20000,support.decode(buffer))
    },
    dispose() {
      decoder?.then(support=>support?.loader.dispose())
      decoder=undefined
    },
  }
}

type Page={
  record:PageRecord
  users:{block:number,area:THREE.Box3,near:boolean}[]
  maps:(THREE.Material & {map:THREE.Texture})[]
  fallback:THREE.Texture
  distance:number
  reserve:number
  refs:number
  retry:number
  loading:boolean
  texture?:THREE.CompressedTexture
  bytes:number
}

// Allow for the largest compressed format, including the last levels smaller than a block.
export function pageBytes(width:number,height:number) {
  let total=0
  for (;;) {
    total+=Math.ceil(width/4)*Math.ceil(height/4)*16
    if (width===1 && height===1) return total
    width=Math.max(1,width>>1)
    height=Math.max(1,height>>1)
  }
}

/** Local colour maps. Geometry, shadows and the small version never wait for these. */
export class Pages {
  transferred=0
  bytes=0
  failures=0
  private pages:Page[]
  private wanted:Page[]=[]
  inFlight=0
  private source:PageSource
  private upload:(texture:THREE.Texture)=>void
  private limit:number

  constructor(index:Index,materials:THREE.Material[],source:PageSource,upload:(texture:THREE.Texture)=>void,limit=16*1024*1024) {
    this.source=source
    this.upload=upload
    this.limit=limit
    this.pages=(index.pages??[]).map(record=>{
      const maps=materials.filter((_,m)=>index.materials[m].maps.map===record.texture) as Page['maps']
      const users=record.users.map(({block,box})=>({block,area:new THREE.Box3().setFromArray(box),near:false}))
      return {record,users,maps,fallback:maps[0].map,reserve:pageBytes(record.width,record.height),
        distance:Infinity,refs:0,retry:0,loading:false,bytes:0}
    })
  }

  get pending() { return this.wanted.filter(page=>!page.bytes && !page.retry).length }
  get resident() { return this.wanted.filter(p=>p.bytes).map(p=>({file:p.record.file,refs:p.refs,bytes:p.bytes})) }

  update(eye:THREE.Vector3,here:(block:number)=>boolean) {
    const now=performance.now()
    const nearby:Page[]=[]
    for (const page of this.pages) {
      page.refs=0
      page.distance=Infinity
      for (const user of page.users) {
        const distance=user.area.distanceToPoint(eye)
        user.near=here(user.block) && distance<(user.near?240:160)
        if (!user.near) continue
        page.refs++
        page.distance=Math.min(page.distance,distance)
      }
      if (page.retry<=now) page.retry=0
      if (page.refs && !page.retry) nearby.push(page)
    }
    let left=this.limit
    const active=this.wanted.length
    this.wanted=nearby.sort((a,b)=>a.distance-b.distance).filter(page=>{
      if (page.reserve>left) return false
      left-=page.reserve
      return true
    })
    for (const page of this.pages) if (page.texture && !this.wanted.includes(page)) this.release(page)
    if (active && !this.wanted.length && !this.inFlight) this.source.dispose()
  }

  private release(page:Page) {
    if (page.bytes) for (const material of page.maps) material.map=page.fallback
    this.bytes-=page.bytes
    page.bytes=0
    page.texture?.dispose()
    page.texture=undefined
  }

  private failed(page:Page,error:unknown) {
    this.release(page)
    this.failures++
    page.retry=performance.now()+15000
    console.warn('Dettaglio non disponibile · '+page.record.file,error)
  }

  private async request(page:Page) {
    this.inFlight++
    page.loading=true
    const {file,width,height}=page.record
    try {
      const texture=await this.source.read(file,n=>{this.transferred+=n})
      page.texture=texture
      if (!this.wanted.includes(page)) this.release(page)
      else if (!texture.isCompressedTexture || texture.image.width!==width || texture.image.height!==height ||
        texture.mipmaps.length!==1+Math.floor(Math.log2(Math.max(width,height)))) throw new Error('Pagina KTX2 non valida')
    } catch (error) {
      this.failed(page,error)
    } finally {
      page.loading=false
      this.inFlight--
      if (!this.inFlight && !this.wanted.length) this.source.dispose()
    }
  }

  /** At most two decodes in flight and one upload per frame. A return during decoding reuses the same request. */
  frame() {
    for (const page of this.wanted) {
      if (this.inFlight>=2) break
      if (!page.loading && !page.texture && !page.retry) void this.request(page)
    }
    const ready=this.wanted.find(page=>page.texture && !page.bytes)
    if (!ready) return
    const texture=ready.texture!, {fallback}=ready
    try {
      const bytes=texture.mipmaps.reduce((total,mip)=>total+mip.data.byteLength,0)
      if (!bytes || bytes>ready.reserve) throw new Error('Formato della pagina troppo grande')
      texture.wrapS=fallback.wrapS
      texture.wrapT=fallback.wrapT
      texture.repeat.copy(fallback.repeat)
      texture.anisotropy=fallback.anisotropy
      texture.colorSpace=fallback.colorSpace
      this.upload(texture)
      texture.mipmaps=[]
      for (const material of ready.maps) material.map=texture
      this.bytes+=bytes
      ready.bytes=bytes
    } catch (error) {
      this.failed(ready,error)
    }
  }
}
