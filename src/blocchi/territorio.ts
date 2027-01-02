import { openRelief, openSolids } from './collisioni.ts'
import type { Index, Unpacked } from './formato.ts'
import type { reader } from './leggi.ts'
import { Sectors } from './settori.ts'
import { layStreetSector, streetTables, type StreetHeader } from './strade.ts'
import { layStreets } from '../roadShader.ts'
import { layLanes } from '../stradeLontane.ts'

type Arrived=(x:number,z:number,side:number)=>void

function visualLoad(pending:Promise<void>|undefined,label:string,check:boolean) {
  return check?pending:pending?.catch(error=>console.warn(label+' · '+error.message))
}

export function collisionStream(bytes:Uint8Array,index:Index,read:ReturnType<typeof reader>['plain'],arrived:Arrived) {
  const region=index.regions?.collisions
  if (!region) {
    const solids=openSolids(bytes)
    solids.prepare()
    return {...solids,available:()=>true,readyAt:()=>true,
      prepareAt:async (_x:number,_z:number,_radius:number)=>{},approach:(_x:number,_z:number)=>{}}
  }
  const relief=openRelief(bytes)
  const tiles=new Sectors(region,async (file,x,z)=>{
    const local=relief.open(await read(file),[x,z,region.side])
    local.prepare()
    arrived(x,z,region.side)
    return local
  })
  return {
    floor:relief.floor,
    obstacle:(x:number,z:number)=>tiles.at(x,z)?.obstacle(x,z)??-Infinity,
    footway:(x:number,z:number)=>tiles.at(x,z)?.footway(x,z)??-Infinity,
    available:(x:number,z:number)=>tiles.has(x,z),
    readyAt:(x:number,z:number,radius:number)=>tiles.ready(x,z,radius),
    prepareAt:(x:number,z:number,radius:number)=>tiles.require(x,z,radius),
    approach:(x:number,z:number)=>tiles.update(x,z,165),
  }
}

export function streetStream(streets:Unpacked<StreetHeader>,index:Index,read:ReturnType<typeof reader>['read'],check:boolean,arrived:Arrived) {
  const tables=streetTables(streets), changed=layStreets(tables)
  layLanes(streets.header.lanes,streets.streams['long:8'])
  const region=index.regions?.streets
  const tiles=region && new Sectors(region,async (file,x,z)=>{
    layStreetSector(tables,await read(file))
    changed()
    arrived(x,z,region.side)
  })
  return {
    tables,
    prime:(x:number,z:number)=>visualLoad(tiles?.require(x,z,620),'Strade della zona',check),
    update:(x:number,z:number)=>tiles?.update(x,z,740),
  }
}

export function treeStream(index:Index,read:ReturnType<typeof reader>['read'],mobile:boolean,check:boolean) {
  const region=index.regions?.trees, reach=mobile?1500:1900
  const tiles=region && new Sectors(region,async file=>(await read(file)).streams['float:40'] as Float32Array)
  let original:Float32Array|undefined
  return {
    count:index.regions?.treeCount,
    origin:region?.origin,
    async prime(x:number,z:number) {
      if (tiles) {
        await visualLoad(tiles.require(x,z,reach),'Alberi della zona',check)
      } else {
        original??=(await read(index.files.piante)).streams['float:40'] as Float32Array
      }
    },
    update:(x:number,z:number)=>tiles?.update(x,z,reach+180,reach+430),
    get changed() { return tiles?.changed??false },
    source() {
      if (!tiles) return original!
      const parts=[...tiles.values()]
      const trees=new Float32Array(parts.reduce((sum,part)=>sum+part.length,0))
      let offset=0
      for (const part of parts) {
        trees.set(part,offset)
        offset+=part.length
      }
      tiles.changed=false
      return trees
    },
  }
}
