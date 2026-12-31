// Usage: npm run ciclo -- <coppia ...> [--nota text] [--fronti id,id] [--sezioni=tratto | --misure-suolo file.json] [--manifesto file.json --foto folder] | --registro
// One round of correction: builds the stretch, captures the game from the camera of each photograph, sets photo, game and overlay side by side and
// measures what the photograph allows. With DIST=<build> nothing is built. Guide: docs/foto-citta/README.md
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { appendFile, mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { percorsoFoto, radice } from './facciate/archivio.mjs'
import { ottica, parete } from './facciate/geometria.mjs'
import { fotoRiservate } from './facciate/riservate.mjs'
import { frontiMisurati, muro, quoteDi, riscontri } from './ciclo/misure.mjs'
import { leggiMisureSuolo, valutaMisureSuolo } from './ciclo/riscontri-suolo.mjs'
import { asseSezioni, preparaSezioni, tavolaSezioni, terrenoDellaBuild } from './ciclo/sezioni.mjs'
import { leggiCoppie, seleziona } from './confronti.mjs'
import { catalogo } from './riferimenti.mjs'
import { daCamera, tratto } from './tratto.mjs'

const casa=join(radice,'.cache/ciclo'), registro=join(casa,'giri.jsonl'), LATO=1600
const now=()=>performance.now(), secondi=start=>+((now()-start)/1000).toFixed(1)
const metri=v=>v===null?'–':(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(2).replace('.',',')

/** The camera to judge a pair from: the measured one of its photograph if there is one, otherwise that of the manifest, which is an estimate. */
export function inquadratura(coppia,fronti=frontiMisurati()) {
  const suoi=fronti.filter(f=>f.foto.sha256===coppia.foto.sha256), misurata=suoi[0]?.foto
  const {pose,fov,roll=0,centro}=misurata?.camera??coppia.camera, size=misurata?.size??coppia.camera.size, k=LATO/Math.max(...size)
  return {id:coppia.id,misurata:Boolean(misurata),fronti:suoi,scatto:coppia.scatto,camera:{pose,fov,roll,...centro&&{centro},size:size.map(v=>Math.round(v*k))}}
}

const area=([a,b,c,d])=>(c-a)*(d-b), unione=(r,q)=>[Math.min(r[0],q[0]),Math.min(r[1],q[1]),Math.max(r[2],q[2]),Math.max(r[3],q[3])]
/** Views of the same place share a build. */
export function raggruppa(viste) {
  const gruppi=[]
  for (const vista of viste) {
    let rect=daCamera(vista.camera)
    for (const f of vista.fronti) { const {da,a}=muro(f); rect=unione(rect,[Math.min(da[0],a[0])-1,Math.min(da[1],a[1])-1,Math.max(da[0],a[0])+1,Math.max(da[1],a[1])+1]) }
    const vicino=gruppi.find(g=>area(unione(g.rect,rect))<1.5*(area(g.rect)+area(rect)))
    if (vicino) { vicino.rect=unione(vicino.rect,rect); vicino.viste.push(vista) } else gruppi.push({rect,viste:[vista]})
  }
  return gruppi
}

/** What the checks and the heights say about a front. A front whose width or whose second eaves do not come back is stopped: its heights mean nothing. */
export function esitoFronte(fronte,quote,controlla=riscontri) {
  const {larghezza,gronda,ferma}=controlla(fronte)
  return {id:fronte.id,nome:fronte.nome,larghezza:larghezza.stato,gronda:gronda.stato,scartoGrondaM:gronda.scartoM===undefined?null:+gronda.scartoM.toFixed(2),ferma,
    quote:ferma?[]:quote??quoteDi(fronte)}
}

function segni(ctx,vista,esiti,k,{foto=false,gioco=false}) {
  const view=ottica(vista.camera,vista.camera.size)
  ctx.lineWidth=2; ctx.font='bold 17px sans-serif'; ctx.textBaseline='bottom'
  for (const esito of esiti) {
    const {punto,lunghezza}=parete(muro(vista.fronti.find(f=>f.id===esito.id)))
    const riga=(q,y,colore,testo)=>{
      const [a,b]=[Math.max(0,q.s-1.6),Math.min(lunghezza,q.s+1.6)].map(s=>view.pixel(punto([s,y]))?.map(v=>v*k))
      if (!a || !b) return
      ctx.strokeStyle=ctx.fillStyle=colore
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke()
      if (testo) { ctx.shadowColor='black'; ctx.shadowBlur=4; ctx.fillText(testo,b[0]+5,b[1]+8); ctx.shadowBlur=0 }
    }
    for (const q of esito.quote) {
      if (foto) riga(q,q.foto,'#ffe600',gioco?'':q.nome)
      if (gioco && q.gioco!==null) riga(q,q.gioco,'#ff3df2',`${q.nome} ${metri(q.scarto)}`)
    }
  }
}

/** Photo, game and overlay side by side. The overlay is left out when an estimated camera has another format than the photograph. */
async function tavola(vista,esiti,photo,out) {
  const [foto,gioco]=await Promise.all([photo,join(out,vista.id+'-gioco.jpg')].map(async f=>loadImage(readFileSync(f))))
  const H=Math.min(1100,Math.round(900*gioco.height/gioco.width)), W=Math.round(H*gioco.width/gioco.height), k=W/vista.camera.size[0]
  const larga=Math.round(H*foto.width/foto.height), simile=Math.abs(larga/W-1)<.12, gap=12
  const canvas=createCanvas(larga+W+gap+(simile?W+gap:0),H+34), ctx=canvas.getContext('2d')
  ctx.fillStyle='#16181c'; ctx.fillRect(0,0,canvas.width,canvas.height)
  const titolo=(x,text)=>{ ctx.fillStyle='white'; ctx.font='bold 18px sans-serif'; ctx.textBaseline='middle'; ctx.fillText(text,x+6,17) }
  const panel=(x,w,draw)=>{ ctx.save(); ctx.translate(x,34); ctx.beginPath(); ctx.rect(0,0,w,H); ctx.clip(); draw(); ctx.restore() }
  // An estimated camera may be a crop of the photograph: it fills the frame, centred.
  const cover=()=>{ const f=Math.max(W/foto.width,H/foto.height); ctx.drawImage(foto,(W-foto.width*f)/2,(H-foto.height*f)/2,foto.width*f,foto.height*f) }
  titolo(0,'Foto · '+vista.id); titolo(larga+gap,'Gioco')
  panel(0,larga,()=>{ ctx.drawImage(foto,0,0,larga,H); if (vista.misurata) segni(ctx,vista,esiti,k,{foto:true}) })
  panel(larga+gap,W,()=>{ ctx.drawImage(gioco,0,0,W,H); segni(ctx,vista,esiti,k,{gioco:true}) })
  if (simile) {
    titolo(larga+W+2*gap,'Sovrapposizione · '+(vista.misurata?'posa misurata':'posa stimata, solo indicativa'))
    panel(larga+W+2*gap,W,()=>{ cover(); ctx.globalAlpha=.5; ctx.drawImage(gioco,0,0,W,H); ctx.globalAlpha=1; segni(ctx,vista,esiti,k,{foto:true,gioco:true}) })
  }
  await writeFile(join(out,vista.id+'.jpg'),canvas.toBuffer('image/jpeg',88))
}

export const leggiRegistro=(file=registro)=>existsSync(file)?readFileSync(file,'utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line)):[]
const git=(...args)=>execFileSync('git',['-C',radice,...args],{encoding:'utf8'}).trim()

/** The rounds so far, in Markdown: how long each took and its largest difference. */
export function riepilogo(giri) {
  const rows=giri.map(g=>{
    const quote=g.fronti.flatMap(f=>f.quote).filter(q=>q.scarto!==null), peggio=quote.sort((a,b)=>Math.abs(b.scarto)-Math.abs(a.scarto))[0], fermi=g.fronti.filter(f=>f.ferma).length
    return `| ${g.giro} | ${g.inizio.slice(0,16).replace('T',' ')} | ${g.viste.map(v=>v.id).join(', ')} | ${String(g.secondi.totale).replace('.',',')} s | ${peggio?`${peggio.nome} ${metri(peggio.scarto)} m`:'–'}${fermi?`, ${fermi} fermi`:''} | ${g.nota??''} |`
  })
  return ['| Giro | Ora UTC | Coppie | Durata | Scarto maggiore | Nota |','|---|---|---|---:|---|---|',...rows].join('\n')
}

function racconta(esiti,prima) {
  for (const e of esiti) {
    console.log(`  ${e.nome}: larghezza ${e.larghezza}, seconda gronda ${e.gronda}${e.scartoGrondaM===null?'':` (${metri(e.scartoGrondaM)} m)`}`)
    if (e.ferma) { console.log(`  FERMA · ${e.ferma} Correggi la posa o la sagoma prima del modello.`); continue }
    const vecchie=prima.get(e.id)
    for (const q of e.quote) {
      const old=vecchie?.find(v=>v.nome===q.nome)?.scarto
      console.log(`    ${q.nome.padEnd(24)} foto ${q.foto.toFixed(2)}  gioco ${q.gioco?.toFixed(2)??'non trovata'}  scarto ${metri(q.scarto)}${old!==undefined && old!==null?`  prima ${metri(old)}`:''}`)
    }
  }
}

export async function giro(coppie,{nota,soloFronti,misureSuolo,sezioni:asse=misureSuolo && asseSezioni(misureSuolo.asse),fotoDi=c=>percorsoFoto(c.foto.id),dist=process.env.DIST}={}) {
  const start=now(), inizio=new Date().toISOString(), giri=leggiRegistro(), numero=(giri.at(-1)?.giro??0)+1
  const misurati=frontiMisurati(), schede=new Map(misureSuolo?.schede.map(s=>[s.foto.id,s]))
  const viste=coppie.map(c=>({...inquadratura(c,misurati),scheda:schede.get(c.foto.id)}))
  if (misureSuolo && !viste.some(v=>v.scheda)) throw new Error('Nessuna foto delle coppie selezionate ha misure del suolo.')
  // A missing photograph stops the round before the build.
  const foto=new Map(coppie.map(c=>[c.id,fotoDi(c)]))
  const out=join(casa,String(numero).padStart(3,'0')), secondiPer={tratto:0,catture:0,tavole:0}, fronti=[]
  await mkdir(out,{recursive:true})
  const sezioni=asse && viste.some(v=>v.misurata) ? preparaSezioni(asse) : null
  if (sezioni) await writeFile(join(out,'sezioni.json'),JSON.stringify(sezioni,null,2)+'\n')
  const { captureViews }=await import('./views.mjs')
  for (const {rect,viste:qui} of dist?[{viste}]:raggruppa(viste)) {
    let t=now()
    const build=dist?resolve(dist):join(radice,'.cache/tratto',qui.map(v=>v.id).join('_').slice(0,120))
    if (!dist) await tratto(rect,{dist:build})
    secondiPer.tratto+=secondi(t); t=now()
    process.env.DIST=build
    await captureViews(out,qui.map(({id,camera,scatto})=>[id+'-gioco',{...camera,scatto}]),{photographic:true})
    secondiPer.catture+=secondi(t); t=now()
    const file=join(build,'tratto.json'), {quote={}}=existsSync(file)?JSON.parse(readFileSync(file)):{}
    let ground
    for (const vista of qui) {
      const esiti=vista.fronti.filter(f=>!soloFronti || soloFronti.includes(f.id)).map(f=>esitoFronte(f,quote[f.id]))
      fronti.push(...esiti.map(e=>({...e,coppia:vista.id})))
      await tavola(vista,esiti,foto.get(vista.id),out)
      if (asse) {
        const riscontriVista=sezioni && vista.fronti.map(riscontri)
        if (!vista.misurata) vista.sezioni={motivo:'La sovrapposizione delle sezioni richiede una posa misurata.'}
        else if (riscontriVista.some(r=>r.ferma)) vista.sezioni={motivo:'I riscontri della posa contengono un’incompatibilità.'}
        else {
          ground??=await terrenoDellaBuild(build)
          const scala=riscontriVista.some(r=>r.gronda.stato==='compatibile')?'compatibile':'incerta'
          const {misure,...tavola}=await tavolaSezioni(vista,foto.get(vista.id),out,sezioni,ground,{scheda:vista.scheda,scala,tolleranzaM:misureSuolo?.tolleranzaM})
          vista.sezioni={...tavola,scala}
          vista.riscontriSuolo=misure
        }
        if (vista.scheda && !vista.riscontriSuolo) {
          vista.riscontriSuolo=valutaMisureSuolo(vista.scheda,vista.fronti[0],[],{motivo:vista.sezioni.motivo})
        }
      }
    }
    secondiPer.tavole+=secondi(t)
  }
  const voce={giro:numero,inizio,commit:git('rev-parse','--short','HEAD'),modificato:git('status','--porcelain','--untracked-files=no')!=='',nota,dist:dist??null,
    secondi:{...Object.fromEntries(Object.entries(secondiPer).map(([k,v])=>[k,+v.toFixed(1)])),totale:secondi(start)},viste:viste.map(({id,misurata,sezioni})=>({id,misurata,...sezioni && {sezioni}})),fronti}
  if (misureSuolo) {
    const {tolleranzaM,rilevazione}=misureSuolo
    const rapporto={giro:numero,commit:voce.commit,modificato:voce.modificato,dist:voce.dist,asse,tolleranzaM,rilevazione,
      viste:viste.filter(v=>v.riscontriSuolo).map(({id,riscontriSuolo})=>({coppia:id,...riscontriSuolo}))}
    const file='riscontri-suolo.json'
    await writeFile(join(out,file),JSON.stringify(rapporto,null,2)+'\n')
    voce.riscontriSuolo=file
  }
  await appendFile(registro,JSON.stringify(voce)+'\n')
  const prima=new Map(giri.flatMap(g=>g.fronti).map(f=>[f.id,f.quote]))
  const puntiSuolo=new Map(viste.filter(v=>v.riscontriSuolo).map(v=>[v.id,v.riscontriSuolo.punti]))
  return {...voce,out,prima,puntiSuolo}
}

async function main() {
  const {values,positionals}=parseArgs({allowPositionals:true,options:{nota:{type:'string'},fronti:{type:'string'},sezioni:{type:'string'},'misure-suolo':{type:'string'},manifesto:{type:'string'},foto:{type:'string'},registro:{type:'boolean'}}})
  let misureSuolo
  if (values['misure-suolo']!==undefined) {
    if (values.sezioni!==undefined || values.manifesto || values.registro) throw new Error('Usa --misure-suolo con le coppie del catalogo. Il file indica già l’asse delle sezioni.')
    const fonti=catalogo().flatMap(z=>z.foto)
    misureSuolo=leggiMisureSuolo(JSON.parse(readFileSync(values['misure-suolo'],'utf8')),fonti,fotoRiservate(radice,fonti))
  }
  if (values.registro) return console.log(riepilogo(leggiRegistro().filter(g=>!positionals.length || g.viste.some(v=>positionals.includes(v.id)))))
  let coppie, fotoDi
  if (values.manifesto) {
    if (!values.foto) throw new Error('Con --manifesto indica anche --foto, la cartella delle fotografie')
    const files=readdirSync(values.foto)
    coppie=JSON.parse(readFileSync(values.manifesto,'utf8')).map(c=>({...c,foto:{id:c.foto}}))
    fotoDi=c=>{ const f=files.find(f=>f.replace(/\.[^.]+$/,'')===c.foto.id); if (!f) throw new Error('Foto assente: '+c.foto.id); return join(values.foto,f) }
  } else {
    if (!positionals.length) throw new Error('Indica le coppie da confrontare. Elenco: npm run confronti -- --elenco')
    coppie=leggiCoppie()
  }
  const g=await giro(seleziona(coppie,positionals),{nota:values.nota,soloFronti:values.fronti?.split(','),sezioni:values.sezioni===undefined?undefined:asseSezioni(values.sezioni),misureSuolo,fotoDi})
  console.log(`\nGiro ${g.giro}: tratto ${g.secondi.tratto} s, catture ${g.secondi.catture} s, tavole ${g.secondi.tavole} s, in tutto ${g.secondi.totale} s`)
  for (const v of g.viste) {
    console.log(`${v.id} · ${v.misurata?'posa misurata':'posa stimata: si giudica a occhio, senza misure'}\n  ${join(g.out,v.id+'.jpg')}`)
    racconta(g.fronti.filter(f=>f.coppia===v.id),g.prima)
    if (v.sezioni?.motivo) console.log(`  Sezioni · ${v.sezioni.motivo}`)
    else if (v.sezioni) console.log(`  Sezioni · ${v.sezioni.inCampo.length} in campo, scala ${v.sezioni.scala}\n  ${join(g.out,v.sezioni.tavola)}`)
    for (const p of g.puntiSuolo.get(v.id)??[]) {
      const scarto=p.scartoM===undefined?'':`, ${p.scartoM.toFixed(2)} ± ${p.incertezzaM.toFixed(2)} m in pianta`
      console.log(`  Suolo · ${p.id}, ${p.metro} m · ${p.stato}${scarto}${p.motivo?' · '+p.motivo:''}`)
    }
  }
  if (g.riscontriSuolo) console.log(join(g.out,g.riscontriSuolo))
  if (g.dist && !g.fronti.some(f=>f.quote.some(q=>q.gioco!==null)) && g.fronti.some(f=>f.quote.length)) console.log('Quote del gioco non misurate: servono le quote di npm run tratto, DIST è una build completa.')
  if (g.fronti.some(f=>f.ferma)) process.exitCode=2
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await main()
