import { cell, columns, marginStep, north, roadKindBits, rows, unloadedRoad, west } from '../roadShader.ts'
import { pack, type Unpacked } from './formato.ts'
import type { Region } from './settore.ts'
import type { LaneHeader } from '../stradeLontane.ts'

export type StreetHeader=LaneHeader & {offsetSize?:number, dataSize?:number}
type Tables={offsets:Float32Array<ArrayBuffer>,segments:Float32Array<ArrayBuffer>}

function runs(data:Float32Array,ranges:number[]) {
  const result=new Float32Array(ranges.reduce((len,n,i)=>len+(i%2?n:0),0))
  let to=0
  for (let i=0;i<ranges.length;i+=2) {
    const [start,count]=[ranges[i],ranges[i+1]]
    result.set(data.subarray(start,start+count),to)
    to+=count
  }
  return result
}

/** References to road, verge and paving records keep their addresses in the shader tables. */
export function cutStreets({offsets,segments}:Tables) {
  const cells=32, region:Region={side:cells*cell,origin:[west,north],files:{}}
  const tiles=new Map<string,Uint8Array>()
  for (let row=0;row<rows;row+=cells) for (let col=0;col<columns;col+=cells) {
    const index:number[]=[], records=new Map<number,number>()
    for (let j=row;j<Math.min(row+cells,rows);j++) {
      const from=offsets[j*columns+col], to=offsets[j*columns+Math.min(col+cells,columns)]
      if (from===to) continue
      index.push(from,to-from)
      for (let i=from;i<to;i++) {
        const address=offsets[i], start=4*(address<0?-1-address:address)
        if (records.has(start)) continue
        if (address<0) records.set(start,8+4*segments[start+4])
        else {
          records.set(start,8)
          const profile=segments[start+6]>>roadKindBits
          if (profile>=16) records.set(profile-16,1+Math.ceil(segments[start+4]/marginStep))
        }
      }
    }
    if (!index.length) continue
    const ranges:number[]=[]
    for (const [start,length] of [...records].sort(([a],[b])=>a-b)) {
      const last=ranges.length-2
      if (last>=0 && ranges[last]+ranges[last+1]>=start) {
        ranges[last+1]=Math.max(ranges[last+1],start+length-ranges[last])
      } else ranges.push(start,length)
    }
    tiles.set([col/cells,row/cells].join(),pack({},new Map([
      ['float:8',{numbers:index}],['long:4',{numbers:runs(offsets,index)}],
      ['long:8',{numbers:ranges}],['float:4',{numbers:runs(segments,ranges)}],
    ])))
  }
  return {region,tiles,starts:offsets.subarray(0,rows*columns+1)}
}

export function streetTables({header,streams}:Unpacked<StreetHeader>) {
  const {offsetSize,dataSize}=header
  if (!offsetSize || !dataSize) return {
    offsets:Float32Array.from(streams['long:4']),
    segments:streams['float:32'] as Float32Array<ArrayBuffer>,
  }
  const offsets=new Float32Array(offsetSize), segments=new Float32Array(dataSize)
  offsets.fill(unloadedRoad)
  offsets.set(streams['long:4'])
  return {offsets,segments}
}

export function layStreetSector({offsets,segments}:Tables,{streams}:Unpacked<object>) {
  function apply(target:Float32Array,ranges:ArrayLike<number>,words:Float32Array|Int32Array) {
    let from=0
    for (let i=0;i<ranges.length;i+=2) {
      const [start,length]=[ranges[i],ranges[i+1]]
      target.set(words.subarray(from,from+length),start)
      from+=length
    }
  }
  apply(segments,streams['long:8'],streams['float:4'] as Float32Array)
  apply(offsets,streams['float:8'],streams['long:4'] as Int32Array)
}
