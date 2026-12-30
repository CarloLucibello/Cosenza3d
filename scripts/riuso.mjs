// Keeps on disk what is slow to compute and depends only on its input: encoded textures, compressed blocks.
// All the worktrees of the repository share one folder. SENZA_RIUSO=1 computes everything again, RIUSO=<folder> uses another one.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deserialize, serialize } from 'node:v8'

const root=fileURLToPath(new URL('..',import.meta.url))
const day=864e5, limit=3e9

/** The checkout that owns the repository: in a worktree `.git` is a file that points into it. */
function owner() {
  const git=join(root,'.git')
  if (!existsSync(git) || statSync(git).isDirectory()) return root
  const [,folder]=/^gitdir: (.+?)\/worktrees\/[^/]+\s*$/.exec(readFileSync(git,'utf8'))??[]
  return folder && existsSync(folder)?dirname(folder):root
}
export const store=()=>resolve(process.env.RIUSO||join(owner(),'.cache/riuso'))

/** The version of a package, to put in a key. */
export const version=name=>`${name}@${JSON.parse(readFileSync(`${root}node_modules/${name}/package.json`,'utf8')).version}`
/** The text of the code that computes something, to put in a key: a change of the code asks for new results. */
export const code=(...paths)=>paths.map(path=>readFileSync(root+path,'utf8')).join('\0')
const machine=[process.platform,process.arch,process.versions.modules].join(' ')

let made=0, found=0
export const counts=()=>({made,found})

/** Where the result for `parts` (texts and bytes) is kept. */
function place(kind,parts) {
  const hash=createHash('sha256').update(machine)
  for (const part of parts) {
    const bytes=typeof part==='string'?Buffer.from(part):part
    hash.update(`\0${bytes.byteLength}\0`).update(bytes)
  }
  const name=hash.digest('hex').slice(0,40)
  return join(store(),kind,name.slice(0,2),name)
}

function read(path) {
  try {
    const value=deserialize(readFileSync(path)), now=Date.now()
    if (statSync(path).mtimeMs<now-day) utimesSync(path,now/1000,now/1000)
    found++
    return value
  } catch { return undefined }
}

// Renaming is atomic: another build sees the whole file or none.
function write(path,value) {
  mkdirSync(dirname(path),{recursive:true})
  const draft=`${path}.${process.pid}-${made++}`
  writeFileSync(draft,serialize(value))
  renameSync(draft,path)
  return value
}

const off=()=>Boolean(process.env.SENZA_RIUSO)
export function reuse(kind,parts,make) {
  if (off()) return make()
  const path=place(kind,parts)
  return read(path)??write(path,make())
}
export async function reuseLater(kind,parts,make) {
  if (off()) return make()
  const path=place(kind,parts)
  return read(path)??write(path,await make())
}

/** Removes what was not used for a month, then the least recent beyond 3 GB. */
export function prune(now=Date.now(),most=limit) {
  if (off() || !existsSync(store())) return
  const files=readdirSync(store(),{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).flatMap(e=>{
    const path=join(e.parentPath,e.name)
    try { const {mtimeMs,size}=statSync(path); return [{path,time:mtimeMs,size}] } catch { return [] }
  }).sort((a,b)=>b.time-a.time)
  let total=0
  for (const {path,time,size} of files) if ((total+=size)>most || time<now-30*day) rmSync(path,{force:true})
}
