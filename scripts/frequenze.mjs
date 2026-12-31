// How often bays, balconies and ground floors occur on the façades of scripts/colori_censimento.json, by zone and period.
//   node --experimental-strip-types scripts/frequenze.mjs              prints the frequencies
//   node --experimental-strip-types scripts/frequenze.mjs --esporta    writes the observations that the generator draws from, src/osservati.ts
//   node --experimental-strip-types scripts/frequenze.mjs --prova      the trial of issue #158: described buildings hidden and invented again, before and after
//   node --experimental-strip-types scripts/frequenze.mjs --verifica [walls.json …]   distance from the photos held out, for the walls saved by `npm run metro -- facciate`
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { epoca as gruppo, zonaDi } from '../src/alzati.ts'

const root=fileURLToPath(new URL('..',import.meta.url)), PESO={alta:1,media:.8,bassa:.4}
export const censimento=()=>JSON.parse(readFileSync(root+'scripts/colori_censimento.json','utf8'))

// The generator has no window behind a shared balcony and merges the balconies that touch.
const lettere=fila=>fila?.replaceAll('w','C').replaceAll('|','')

// In some models a letter out of two is the pier between two openings, not a blind bay: here a bay is an opening. Undefined for a front of one bay.
function campate(d) {
  const pieni=[...d.alzato].filter(l=>!'.-'.includes(l)).length
  if (pieni<2) return
  const pilastri=pieni<=.6*d.alzato.length && !d.alzato.includes('..') && d.lunghezza/pieni<=5
  const fila=r=>r && (pilastri?r.replace(/[.-]/g,''):lettere(r)) || undefined
  return {fila:fila(d.alzato),ultimo:fila(d.ultimo),terra:fila(d.piano_terra),passo:pilastri?+(d.passo*d.alzato.length/pieni).toFixed(2):d.passo}
}

/** One record per building seen on the photos, one per front described by hand. `escludi` hides buildings by id or name. Offices, schools and churches are left out. */
export function osservazioni({palazzi,descritti},escludi=()=>false,peso=()=>1) {
  const doppi=new Set(descritti.flatMap(d=>d.foto??[])), out=[]
  for (const p of palazzi) {
    if (p.verifica || p.uso || escludi(p) || !p.alzato && !p.piano_terra) continue
    // Where the same building is described by hand its whole front is known, in metres.
    if (doppi.has(p.id) && !descritti.some(d=>d.foto===p.id && escludi(d))) continue
    const o={zona:p.zona,epoca:p.epoca,peso:PESO[p.certezza_alzato??p.certezza_terra]}
    if (p.piani) o.piani=p.piani
    if (p.passo) o.passo=p.passo
    if (p.alzato) Object.assign(o,{fila:lettere(p.alzato)},p.ultimo && {ultimo:lettere(p.ultimo)},p.ripete && {ripete:p.ripete})
    if (p.piano_terra) o.terra=p.piano_terra
    if (p.terra_alta) o.alta=p.terra_alta
    out.push(o)
  }
  // Half a building: many of these stand on the photos too. The photos show main fronts; the others, on the side streets, share the other half.
  const principali=new Map()
  const negozi=d=>[...d.piano_terra??'.'].filter(l=>'SAGHX'.includes(l)).length/(d.piano_terra?.length??1)
  for (const d of descritti) {
    const known=principali.get(d.nome)
    if (!known || negozi(d)>negozi(known) || negozi(d)===negozi(known) && d.lunghezza>known.lunghezza) principali.set(d.nome,d)
  }
  for (const d of descritti) {
    if (d.riservato || escludi(d)) continue
    const c=campate(d)
    if (!c) continue
    const primo=principali.get(d.nome)===d
    out.push({zona:d.zona,epoca:d.epoca,peso:+(peso(d)*(primo?.5:.5/(d.fronti-1))).toPrecision(3),...!primo && {lato:'secondo'},piani:d.piani,passo:c.passo,
      fila:c.fila,...c.ultimo && {ultimo:c.ultimo},ripete:d.ripete,...c.terra && {terra:c.terra},alta:d.terra_alta})
  }
  return out
}

const CAMPATE={balcone:'BCw-',loggia:'LV',finestra:'WAS',filo:'D',finestrella:'N',cieca:'.'}
const TERRA={negozio:'SAGHX',ingresso:'PQFE',finestra:'W',portico:'O',rimessa:'R',cieca:'.'}
const quote=(fila,famiglie)=>Object.values(famiglie).map(l=>[...fila].filter(c=>l.includes(c)).length/fila.length)
const media=(righe,pesi)=>righe[0]?.map((_,k)=>righe.reduce((s,r,i)=>s+pesi[i]*r[k],0)/pesi.reduce((a,b)=>a+b,0))

