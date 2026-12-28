import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { cercaCampioni } from './campioni.mjs'
import { tavola } from './tavola.mjs'

const root=fileURLToPath(new URL('../../',import.meta.url))
const json=file=>JSON.parse(readFileSync(file,'utf8'))
const slug=value=>typeof value==='string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
const digest=value=>typeof value==='string' && /^[a-f0-9]{64}$/.test(value)
const https=value=>typeof value==='string' && URL.canParse(value) && new URL(value).protocol==='https:'

function verifica(ok, messaggio) {
  if (!ok) throw Error(messaggio)
}

function crediti({licenza,autore,url,immagine}) {
  verifica(https(url) && https(immagine),'La foto deve avere una fonte pubblica nel catalogo')
  if (['CC0','CC0 1.0'].includes(licenza)) return 'https://creativecommons.org/publicdomain/zero/1.0/'
  if (['Dominio pubblico',"Dominio pubblico, dedicazione dell'autore",'Pubblico dominio','Public domain'].includes(licenza)) return null
  const standard=typeof licenza==='string' && /^CC (BY(?:-SA)?) (1\.0|2\.0|2\.5|3\.0|4\.0)$/.exec(licenza)
  if (licenza==='CC BY 2.5 it' || standard) {
    verifica(typeof autore==='string' && autore.trim(),'Manca l’autore per l’attribuzione della foto')
    if (licenza==='CC BY 2.5 it') return 'https://creativecommons.org/licenses/by/2.5/it/'
    return 'https://creativecommons.org/licenses/'+standard[1].toLowerCase()+'/'+standard[2]+'/'
  }
  throw Error('Licenza di riuso non riconosciuta o assente nel catalogo')
}

function leggiCatalogo(radice) {
  const directory=join(radice,'docs/riferimenti')
  return readdirSync(directory).filter(file=>file.endsWith('.json')).flatMap(file=>
    (json(join(directory,file)).foto ?? []).map(foto=>({zona:file.slice(0,-5),foto})))
}

export function fotoRiservate(radice=root,foto=leggiCatalogo(radice).map(voce=>voce.foto)) {
  const directory=join(radice,'docs/verifica-fronti')
  const fronti=json(join(directory,'fronti.json'))
  const cartella=join(directory,'isolati')
  verifica(Array.isArray(fronti),'Manifesto delle foto di controllo non valido')
  const piloti=existsSync(cartella)?readdirSync(cartella).filter(file=>file.endsWith('.json')).map(file=>json(join(cartella,file))):[]
  const liste=[...fronti.map(f=>f?.controllo),...piloti.map(p=>p.controllo ?? [])]
  verifica(liste.every(lista=>Array.isArray(lista) && lista.every(slug)),'Manifesto delle foto di controllo non valido')
  const ids=new Set(liste.flat())
  const digests=new Set(foto.filter(p=>ids.has(p.id) && digest(p.sha256)).map(p=>p.sha256))
  return {ids,digests}
}

async function apriFoto(radice,{zona, foto:id, sha256}) {
  verifica(slug(zona) && slug(id) && digest(sha256),'Indica zona, ID catalogato e SHA-256 della foto')
  const catalogo=leggiCatalogo(radice)
  const corrispondenze=catalogo.filter(voce=>voce.zona===zona && voce.foto.id===id)
  verifica(corrispondenze.length===1,'Foto non identificata univocamente nel catalogo: '+id)
  const {foto}=corrispondenze[0]
  const {ids,digests}=fotoRiservate(radice,catalogo.map(voce=>voce.foto))
  verifica(!ids.has(id) && !digests.has(foto.sha256),'Foto riservata al controllo: '+id)
  verifica(sha256===foto.sha256,'Digest della ricetta diverso da quello del catalogo: '+id)
  const urlLicenza=crediti(foto)
  const ext=new URL(foto.immagine).pathname.match(/\.(avif|png|webp)$/i)?.[1]?.toLowerCase() ?? 'jpg'
  const file=join(radice,'.cache/riferimenti',zona,id+'.'+ext)
  verifica(existsSync(file),'Foto assente dalla cache. Usa npm run riferimenti -- --scarica '+id)
  const bytes=readFileSync(file)
  verifica(createHash('sha256').update(bytes).digest('hex')===sha256,'File diverso dalla foto catalogata: '+id)
  const {autore,url,licenza}=foto
  return {immagine:await loadImage(bytes), fonte:{zona,id,sha256,autore,url,licenza,urlLicenza}}
}

