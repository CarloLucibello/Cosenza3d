import { beginnings, unpack, type BlockHeader } from './formato.ts'

/** With `plain` the reply is the content of the file, not decoded. */
export type Request={id:number, url:string, plain?:true}
export type Reply={id:number, content?:ReturnType<typeof unpack>|Uint8Array, bytes?:number, error?:string}

// A line that stays silent this long has dropped: a slow one keeps bringing something.
const patience=20000

/** Downloads a file and unzips it. Gives up when nothing arrives for a while, so that whoever waits can ask again. */
async function download(url:string) {
  const stop=new AbortController()
  let bytes=0, timer=setTimeout(()=>stop.abort(),patience)
  try {
    const response=await fetch(url,{signal:stop.signal})
    if (!response.ok) throw new Error('Dati mancanti')
    const parts:Uint8Array<ArrayBuffer>[]=[], stream=response.body!.getReader()
    for (;;) {
      const {done,value}=await stream.read()
      if (done) break
      clearTimeout(timer)
      timer=setTimeout(()=>stop.abort(),patience)
      parts.push(value)
      bytes+=value.length
    }
    const packed=new Blob(parts)
    if (typeof DecompressionStream==='function') return {bytes,file:new Uint8Array(await new Response(packed.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
    const {gunzipSync}=await import('fflate')
    return {bytes,file:gunzipSync(new Uint8Array(await packed.arrayBuffer()))}
  } finally { clearTimeout(timer) }
}

// Runs in a worker: downloads and decodes the files of the city without holding up the page.
self.onmessage=async ({data:{id,url,plain}}:MessageEvent<Request>)=>{
  const answer=(reply:Reply,moved:ArrayBuffer[]=[])=>(self as unknown as Worker).postMessage(reply,moved)
  try {
    const {file,bytes}=await download(url)
    if (plain) return answer({id,content:file,bytes},[file.buffer as ArrayBuffer])
    const content=unpack<object>(file,(header,stream)=>beginnings(header as BlockHeader,stream))
    answer({id,content,bytes},Object.values(content.streams).map(s=>s.buffer as ArrayBuffer))
  } catch (error) {
    answer({id,error:url.replace(/.*\//,'')+' · '+(error instanceof Error?error.message:error)})
  }
}