function tabella() {
  const list=osservazioni(censimento()).filter(o=>!o.lato)
  const pc=v=>(100*v).toFixed(0).padStart(4), testa=f=>Object.keys(f).map(k=>k.slice(0,4)).join(' ')
  console.log(`zona    epoca   n  passo  | ${testa(CAMPATE)} |  n ${testa(TERRA)} | terra/piano`)
  for (const zona of ['storico','moderna','ovest','nord','est','tutte']) for (const e of 'ABCD') {
    const cell=list.filter(o=>(zona==='tutte' || o.zona===zona) && o.epoca===e), con=k=>cell.filter(o=>o[k])
    if (!cell.length) continue
    const mean=(k)=>{ const c=con(k); return c.length?(c.reduce((s,o)=>s+o[k]*o.peso,0)/c.reduce((s,o)=>s+o.peso,0)).toFixed(2):'  – ' }
    const righe=(k,f)=>{ const c=con(k); return c.length?media(c.map(o=>quote(o[k],f)),c.map(o=>o.peso)).map(pc).join(' '):'' }
    console.log(zona.padEnd(9),e,String(con('fila').length).padStart(4),' ',mean('passo'),' |',righe('fila',CAMPATE).padEnd(30),'|',String(con('terra').length).padStart(3),righe('terra',TERRA).padEnd(30),'|',mean('alta'))
  }
}

function esporta() {
  const list=osservazioni(censimento())
  const riga=o=>'  {'+Object.entries(o).map(([k,v])=>k+':'+(typeof v==='number'?String(v).replace(/^0\./,'.'):`'${v}'`)).join(',')+'}'
  writeFileSync(root+'src/osservati.ts',`import type { Osservato } from './alzati.ts'\n\n// Written by scripts/frequenze.mjs --esporta from scripts/colori_censimento.json: do not edit.\nexport const OSSERVATI:Osservato[]=[\n${list.map(riga).join(',\n')}\n]\n`)
  console.log(list.length,'osservazioni in src/osservati.ts')
}

/** Wasserstein distance between two weighted samples of a number. */
export function distanza(x,p,y,q) {
  const punti=[...x.map((v,i)=>[v,p[i]/p.reduce((a,b)=>a+b,0)]),...y.map((v,i)=>[v,-q[i]/q.reduce((a,b)=>a+b,0)])].sort((a,b)=>a[0]-b[0])
  let f=0, sum=0
  for (let i=0;i+1<punti.length;i++) sum+=Math.abs(f+=punti[i][1])*(punti[i+1][0]-punti[i][0])
  return sum
}

