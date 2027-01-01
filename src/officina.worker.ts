import { skyTexels } from './cielo.ts'
import { classBytes, packedClasses } from './erba.ts'
import { leafLevels } from './foglie.ts'
import type { Job, Result } from './officina.ts'

const tasks={foglie:leafLevels,classi:packedClasses,griglia:classBytes,cielo:skyTexels}
export type Task=keyof typeof tasks

self.onmessage=async ({data:{id,task,input}}:MessageEvent<Job>)=>{
  const answer=(reply:Result)=>(self as unknown as Worker).postMessage(reply)
  try { answer({id,output:await (tasks[task] as (...a:unknown[])=>unknown)(...input)}) }
  catch (error) { answer({id,error:String(error)}) }
}
