import extensionData from './estensioni.json' with {type:'json'}

// An area with `parts` is the union of its parts: x, z, width and depth are then its bounding box.
export type Area = { x:number, z:number, width:number, depth:number, parts?:Area[] }
type Bounds=[number,number,number,number]
type Orientation={heading:number,pitch:number}
type Departure={nome:string,x:number,z:number,pose?:Orientation & {x:number,y:number,z:number},walk?:Orientation}
type Extension={id:string,nome:string,riquadro:Bounds,volo:Bounds[],luoghi:Departure[]}

const rectangle=([west,north,east,south]:Bounds):Area=>({x:(west+east)/2,z:(north+south)/2,width:east-west,depth:south-north})
function union(parts:Area[]):Area {
  const west=Math.min(...parts.map(p=>p.x-p.width/2)), east=Math.max(...parts.map(p=>p.x+p.width/2))
  const north=Math.min(...parts.map(p=>p.z-p.depth/2)), south=Math.max(...parts.map(p=>p.z+p.depth/2))
  return {...rectangle([west,north,east,south]),parts}
}

export const extensions=(extensionData as Extension[]).map(({id,nome,riquadro,volo,luoghi})=>({
  id,nome,tile:rectangle(riquadro),area:union(volo.map(rectangle)),luoghi
}))
export const oldTown:Area={x:0,z:0,width:1000,depth:1000}
export const corso:Area={x:-375,z:-975,width:750,depth:1050}
export const center:Area={x:-125,z:-500,width:1250,depth:2000,parts:[oldTown,corso]}
export const west:Area={x:-1980,z:-2190,width:2280,depth:1140}
/** Torre Alta, the north of the courts district and Vaglio Lise. */
export const north:Area={x:-750,z:-3530,width:2500,depth:1540}
/** The cemetery, Casali and the left bank of the Crati upstream of the old town. */
export const east:Area={x:950,z:-300,width:900,depth:1600}
/** Rende from Commenda to Villaggio Europa, between the motorway and the Crati. */
export const rende:Area={x:-1150,z:-5500,width:2500,depth:2400}
/** The first area of the game, up to z = -2760: the grid of the 56 original sectors of the atlas follows it. */
export const south:Area={x:-1310,z:-1130,width:3620,depth:3260}
const originalParts=[south,north,east,rende]
export const originalCity=union(originalParts)
export const city=union([...originalParts,...extensions.flatMap(e=>e.area.parts!)])
export const oldTownTile:Area={...oldTown,width:1500,depth:1500}
export const corsoTile:Area={x:-375,z:-1095,width:1230,depth:1290}
export const centerTile:Area={x:-120,z:-495,width:1740,depth:2490,parts:[oldTownTile,corsoTile]}
export const westTile:Area={x:-1980,z:-2220,width:2880,depth:1800}
export const linkTile:Area={x:-1335,z:-1185,width:4170,depth:3870}
export const northTile:Area={x:-775,z:-3610,width:3050,depth:2100}
export const eastTile:Area={x:1050,z:-330,width:1260,depth:2100}
export const rendeTile:Area={x:-1175,z:-5560,width:3050,depth:3000}
/** Fixed coverage of the ground-class raster. */
const originalTiles=[linkTile,northTile,eastTile,rendeTile]
export const classTile=union(originalTiles)
/** Coverage of the 5 m terrain sheets. */
export const cityTile=union([...originalTiles,...extensions.map(e=>e.tile)])
/** The ground at 30 m around the city, in data/valley.bin and data/valley.webp. */
export const valleyTile:Area={x:0,z:-2250,width:12000,depth:16500}
/** Which of the four slices around the city a point is in: what lies beyond the sheets is all around, and most of it is out of view. */
export const slice=(x:number,z:number)=>Math.floor((Math.atan2(z-originalCity.z,x-originalCity.x)/(2*Math.PI)+.5)*4)%4

/** Distance from the edge, positive inside. */
export function inset(area:Area,x:number,z:number):number {
  if (!area.parts) return Math.min(area.width/2-Math.abs(x-area.x),area.depth/2-Math.abs(z-area.z))
  let best=-Infinity
  for (const part of area.parts) best=Math.max(best,inset(part,x,z))
  return best
}
export function contains(area:Area,x:number,z:number,margin=0) {
  return inset(area,x,z)>=-margin
}
