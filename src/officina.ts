import type { Task } from './officina.worker.ts'

export type Job={id:number, task:Task, input:unknown[]}
export type Result={id:number, output?:unknown, error?:string}

let worker:Worker|null|undefined, last=0
const waiting=new Map<number,{resolve:(v:unknown)=>void,here:()=>void}>()
function open() {
  if (typeof OffscreenCanvas!=='function' || !new OffscreenCanvas(1,1).getContext('2d')) return null
  const made=new Worker(new URL('./officina.worker.ts',import.meta.url),{type:'module'})
  made.onerror=()=>{
    worker=null
    for (const {here} of waiting.values()) here()
    waiting.clear()
  }
  made.onmessage=({data:{id,output,error}}:MessageEvent<Result>)=>{
    const job=waiting.get(id)
    waiting.delete(id)
    if (error) job?.here()
    else job?.resolve(output)
  }
  return made
}

/** Runs work on whole pictures in a worker, because it would hold up the page of a phone, or in the page where the worker cannot do it. */
export function work<A extends unknown[],R>(task:Task,run:(...input:A)=>R|Promise<R>,...input:A):Promise<R> {
  if (worker===undefined) worker=open()
  if (!worker) return Promise.resolve(run(...input))
  return new Promise<R>((resolve,reject)=>{
    const id=++last
    waiting.set(id,{resolve:v=>resolve(v as R),here:()=>{ new Promise<R>(done=>done(run(...input))).then(resolve,reject) }})
    worker!.postMessage({id,task,input} satisfies Job)
  })
}
