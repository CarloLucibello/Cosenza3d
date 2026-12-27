/**
 * Compact form of the arrays of a block, made for gzip: elements that repeat become references to the list of the different ones,
 * numbers become differences from the one before, and the bytes of equal weight are stored side by side.
 */
export type Kind='index'|'float'|'long'|'short'|'byte'

const zig=(d:number)=>(d<<1)^(d>>31), zag=(z:number)=>(z>>>1)^-(z&1)

/** Fractions that floats keep: 1/8192, as many as the largest atlas needs. Others are stored as they are. */
const fraction=8192

function planes(values:Int32Array,channels:number,width:number) {
  const count=values.length/channels, out=new Uint8Array(values.length*width), spare=32-8*width
  for (let c=0,at=0;c<channels;c++) {
    const codes=new Uint32Array(count)
    for (let i=0,before=0;i<count;i++) { const v=values[i*channels+c]; codes[i]=zig(v-before<<spare>>spare); before=v }
    for (let b=0;b<width;b++) for (let i=0;i<count;i++) out[at++]=codes[i]>>>8*b
  }
  return out
}
function flat(bytes:Uint8Array,count:number,channels:number,width:number) {
  const values=new Int32Array(count*channels)
  for (let c=0,at=0;c<channels;c++,at+=width*count) {
    for (let i=0,before=0;i<count;i++) {
      let code=0
      for (let b=0;b<width;b++) code|=bytes[at+b*count+i]<<8*b
      values[i*channels+c]=before=before+zag(code)|0
    }
  }
  return values
}

/** For each element, the first one equal to it. */
export function firstEqual(values:Int32Array|Uint32Array,channels:number) {
  const count=values.length/channels, first=new Uint32Array(count), size=2**Math.ceil(Math.log2(2*count+2)), table=new Int32Array(size).fill(-1)
  for (let i=0;i<count;i++) {
    let hash=0
    for (let c=0;c<channels;c++) hash=Math.imul(hash^values[i*channels+c],0x9e3779b1)^hash>>>15
    for (let slot=(hash^hash>>>13)&size-1;;slot=slot+1&size-1) {
      const other=table[slot]
      if (other<0) { table[slot]=first[i]=i; break }
      let c=0
      while (c<channels && values[other*channels+c]===values[i*channels+c]) c++
      if (c===channels) { first[i]=other; break }
    }
  }
  return first
}

/** How `channels` numbers for each element are stored: bytes for each, and whether floats are whole multiples of the fraction. */
function numbers(array:ArrayLike<number>,kind:Kind) {
  if (kind!=='float') return {values:Int32Array.from(array),width:kind==='byte'?1:kind==='short'?2:4,mode:0}
  let whole=true
  for (let i=0;i<array.length && whole;i++) whole=Number.isInteger(array[i]*fraction) && Math.abs(array[i])<2**17
  return whole?{values:Int32Array.from(array,v=>v*fraction),width:4,mode:0}:{values:new Int32Array(Float32Array.from(array).buffer),width:4,mode:1}
}

/**
 * Array of `channels` numbers for each element. For the indices `starts` says where each list begins, in order. Differences of a byte or of 16 bits wrap around, so they never need more room.
 */
export function encode(array:ArrayLike<number>,channels:number,kind:Kind,starts:number[]=[]):Uint8Array {
  const count=array.length/channels
  if (kind==='index') {
    // Vertices are numbered in order of first use: zero says "the next new one".
    const codes=new Uint32Array(count), wide=count && (array as Uint32Array).reduce((m,v)=>Math.max(m,v),0)>65535?4:2
    for (let i=0,next=0,s=0;i<count;i++) {
      if (starts[s]===i) { next=0; s++ }
      codes[i]=next-array[i]
      if (array[i]>=next) next=array[i]+1
    }
    const out=new Uint8Array(1+count*wide)
    out[0]=wide
    for (let b=0,at=1;b<wide;b++) for (let i=0;i<count;i++) out[at++]=codes[i]>>>8*b
    return out
  }
  const {values,width,mode}=numbers(array,kind), first=firstEqual(values,channels), rank=new Uint32Array(count), refs=new Uint32Array(count)
  let unique=0
  for (let i=0;i<count;i++) if (first[i]===i) rank[i]=unique++
    else refs[i]=unique-rank[first[i]]
  const fresh=new Int32Array(unique*channels)
  for (let i=0;i<count;i++) if (first[i]===i) fresh.set(values.subarray(i*channels,(i+1)*channels),rank[i]*channels)
  const reach=refs.reduce((m,v)=>Math.max(m,v),0)>65535?4:2, body=planes(fresh,channels,width)
  const out=new Uint8Array(8+reach*count+body.length)
  new DataView(out.buffer).setUint32(0,unique,true)
  out[4]=reach; out[5]=mode; out[6]=width
  for (let b=0,at=8;b<reach;b++) for (let i=0;i<count;i++) out[at++]=refs[i]>>>8*b
  out.set(body,8+reach*count)
  return out
}

/** Reads what encode() wrote into `out`, which may hold more channels than were stored (`stride` numbers for each element). */
export function decode(bytes:Uint8Array,count:number,channels:number,kind:Kind,out:{[n:number]:number,length:number},starts:number[]=[]) {
  if (kind==='index') {
    const wide=bytes[0]
    for (let i=0,next=0,s=0;i<count;i++) {
      let code=0
      for (let b=0;b<wide;b++) code|=bytes[1+b*count+i]<<8*b
      if (starts[s]===i) { next=0; s++ }
      const v=wide===2?next-code&65535:next-code
      out[i]=v
      if (v>=next) next=v+1
    }
    return out
  }
  const unique=new DataView(bytes.buffer,bytes.byteOffset).getUint32(0,true), [reach,mode,width]=bytes.subarray(4,7)
  const values=flat(bytes.subarray(8+reach*count),unique,channels,width), source:ArrayLike<number>=mode?new Float32Array(values.buffer):values
  const scale=kind==='float' && !mode?1/fraction:1
  for (let i=0,next=0;i<count;i++) {
    let back=0
    for (let b=0;b<reach;b++) back|=bytes[8+b*count+i]<<8*b
    const from=channels*(back?next-back:next++)
    for (let c=0;c<channels;c++) out[i*channels+c]=source[from+c]*scale
  }
  return out
}
