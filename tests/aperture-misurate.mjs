import { Scene } from 'three'
import { addBuildings } from '../src/buildings.ts'
import { leggiProspetti } from '../src/prospetto.ts'

const ring=[[0,0],[12,0],[12,8],[0,8]]
const b={id:'aperture-misurate',ring,h:13,source:'LiDAR',roof:[[0,0,133]],
  profile:{era:11,use:'residential',floors:3,wall:'#ddd3bc'}}
const patch={bayWidths:[3,3,3,3],rows:['WWWW','WWWW'],ground:'....',sill:0}
export const aperture=[
  {piano:1,campata:0,sinistra:1.04,destra:1.94,basso:125.6,alto:126.8,out:-.32},
  {piano:1,campata:1,sinistra:3.47,destra:5.12,basso:125.3,alto:127.1,out:-.48},
]

export function city(mobile,measurements,{height=12,rows=patch.rows,prospetto}={}) {
  const scene=new Scene()
  leggiProspetti({[b.id]:{0:prospetto??{...patch,rows,aperture:measurements}}})
  try { addBuildings(scene,[{...b,h:height,roof:[[0,0,120+height]]}],()=>120,mobile) }
  finally { leggiProspetti(undefined) }
  return scene
}

