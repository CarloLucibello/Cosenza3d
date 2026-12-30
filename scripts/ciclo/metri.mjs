// How many metres of the fronts of a stretch are verified, described by hand or estimated. The definitions are those shown on the page.
import { indiceVie, lati } from '../regia/vie.mjs'

export const SCARTO=.5
export const definizioni={
  verificati:`Il muro si vede in una foto con posa misurata, larghezza e gronda di un secondo edificio tornano con la sagoma e il LiDAR, e nell’ultimo giro tutte le quote annotate nel gioco distano al massimo ${String(SCARTO).replace('.',',')} m dalla foto. Vale solo per il tratto misurato. Colori, aperture e materiali restano da giudicare a occhio.`,
  descritti:'Il muro ha un modello scritto a mano o una lettura approvata nella Regia, ma manca una delle condizioni sopra. Rientrano qui le pose stimate e i lati di un modello che nessuna foto mostra.',
  stimati:'Il muro è disegnato dal generatore con regole per epoca e zona, senza una lettura di quel muro.',
}

/** The stretches of wall, by `sagoma/lato`, that a round has confirmed. `giri` is the register of npm run ciclo. */
export function tratti(fronti,giri,muro) {
  const ultimi=new Map(giri.flatMap(g=>g.fronti).map(f=>[f.id,f])), out=new Map()
  for (const f of fronti) {
    const esito=ultimi.get(f.id)
    if (!esito || esito.ferma || esito.larghezza!=='compatibile' || esito.gronda!=='compatibile' || !esito.quote.length) continue
    if (!esito.quote.every(q=>q.scarto!==null && Math.abs(q.scarto)<=SCARTO)) continue
    const key=f.sagoma+'/'+f.lato, {da,a}=muro(f)
    out.set(key,[...out.get(key)??[],f.tratto??[0,Math.hypot(a[0]-da[0],a[1]-da[1])]])
  }
  return out
}

function coperti(list,lunghezza) {
  let sum=0, end=0
  for (const [a,b] of [...list].sort((p,q)=>p[0]-q[0])) { sum+=Math.max(0,Math.min(lunghezza,b)-Math.max(end,a)); end=Math.max(end,b) }
  return sum
}

/** Walls at least 5 m long that face a street within 25 m, or `via` alone, and whose middle is in the rectangle. */
export function contaMetri([x0,z0,x1,z1],{edifici,vie,via,destinazione,letto=()=>false,verificati=new Map()}) {
  const trova=indiceVie(vie), conto={totale:0,verificati:0,descritti:0,stimati:0,muri:0}
  for (const b of edifici) for (const {lato,lunghezza,centro:[x,z],normale} of lati(b)) {
    if (x<x0 || x>x1 || z<z0 || z>z1) continue
    const vicina=trova([x,z],normale)
    if (!vicina || via && vicina.nome!==via) continue
    const certi=coperti(verificati.get(b.id+'/'+lato)??[],lunghezza), aMano=destinazione(b.id,lato).tipo==='dedicato' || letto(b.id,lato)
    conto.muri++; conto.totale+=lunghezza; conto.verificati+=certi
    conto[aMano?'descritti':'stimati']+=lunghezza-certi
  }
  return conto
}
