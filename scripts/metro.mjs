// The fixed views on which every layer of the city is judged: 40 random poses and 24 photographs, listed in docs/strati/metro.json.
// Usage: node --experimental-strip-types scripts/metro.mjs cattura <folder> [viste|coppie] [id ...]      DIST=<build> for another build
//        node --experimental-strip-types scripts/metro.mjs cieca <folder> <before> <after> [identical pairs] [seed]
//        node --experimental-strip-types scripts/metro.mjs facciate
//        node --experimental-strip-types scripts/metro.mjs esito <folder>
// `cieca` writes folder/pubbliche, with images named A and B at random, and folder/chiave.json, which the judges must not see.
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { random } from '../src/geo.ts'
import { leggiCoppie } from './confronti.mjs'

const metro=JSON.parse(await readFile(new URL('../docs/strati/metro.json',import.meta.url),'utf8'))

/** The cases of a blind trial in random order: which build is A, and `identical` cases where A and B are the same image. */
export function sorteggia(ids,seme,identical=0) {
  if (!Number.isSafeInteger(seme) || !Number.isInteger(identical) || identical<0 || identical>ids.length) throw new Error('Seme o numero di controlli non valido')
  const rand=random(seme), order=ids.map(id=>({id,k:rand()})).sort((a,b)=>a.k-b.k).map(({id})=>id)
  const cases=order.map(id=>({id,A:rand()<.5?'prima':'dopo'})).map(c=>({...c,B:c.A==='prima'?'dopo':'prima'}))
  for (const id of order.slice(0,identical)) cases.splice(Math.floor(rand()*(cases.length+1)),0,{id,A:'prima',B:'prima'})
  return cases.map((c,i)=>({caso:String(i+1).padStart(2,'0'),...c}))
}

async function cattura(folder,which,ids) {
  const { captureViews }=await import('./views.mjs')
  const chosen=id=>!ids.length || ids.includes(id)
  if (which!=='coppie') await captureViews(folder,metro.viste.filter(v=>chosen(v.id)).map(v=>[v.id,v.posa]))
  if (which!=='viste') {
    const pairs=leggiCoppie().filter(c=>metro.coppie.includes(c.id) && chosen(c.id))
    if (pairs.length) await captureViews(folder,pairs.map(({id,camera,scatto})=>[id,{...camera,scatto}]),{photographic:true})
  }
}

async function cieca(folder,before,after,identical,seed) {
  const ids=[...metro.viste.map(v=>v.id),...metro.coppie].filter(id=>existsSync(join(before,id+'.jpg')) && existsSync(join(after,id+'.jpg')))
  if (!ids.length) throw new Error('Nessuna vista comune alle due cartelle')
  if (existsSync(folder) && readdirSync(folder).some(f=>/^voti-.*\.json$/.test(f))) throw new Error('Ci sono già voti per questa prova. Usa una nuova cartella.')
  const cases=sorteggia(ids,seed,identical), photos=new Map(leggiCoppie().map(c=>[c.id,c.foto])), out=join(folder,'pubbliche')
  await rm(out,{recursive:true,force:true})
  await mkdir(out,{recursive:true})
  const cached='.cache/riferimenti', files=existsSync(cached)?readdirSync(cached,{recursive:true}).map(String):[]
  for (const {caso,id,A,B} of cases) {
    for (const [letter,build] of [['A',A],['B',B]]) await copyFile(join(build==='prima'?before:after,id+'.jpg'),join(out,`${caso}-${letter}.jpg`))
    const photo=photos.get(id), file=photo && files.find(f=>f.split('/').at(-1).replace(/\.\w+$/,'')===photo.id)
    if (file) await copyFile(join(cached,file),join(out,`${caso}-foto${file.match(/\.\w+$/)[0]}`))
  }
  await writeFile(join(folder,'chiave.json'),JSON.stringify(cases,null,1)+'\n')
  console.log(cases.length+' casi in '+out)
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [command,folder,...rest]=process.argv.slice(2)
  if (command==='facciate') {
    const {misura}=await import('./ripetizioni.mjs')
    await misura()
  } else if (command==='esito' && folder) {
    const {esito}=await import('./giudizi.mjs')
    await esito(folder)
  } else if (command==='cattura' && folder) {
    const which=['viste','coppie'].includes(rest[0])?rest.shift():undefined
    await cattura(folder,which,rest)
  } else if (command==='cieca' && rest.length>=2) await cieca(folder,rest[0],rest[1],Number(rest[2]??0),Number(rest[3]??92))
  else throw new Error('Uso: cattura <cartella> [viste|coppie] [id ...], cieca <cartella> <prima> <dopo> [coppie identiche] [seme], esito <cartella> oppure facciate')
}