/** Compares the generated fronts on the street with the buildings held out, each with the fronts of its zone, period and height. */
export function verifica(muri,{palazzi}) {
  const foto=palazzi.filter(p=>p.verifica && !p.uso && (p.alzato || p.piano_terra))
  // The photographs show main fronts: of each building the longer one, or that on the wider street, as in src/palazzi.ts.
  const caselle=new Map(), principali=new Map(), peso=m=>m.lunghezza+3*m.strada
  for (const m of muri) if (m.strada && !(peso(principali.get(m.id)??{lunghezza:0,strada:0})>=peso(m))) principali.set(m.id,m)
  for (const m of principali.values()) {
    if (m.uso!=='residential' || m.attesa || m.lunghezza<5 || !m.righe.length) continue
    const key=zonaDi(m.at,m.modern)+gruppo(m.era)
    if (!caselle.has(key)) caselle.set(key,[])
    caselle.get(key).push(m)
  }
  const somma=(vista,resa,solo=()=>true)=>{
    const a=[], b=[], w=[]
    for (const p of foto) {
      const v=vista(p)
      if (v===undefined) continue
      const cell=(caselle.get(p.zona+p.epoca)??[]).filter(solo), near=p.piani?cell.filter(m=>Math.abs(m.righe.length-p.piani)<=1):cell
      const pool=near.length>=10?near:cell
      if (!pool.length) continue
      a.push(v)
      for (const m of pool) { b.push(resa(m)); w.push(1/pool.length) }
    }
    return {a,b,w}
  }
  // The typical floor is neither the first nor the last where there are enough.
  // On a slope the ground hides the lower floors of some bays.
  const tipica=m=>m.righe[Math.min(m.righe.length-1,m.righe.length>2?1:0)].replaceAll(' ','') || m.righe.at(-1)
  const famiglie=(vista,resa,f,solo)=>{
    const {a,b,w}=somma(p=>vista(p) && quote(vista(p),f),m=>quote(resa(m),f),solo), q=media(a,a.map(()=>1)), g=media(b,w)
    return {n:a.length,foto:q,gioco:g,distanza:q.reduce((s,v,i)=>s+Math.abs(v-g[i]),0)/2}
  }
  const numero=(vista,resa)=>{
    const {a,b,w}=somma(vista,resa)
    return {n:a.length,foto:a.reduce((x,y)=>x+y,0)/a.length,gioco:b.reduce((s,v,i)=>s+v*w[i],0)/w.reduce((x,y)=>x+y,0),distanza:distanza(a,a.map(()=>1),b,w)}
  }
  const parte=(fila,l)=>[...fila].filter(c=>l.includes(c)).length/fila.length
  return {
    'Larghezza delle campate, in piani':numero(p=>p.passo,m=>m.lunghezza/m.righe[0].length/m.interpiano),
    'Tipi di campata':famiglie(p=>p.alzato?.replaceAll('|',''),tipica,CAMPATE),
    'Quota di campate con balcone, per fronte':numero(p=>p.alzato && parte(p.alzato.replaceAll('|',''),'BCw-'),m=>parte(tipica(m),'BC-')),
    'Fronti senza balconi né logge':numero(p=>p.alzato && +!/[BCwLV]/.test(p.alzato),m=>+!/[BCLV]/.test(tipica(m))),
    'Piani terra':famiglie(p=>p.piano_terra,m=>m.terra,TERRA),
    'Piani terra sulle strade larghe almeno 6,4 m':famiglie(p=>p.piano_terra,m=>m.terra,TERRA,m=>m.strada>=6.4),
    'Quota di negozi, per fronte':numero(p=>p.piano_terra && parte(p.piano_terra,'SAGHX'),m=>parte(m.terra,'SAGHX')),
    'Altezza del piano terra, in piani':numero(p=>p.terra_alta,m=>m.altezzaTerra/m.interpiano),
  }
}

function stampa(files) {
  const c=censimento(), all=files.map(f=>verifica(JSON.parse(readFileSync(f,'utf8')),c)), n=v=>Array.isArray(v)?v.map(x=>(100*x).toFixed(0)).join(' '):v.toFixed(2)
  for (const k of Object.keys(all[0])) {
    console.log(`${k} (${all[0][k].n} palazzi)  foto ${n(all[0][k].foto)}`)
    all.forEach((r,i)=>console.log(`   ${files[i].split('/').at(-1).padEnd(28)} gioco ${n(r[k].gioco)}   distanza ${r[k].distanza.toFixed(3)}`))
  }
  console.log('Tipi di campata: '+Object.keys(CAMPATE).join(', ')+' · Piani terra: '+Object.keys(TERRA).join(', '))
}

