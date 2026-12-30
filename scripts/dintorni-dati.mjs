// Reads public/data/dintorni.bin, written by scripts/dintorni.py: what stands between the sheets of the city and the edge of the valley.
import { gunzipSync } from 'node:zlib'

/**
 * `houses`: the rectangles that make each house, as {x, z, width, depth, angle, height}, with its roof kind (0 flat, 1 hipped, 2 gabled) and the
 * sRGB bytes of the roof. `trees`: [x, z, height, crown radius, kind]. `lanes`: roads and railways, see src/stradeLontane.ts.
 */
export function readSurroundings(file) {
  const bytes=gunzipSync(file)
  if (bytes.toString('latin1',0,4)!=='DIN2') throw new Error('dintorni.bin non valido')
  const [rows,n,roads,points]=[4,8,12,16].map(o=>bytes.readUInt32LE(o))
  let at=20
  const column=(count,size,read)=>{ const from=at; at+=count*size; return i=>read(from+i*size) }
  const byte=count=>column(count,1,o=>bytes[o]), short=count=>column(count,2,o=>bytes.readUInt16LE(o))
  // The differences wrap around like the 16-bit numbers they are.
  const running=(count,step)=>{ const next=column(count,2,o=>bytes.readInt16LE(o)); let sum=0; return i=>(sum=(sum+next(i))<<16>>16)*step }
  const x=running(rows,.25), z=running(rows,.5), width=short(rows), depth=short(rows), angle=short(rows), height=byte(rows), kind=byte(rows)
  const [red,green,blue]=[byte(rows),byte(rows),byte(rows)], houses=[]
  for (let i=0;i<rows;i++) {
    const part={x:x(i),z:z(i),width:width(i)*.1,depth:depth(i)*.1,angle:angle(i)*Math.PI/1024,height:height(i)*.25}
    if (kind(i)&128) houses.push({parts:[part],roof:kind(i)&3,colour:[red(i),green(i),blue(i)]})
    else houses.at(-1).parts.push(part)
  }
  const tx=running(n,.25), tz=running(n,.5), tall=byte(n), radius=byte(n), sort=byte(n)
  const trees=Array.from({length:n},(_,i)=>[tx(i),tz(i),tall(i)*.1,radius(i)*.05,sort(i)])
  const style=byte(roads), wide=byte(roads), length=short(roads), px=running(points,.26), pz=running(points,.26)
  let next=0
  const lanes=Array.from({length:roads},(_,i)=>({kind:style(i),width:Math.round(wide(i))/10,path:Array.from({length:length(i)},()=>[px(next),pz(next++)-2250])}))
  return {houses,trees,lanes}
}
