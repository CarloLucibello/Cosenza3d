// Usage: npm run prima-dopo -- <tratto> <captures before> <captures after> [--modifiche file.txt | --da commit] [--titolo text] [--out folder]
// A local page for one stretch: the same views before and after, the changes, and how many metres of its fronts are verified.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { contaMetri, definizioni, tratti } from './ciclo/metri.mjs'
import { frontiMisurati, muro } from './ciclo/misure.mjs'
import { leggiRegistro } from './ciclo.mjs'
import { leggiCoppie } from './confronti.mjs'
import { percorsoFoto, radice } from './facciate/archivio.mjs'
import { citta } from './facciate/citta.mjs'
import { destinazioniMuri } from './serie/generici.mjs'
import { rettangolo, strade } from './tratto.mjs'

const escape=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const cm=v=>v===null?'–':v.toFixed(2).replace('.',',').replace('-','−')
const m=v=>Math.round(v).toLocaleString('it')

/** Views that both folders have. The pages of a round keep the game alone in `<pair>-gioco.jpg`. */
export function accoppia(prima,dopo) {
  const chiave=f=>f.replace(/(-gioco)?\.(jpe?g|png|webp)$/i,''), immagini=list=>{
    const files=list.filter(f=>/\.(jpe?g|png|webp)$/i.test(f)), sole=new Set(files.filter(f=>/-gioco\.\w+$/.test(f)).map(chiave))
    return new Map(files.filter(f=>!sole.has(chiave(f)) || /-gioco\.\w+$/.test(f)).map(f=>[chiave(f),f]))
  }
  const [a,b]=[prima,dopo].map(immagini)
  return {viste:[...a].filter(([k])=>b.has(k)).map(([id,file])=>({id,prima:file,dopo:b.get(id)})),sole:[...a.keys(),...b.keys()].filter(k=>a.has(k)!==b.has(k))}
}

export function pagina({titolo,rect,via,viste,sole=[],modifiche,conto,misure=[]}) {
  const quota=v=>conto.totale?Math.round(v/conto.totale*100):0
  const riga=(nome,v,testo)=>`<tr><th>${nome}</th><td class="n">${m(v)} m</td><td class="n">${quota(v)}%</td><td>${testo}</td></tr>`
  const figura=(src,testo)=>src?`<figure><a href="${escape(src)}"><img loading="lazy" src="${escape(src)}" alt="${escape(testo)}"></a><figcaption>${escape(testo)}</figcaption></figure>`:''
  return `<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(titolo)} · prima e dopo</title>
<style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;margin:2rem auto;max-width:1500px;padding:0 1rem}h2{margin-top:2.5rem}h3{margin-bottom:.3rem}
.v{display:flex;gap:10px;align-items:flex-start}figure{margin:0;flex:1;min-width:0}img{width:100%;display:block}figcaption{font-size:.85rem;opacity:.75}
table{border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:.35rem .9rem .35rem 0;border-bottom:1px solid #8884}td.n{white-space:nowrap;text-align:right}</style>
<h1>${escape(titolo)}</h1><p>X da ${m(rect[0])} a ${m(rect[2])}, Z da ${m(rect[1])} a ${m(rect[3])}. ${conto.muri} muri lunghi almeno 5 m e rivolti ${via?'a '+escape(via):'a una via'} entro 25 m, ${m(conto.totale)} m in tutto.</p>
<h2>Quanto è verificato</h2><table>${riga('Verificati',conto.verificati,definizioni.verificati)}${riga('Descritti a mano',conto.descritti,definizioni.descritti)}${riga('Stimati',conto.stimati,definizioni.stimati)}</table>
${misure.length?`<h2>Ultime misure</h2><table><tr><th>Fronte</th><th>Quota</th><th>Foto</th><th>Gioco</th><th>Scarto</th><th>Giro</th></tr>${misure.flatMap(f=>f.quote.map(q=>`<tr><td>${escape(f.nome)}</td><td>${escape(q.nome)}</td>${[q.foto,q.gioco,q.scarto].map(v=>`<td class="n">${cm(v)}</td>`).join('')}<td>${escape(f.giro)}</td></tr>`)).join('')}</table>`:''}
<h2>Che cosa è cambiato</h2>${modifiche.length?`<ul>${modifiche.map(t=>`<li>${escape(t)}</li>`).join('')}</ul>`:'<p>Nessuna modifica indicata.</p>'}
<h2>Prima e dopo</h2>${viste.map(v=>`<section><h3>${escape(v.titolo??v.id)}</h3><div class="v">${figura(v.foto,'Foto')}${figura(v.prima,'Prima')}${figura(v.dopo,'Dopo')}</div></section>`).join('\n')}
${sole.length?`<p>Viste presenti in una sola cartella: ${sole.map(escape).join(', ')}.</p>`:''}</html>\n`
}