function griglia(id,config) {
  verifica(config && typeof config==='object','Griglia mancante')
  const {colonne,righe,larghezza,altezza,bordo=0,spostamenti}=config
  verifica([colonne,righe,larghezza,altezza,bordo].every(Number.isSafeInteger) && colonne>0 && righe>0
    && bordo>=0 && Math.min(larghezza,altezza)-2*bordo>=2,'Misure della griglia non valide')
  verifica(spostamenti===undefined || (Array.isArray(spostamenti) && spostamenti.length===righe
    && spostamenti.every(n=>Number.isSafeInteger(n) && n>=0 && n<colonne)),'Spostamenti di riga non validi')
  const count=righe*colonne
  return {count, atlasWidth:colonne*larghezza, atlasHeight:righe*altezza, padding:bordo,
    tiles:{[id]:{count}},
    tile:(_,i)=>{
      const riga=Math.floor(i/colonne)
      return {x:(i+(spostamenti?.[riga] ?? 0))%colonne*larghezza,y:riga*altezza,width:larghezza,height:altezza}
    },
  }
}

function evidenzia(contesto,maschere,colore) {
  contesto.strokeStyle=colore
  contesto.lineWidth=1.5
  for (const [sinistra,destra,altoS,bassoS,altoD,bassoD] of maschere) {
    contesto.beginPath()
    contesto.moveTo(sinistra,altoS)
    contesto.lineTo(destra,altoD)
    contesto.lineTo(destra,bassoD)
    contesto.lineTo(sinistra,bassoS)
    contesto.closePath()
    contesto.stroke()
  }
}

function preparaSuperficie(immagine,superficie,anteprima) {
  const {id,ritaglio,colore,seme,numero,maschere:fisse,escludi=[],velatura=0}=superficie
  const [x,y,w,h]=Array.isArray(ritaglio)?ritaglio:[]
  verifica(ritaglio?.length===4 && [x,y,w,h].every(Number.isSafeInteger)
    && x>=0 && y>=0 && w>0 && h>0 && x+w<=immagine.width && y+h<=immagine.height,'Ritaglio fuori foto o non valido')
  verifica(Array.isArray(escludi),'Elenco delle esclusioni non valido')
  verifica(Number.isFinite(velatura) && velatura>=0 && velatura<=1,'Velatura fuori da [0,1]')
  const layout=griglia(id,superficie.griglia)
  if (fisse===undefined) {
    verifica(Number.isSafeInteger(numero) && numero>0 && numero<=layout.count,'Numero di campioni non valido')
  } else {
    verifica(seme===undefined && numero===undefined && Array.isArray(fisse) && fisse.length>0 && fisse.length<=layout.count,
      'Indica maschere oppure seme e numero di campioni, entro la capienza della griglia')
  }

  const crop=createCanvas(w,h)
  const g=crop.getContext('2d')
  g.drawImage(immagine,-x,-y)
  const pixels=g.getImageData(0,0,w,h)
  const maschere=fisse===undefined?cercaCampioni(pixels,seme,numero,{escludi})
    :fisse.flatMap(m=>cercaCampioni(pixels,m,1,{escludi}))
  const atlas=tavola(pixels,{[id]:{mean:colore,masks:maschere}},layout)
  if (velatura) {
    const contesto=atlas.getContext('2d')
    contesto.fillStyle='rgba('+colore.join(',')+','+velatura+')'
    contesto.fillRect(0,0,atlas.width,atlas.height)
  }
  if (anteprima) {
    evidenzia(g,escludi,'#e31a1c')
    evidenzia(g,maschere,'#25e166')
  }
  return {id,ritaglio,maschere,escludi,webp:atlas.toBuffer('image/webp',95),
    ...(anteprima?{jpg:crop.toBuffer('image/jpeg',92)}:{})}
}

export async function preparaMateriali(ricetta,{radice=root,anteprima=false}={}) {
  verifica(slug(ricetta?.id),'ID della ricetta non valido')
  verifica(Array.isArray(ricetta.superfici) && ricetta.superfici.length>0,'Indica almeno una superficie')
  const ids=new Set()
  for (const s of ricetta.superfici) {
    verifica(slug(s?.id) && !ids.has(s.id),'ID di superficie non valido o duplicato')
    ids.add(s.id)
  }
  const {immagine,fonte}=await apriFoto(radice,ricetta)
  const superfici=ricetta.superfici.map(s=>{
    try {
      return preparaSuperficie(immagine,s,anteprima)
    } catch (errore) {
      throw Error(s.id+': '+errore.message,{cause:errore})
    }
  })
  return {fonte,superfici}
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const [file,...resto]=process.argv.slice(2)
  verifica(file && !resto.length,'Uso: node scripts/materiali/isolati.mjs ricetta.json')
  const ricetta=json(file)
  const {fonte,superfici}=await preparaMateriali(ricetta,{anteprima:true})
  const out=join(root,'.cache/materiali',ricetta.id)
  mkdirSync(out,{recursive:true})
  const campioni=superfici.map(({id,webp,jpg,...dati})=>{
    writeFileSync(join(out,id+'.webp'),webp)
    writeFileSync(join(out,id+'.jpg'),jpg)
    console.log(id+': '+dati.maschere.length+' campioni')
    return {id,...dati}
  })
  writeFileSync(join(out,'campioni.json'),JSON.stringify({
    fonte, modifiche:'Ritaglio, rettifica e compensazione di luce e colore',superfici:campioni,
  },null,2)+'\n')
  console.log(out)
}
