import {readFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'

const groups=['piedi','foto','volo']
const group=id=>id.startsWith('piedi-')?'piedi':id.startsWith('volo-')?'volo':'foto'
const mean=values=>+(values.reduce((sum,n)=>sum+n,0)/values.length).toFixed(3)
const defects=['suolo','auto','vegetazione','facciate','vetri','aperture','arredo','luce','volumi','altro']

function leggi(rows,key) {
  const validScore=x=>Number.isFinite(x) && x>=0 && x<=10
  const validList=l=>Array.isArray(l) && l.length===3 && new Set(l).size===3 && l.every(d=>defects.includes(d))
  const byCase=new Map(rows.map(r=>[r.caso,r]))
  if (rows.length!==key.length || byCase.size!==key.length) throw new Error('Risposte mancanti o ripetute')
  return key.map(({caso,id,A,B})=>{
    const row=byCase.get(caso)
    if (!row || !validScore(row.A) || !validScore(row.B) || !['A','B','pari'].includes(row.preferita) ||
        !validList(row.difettiA) || !validList(row.difettiB)) throw new Error('Risposta non valida al caso '+caso)
    if (A===B) return {control:true,gap:Math.abs(row.A-row.B),tie:row.preferita==='pari'}
    const before=A==='prima'?'A':'B', after=before==='A'?'B':'A'
    return {id,prima:row[before],dopo:row[after],preferita:row.preferita==='pari'?'pari':row.preferita===before?'prima':'dopo',
      difetti:{prima:row['difetti'+before],dopo:row['difetti'+after]}}
  })
}

/** Each vote counts once. The repeated images are controls, never extra votes for a build. */
export function riepilogo(key,judges) {
  if (!judges.length || !key.length || new Set(key.map(k=>k.caso)).size!==key.length ||
      key.some(k=>!k.id || !['prima','dopo'].includes(k.A) || !['prima','dopo'].includes(k.B))) throw new Error('Prova non valida')
  const rows=judges.flatMap(j=>leggi(j,key)), controls=rows.filter(r=>r.control)
  const votes=rows.filter(r=>!r.control)
  if (new Set(votes.map(r=>r.id)).size*judges.length!==votes.length) throw new Error('Vista ripetuta fuori dai controlli')
  const results={}, counts={}
  for (const name of groups) {
    const sample=votes.filter(r=>group(r.id)===name)
    if (!sample.length) continue
    const n=side=>sample.filter(r=>r.preferita===side).length
    results[name]={viste:sample.length/judges.length,voti:sample.length,prima:mean(sample.map(r=>r.prima)),dopo:mean(sample.map(r=>r.dopo)),
      nuova:n('dopo'),vecchia:n('prima'),pari:n('pari')}
    counts[name]={}
    for (const defect of defects) {
      const first=side=>sample.filter(r=>r.difetti[side][0]===defect).length
      const any=side=>sample.filter(r=>r.difetti[side].includes(defect)).length
      counts[name][defect]={primoPrima:first('prima'),primoDopo:first('dopo'),trePrima:any('prima'),treDopo:any('dopo')}
    }
  }
  return {viste:results,difetti:counts,controlli:{voti:controls.length,pari:controls.filter(c=>c.tie).length,
    scartoMedio:controls.length?mean(controls.map(c=>c.gap)):null}}
}

export async function esito(folder) {
  const json=async name=>JSON.parse(await readFile(join(folder,name),'utf8'))
  const files=(await readdir(folder)).filter(f=>/^voti-.*\.json$/.test(f)).sort()
  const report=riepilogo(await json('chiave.json'),await Promise.all(files.map(json)))
  console.table(report.viste)
  for (const [name,counts] of Object.entries(report.difetti)) {
    console.log('Difetti · '+name)
    console.table(counts)
  }
  console.log('Controlli',report.controlli)
}