async function main() {
  const isRect=text=>/^-?[\d.]+,/.test(text), args=process.argv.slice(2), {values,positionals:names}=parseArgs({args:args.filter(a=>!isRect(a)),allowPositionals:true,
    options:{modifiche:{type:'string'},da:{type:'string'},titolo:{type:'string'},out:{type:'string'}}})
  const [nome,prima,dopo]=[...args.filter(isRect),...names]
  if (!dopo) throw new Error('Indica il tratto e le due cartelle di catture, prima e dopo')
  const rect=await rettangolo(nome), out=resolve(values.out??join(radice,'.cache/prima-dopo',nome.replace(/[^\w,.-]+/g,'-')))
  const {viste,sole}=accoppia(readdirSync(prima),readdirSync(dopo)), coppie=new Map(leggiCoppie().map(c=>[c.id,c]))
  if (!viste.length) throw new Error('Le due cartelle non hanno viste con lo stesso nome')
  mkdirSync(out,{recursive:true})
  const copia=(from,to)=>{ copyFileSync(from,join(out,to)); return to }
  for (const v of viste) {
    const coppia=coppie.get(v.id)
    v.prima=copia(join(prima,v.prima),v.id+'-prima'+extname(v.prima)); v.dopo=copia(join(dopo,v.dopo),v.id+'-dopo'+extname(v.dopo))
    if (!coppia) continue
    v.titolo=coppia.titolo
    // Without a local copy the page goes on with the two captures.
    try { const file=percorsoFoto(coppia.foto.id); v.foto=copia(file,v.id+'-foto'+extname(file)) } catch (error) { console.log(error.message) }
  }
  const modifiche=values.modifiche?readFileSync(values.modifiche,'utf8').split('\n').map(t=>t.replace(/^[-*]\s+/,'').trim()).filter(Boolean)
    :values.da?execFileSync('git',['-C',radice,'log','--reverse','--format=%s',values.da+'..HEAD','--','src','public/data'],{encoding:'utf8'}).split('\n').filter(Boolean):[]
  const {edifici}=citta(), file=join(radice,'public/data/prospetti.json'), prospetti=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{}, fronti=frontiMisurati(), giri=leggiRegistro()
  const vie=nome.includes(',')?[]:strade(nome), via=vie.length===1?vie[0].nome:undefined
  const wide=via?[rect[0]-25,rect[1]-25,rect[2]+25,rect[3]+25]:rect
  const conto=contaMetri(wide,{edifici,via,vie:JSON.parse(readFileSync(join(radice,'public/data/vie.json'),'utf8')),destinazione:await destinazioniMuri(),
    letto:(id,lato)=>Boolean((prospetti[id]??prospetti[id.split(':')[0]])?.[lato]?.floors),verificati:tratti(fronti,giri,muro)})
  const qui=new Set(fronti.filter(f=>{ const {da,a}=muro(f), x=(da[0]+a[0])/2, z=(da[1]+a[1])/2; return x>=rect[0] && x<=rect[2] && z>=rect[1] && z<=rect[3] }).map(f=>f.id))
  const misure=[...new Map(giri.flatMap(g=>g.fronti.map(f=>({...f,giro:`${g.giro}, commit ${g.commit}${g.modificato?' con modifiche':''}`}))).filter(f=>qui.has(f.id)).map(f=>[f.id,f])).values()]
  writeFileSync(join(out,'index.html'),pagina({titolo:values.titolo??nome,rect,via,viste,sole,modifiche,conto,misure}))
  console.log(`${viste.length} viste, ${m(conto.totale)} m di fronti: ${m(conto.verificati)} verificati, ${m(conto.descritti)} descritti a mano, ${m(conto.stimati)} stimati\n${join(out,'index.html')}`)
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await main()
