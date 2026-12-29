type Phone={ userAgent:string, width:number, height:number }

/** Where to let the screen turn: many keep it locked upright and forget about it. */
export function rotationHelp({userAgent,width,height}:Phone) {
  if (/iPhone|iPod/.test(userAgent)) {
    // The models with a Home button, all 16:9 or squarer, open it from the opposite side.
    const from=Math.max(width,height)/Math.min(width,height)<2?'in su dal bordo in basso':'in giù dall’angolo in alto a destra'
    return 'Apri il Centro di Controllo scorrendo '+from+'. Se il lucchetto con la freccia è acceso, toccalo per spegnerlo.'
  }
  if (/Android/.test(userAgent)) return 'Scorri in giù dal bordo in alto e accendi <b>Rotazione automatica</b>. Se al suo posto leggi <b>Verticale</b>, tocca quello.'
  return 'Attiva la rotazione automatica dello schermo.'
}