// The trial of issue #158: buildings already described, hidden from the observations, invented again in four variants. Chosen before looking at any result:
// periods and streets that differ, each with its photographs and those of its neighbours.
const CINQUE=['Palazzo grigio di Piazza Duomo','Palazzo arancio (AXA)','Palazzo di mattoni con il negozio MANGO','Condominio con logge crema','Condominio d’angolo con via Monte Santo']
async function prova() {
  const {buildingLooks,houseKey}=await import('../src/palazzi.ts'), {completa,hash}=await import('../src/prospetto.ts'), {usaOsservati,zonaDi}=await import('../src/alzati.ts')
  const c=censimento()
  const tutti=[...new Set(c.descritti.filter(campate).map(d=>d.nome))]
  const era={A:9,B:11,C:12,D:15}, quota=(righe,l)=>{ const all=righe.join(''); return [...all].filter(x=>l.includes(x)).length/all.length }
  const lontano=(a,b,f)=>quote(a,f).reduce((s,v,i)=>s+Math.abs(v-quote(b,f)[i]),0)/2
  // Mean gap of the variants from the real front, and the same less half the mean gap between two variants: a fair score for a generator that must
  // vary, as the first is lowest for one that always draws the average façade.
  const scarti=(nome,varianti=4)=>{
    const lati=c.descritti.filter(d=>d.nome===nome && campate(d)), foto=new Set(lati.flatMap(d=>[d.foto,...(d.riservato??'').split(', ')]).filter(Boolean))
    const nascosto=o=>o.nome===nome || foto.has(o.id), {centro:[x,z],zona,epoca}=lati[0]
    const vicino=d=>Math.exp(-Math.hypot(d.centro[0]-x,d.centro[1]-z)/150)*(d.epoca===epoca?1:.05)
    const versioni={A:undefined,B:osservazioni({palazzi:[],descritti:c.descritti},nascosto,vicino).map(o=>({...o,zona,epoca})),F:osservazioni(c,nascosto)}
    const largo=Math.max(...lati.map(l=>l.lunghezza)), fondo=Math.max(12,Math.min(...lati.map(l=>l.lunghezza)))
    const somma=Object.fromEntries(Object.keys(versioni).map(v=>[v,[0,0,0,0,0,0]]))
    for (const d of lati) {
      const {fila,ultimo,terra,passo}=campate(d), vere=Array.from({length:d.piani},(_,f)=>f===d.piani-1 && ultimo?ultimo:fila), n=fila.length
      for (const [v,osservati] of Object.entries(versioni)) {
        usaOsservati(osservati)
        const fatte=Array.from({length:varianti},(_,k)=>{
          // A block as wide as its longest front, with the height that the storeys ask for.
          const profile={era:era[d.epoca],use:'residential',floors:d.piani+1,wall:'#e2ded9',cover:'#927c6a',sheet:false,origin:{}}
          const b={id:'prova-'+nome+k,ring:[[0,0],[largo,0],[largo,fondo],[0,fondo]],h:3.2*(d.piani+1.2),source:'',profile}, look=buildingLooks([b]).get(houseKey(b))
          return completa(undefined,{id:b.id,lato:d.lato,tipo:'fronte',era:profile.era,uso:'residential',famiglia:look.family,piani:d.piani,lunghezza:d.lunghezza,seme:hash(b.id),muro:'#e2ded9',area:largo*fondo,
            pianoTerra:look.ground,continuo:look.ledge?.every===1,balconi:!!look.ledge,zona:d.zona,interpiano:d.lunghezza/n/passo,strada:{distanza:3,larghezza:7,dado:k/varianti+.5/varianti},principale:d.lunghezza===largo,attesa:v==='A'})
        })
        const metri=[(p,q)=>Math.abs(p.bayWidths.length-q.bayWidths.length)/n,(p,q)=>Math.abs(quota(p.rows,'BC-')-quota(q.rows,'BC-')),(p,q)=>terra?lontano(p.ground,q.ground,TERRA):0]
        const vero={bayWidths:{length:n},rows:vere,ground:terra}
        metri.forEach((m,k)=>{
          const gap=fatte.reduce((s,p)=>s+m(p,vero),0)/varianti
          const fra=fatte.reduce((s,p,i)=>s+fatte.slice(i+1).reduce((t,q)=>t+m(p,q),0),0)/(varianti*(varianti-1)/2)
          somma[v][k]+=gap/lati.length
          somma[v][k+3]+=(gap-fra/2)/lati.length
        })
      }
    }
    return somma
  }
  const nomi={A:'generatore di prima',B:'descritti più vicini, stessa epoca',F:'frequenze per zona ed epoca'}, versioni=Object.keys(nomi), f=v=>v.map(x=>x.toFixed(2)).join('  ')
  console.log(Object.entries(nomi).map(n=>n.join(' = ')).join(', ')+'\nScarto medio su campate, quota di balconi, piano terra; poi gli stessi meno metà dello scarto fra due varianti')
  const righe=(titolo,list)=>{
    console.log(titolo)
    for (const v of versioni) {
      const vince=v==='A'?'':'   palazzi in cui è meglio – peggio di A: '+[0,1,2,3,4,5].map(k=>list.filter(r=>r[v][k]<r.A[k]-1e-9).length+'–'+list.filter(r=>r.A[k]<r[v][k]-1e-9).length).join('  ')
      console.log('  ',v,f([0,1,2,3,4,5].map(k=>list.reduce((s,r)=>s+r[v][k],0)/list.length)),list.length>1?vince:'')
    }
  }
  const cinque=CINQUE.map(n=>[n,scarti(n)])
  for (const [n,r] of cinque) righe(n,[r])
  righe('Media dei cinque',cinque.map(([,r])=>r))
  righe(`Tutti i ${tutti.length} descritti, uno alla volta, dodici varianti`,tutti.map(n=>scarti(n,12)))
  usaOsservati()
}

if (process.argv[1]===fileURLToPath(import.meta.url)) {
  const at=process.argv.indexOf('--verifica')
  if (at>0) stampa(process.argv.length>at+1?process.argv.slice(at+1):[root+'.cache/metro/muri.json'])
  else if (process.argv.includes('--esporta')) esporta()
  else if (process.argv.includes('--prova')) await prova()
  else tabella()
}
