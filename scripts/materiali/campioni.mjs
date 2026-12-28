const risoluzione=16
const punti=risoluzione**2
const frazioni=[.04,.5,.96]

function canali({data,width,height}) {
  const luce=new Float32Array(width*height)
  const rosso=new Float32Array(luce.length), blu=new Float32Array(luce.length)
  const cromia=(d,y)=>Math.max(0,Math.min(255,128+128*d/(y+48)))
  for (let i=0;i<luce.length;i++) {
    const r=data[4*i], g=data[4*i+1], b=data[4*i+2]
    const y=luce[i]=.2126*r+.7152*g+.0722*b
    rosso[i]=cromia(r-g,y)
    blu[i]=cromia(b-g,y)
  }
  return {luce,rosso,blu,data,width}
}

function forma([left,right,tl,bl,tr,br], scala, rotazione, width) {
  const w=Math.round((right-left)*scala)
  const h=Math.round((bl-tl)*scala)
  const pendenza=Math.round((tr-tl)*scala+w*rotazione)
  const variazione=Math.round(((br-tr)-(bl-tl))*scala)
  const minima=Math.min(0,pendenza), massima=Math.max(h,pendenza+h+variazione)
  const spazio=Math.min(w,h,h+variazione)
  const passo=spazio<12?1:2
  const indice=(u,v)=>{
    const x=Math.round(u*w), y=Math.round(u*pendenza+v*(h+u*variazione))
    return y*width+x
  }
  const centro=[]
  for (const u of [.15,.5,.85]) for (const v of [.15,.5,.85]) centro.push(indice(u,v))
  const griglia=new Int32Array(punti)
  for (let j=0;j<risoluzione;j++) for (let i=0;i<risoluzione;i++) {
    // Sfalsa i punti per non seguire sempre la stessa fase di giunti e doghe.
    const u=(i+.25+.5*((j*5+i*7)%11)/10)/risoluzione
    const v=(j+.25+.5*((j*3+i*5)%13)/12)/risoluzione
    griglia[j*risoluzione+i]=indice(u,v)
  }
  return {w,h,pendenza,variazione,minima,massima,passo,centro,griglia}
}

function quantili(istogramma, totale) {
  const quantili=[]
  let somma=0
  for (let i=0;i<istogramma.length && quantili.length<frazioni.length;i++) {
    somma+=istogramma[i]
    while (quantili.length<frazioni.length && somma>frazioni[quantili.length]*(totale-1)) quantili.push(i)
  }
  return quantili
}

function caratteristiche({luce,rosso,blu,data,width}, base, {griglia,passo}, coloreCompatibile) {
  const l=new Uint16Array(256), r=new Uint16Array(256), b=new Uint16Array(256)
  let dx=0, dy=0, estranei=0, alto=0, basso=0
  const fascia=punti/4
  for (let k=0;k<punti;k++) {
    const p=base+griglia[k]
    if (data[4*p+3]!==255) return
    const y=luce[p], c1=rosso[p], c2=blu[p]
    l[Math.round(y)]++
    r[Math.round(c1)]++
    b[Math.round(c2)]++
    if (k<fascia) alto+=y
    if (k>=punti-fascia) basso+=y
    const segnoX=k%risoluzione<risoluzione/2?1:-1
    const segnoY=k<punti/2?1:-1
    dx+=Math.min(32,Math.abs(y-luce[p+segnoX*passo]))
    dy+=Math.min(32,Math.abs(y-luce[p+segnoY*passo*width]))
    if (coloreCompatibile && !coloreCompatibile(y,c1,c2) && ++estranei>.075*punti) return
  }
  return {l:quantili(l,punti),r:quantili(r,punti),b:quantili(b,punti),dx:dx/punti,dy:dy/punti,gradiente:(basso-alto)/fascia,estranei:estranei/punti}
}

function distanza(seme, campione) {
  const {l,r,b,dx,dy,gradiente,estranei}=campione
  const luce=Math.abs(l[1]-seme.l[1])
  const cromia=Math.hypot(r[1]-seme.r[1],b[1]-seme.b[1])
  const rilievo=Math.abs((l[1]-l[0])-(seme.l[1]-seme.l[0]))+Math.abs((l[2]-l[1])-(seme.l[2]-seme.l[1]))
  const orizzontale=Math.abs(Math.log((dx+.65)/(seme.dx+.65)))
  const verticale=Math.abs(Math.log((dy+.65)/(seme.dy+.65)))
  if (luce>Math.max(14,.2*seme.l[1]) || cromia>9 || rilievo>23 || Math.max(orizzontale,verticale)>.7) return Infinity
  const andamento=Math.abs(gradiente-seme.gradiente)/(24+Math.abs(seme.gradiente)*.4)
  return luce/22+cromia/9+rilievo/32+orizzontale+verticale+andamento+estranei*8
}

function sovrapposti([left,right,tl,bl,tr,br], [x0,x1,y0,y1,y2,y3]) {
  let xMin=Math.max(left,x0), xMax=Math.min(right,x1)
  if (xMax<=xMin) return false
  const quota=(x,l,r,a,b)=>a+(b-a)*(x-l)/(r-l)
  const differenza=(x,a,b,c,d)=>quota(x,left,right,a,b)-quota(x,x0,x1,c,d)
  // Entrambe le differenze devono essere positive allo stesso valore di x.
  for (const [a,b,c,d,segno] of [[bl,br,y0,y2,1],[tl,tr,y1,y3,-1]]) {
    const min=segno*differenza(xMin,a,b,c,d), max=segno*differenza(xMax,a,b,c,d)
    if (min<=0 && max<=0) return false
    if (min>=0 && max>=0) continue
    const zero=xMin+(xMax-xMin)*min/(min-max)
    if (min<0) xMin=zero
    else xMax=zero
  }
  return xMax>xMin
}

function maschera(x,y,{w,h,pendenza,variazione}) {
  return [x,x+w,y,y+h,y+pendenza,y+pendenza+h+variazione]
}

// Trapezi con i lati verticali: x a sinistra/destra, y in alto/basso per ciascun lato.
// Conserva il seme e restituisce meno di numero quando i candidati sono troppo diversi.
export function cercaCampioni(immagine, seme, numero, {escludi=[]}={}) {
  const {width,height,data}=immagine
  if (!Number.isInteger(width) || !Number.isInteger(height) || width<1 || height<1 || data.length!==4*width*height) throw Error('Immagine RGBA non valida')
  if (!Number.isInteger(numero) || numero<0) throw Error('Numero di campioni non valido')
  const valida=(m,minima)=>{
    if (!Array.isArray(m) || m.length!==6 || !m.every(Number.isFinite)) return false
    const [left,right,tl,bl,tr,br]=m
    return left>=0 && right<=width-1 && Math.min(tl,tr)>=0 && Math.max(bl,br)<=height-1 && Math.min(right-left,bl-tl,br-tr)>=minima
  }
  if (!valida(seme,4)) throw Error('Maschera iniziale fuori immagine o troppo piccola')
  if (!escludi.every(m=>valida(m,1))) throw Error('Maschera di esclusione non valida')
  if (escludi.some(m=>sovrapposti(seme,m))) throw Error('Il campione iniziale attraversa una zona esclusa')
  if (numero<=1) return numero?[seme]:[]
  const pixel=canali(immagine)
  const semeIntero=seme.map(Math.round)
  const modello=forma(semeIntero,1,0,width)
  const riferimento=caratteristiche(pixel,semeIntero[2]*width+semeIntero[0],modello)
  if (!riferimento) return [seme]
  const {l,r,b}=riferimento
  const coloreCompatibile=(y,c1,c2)=>y>=l[0]-22 && y<=l[2]+24 && c1>=r[0]-7 && c1<=r[2]+7 && c2>=b[0]-7 && c2<=b[2]+7
  const candidati=[]
  const provate=new Set()
  for (const scala of [1,.87,1.10]) for (const rotazione of [0,-.045,.045]) {
    const f=forma(seme,scala,rotazione,width)
    const firma=[f.w,f.h,f.pendenza,f.variazione].join(',')
    if (Math.min(f.w,f.h,f.h+f.variazione)<4 || provate.has(firma)) continue
    provate.add(firma)
    const passoX=Math.max(2,Math.min(12,Math.floor(f.w/10)))
    const passoY=Math.max(2,Math.min(12,Math.floor(f.h/8)))
    for (let y=-f.minima;y+f.massima<height;y+=passoY) for (let x=0;x+f.w<width;x+=passoX) {
      const p=y*width+x
      let diversi=0
      for (const d of f.centro) {
        if (!coloreCompatibile(pixel.luce[p+d],pixel.rosso[p+d],pixel.blu[p+d]) && ++diversi>1) break
      }
      if (diversi>1) continue
      const m=maschera(x,y,f)
      if (sovrapposti(m,seme) || escludi.some(e=>sovrapposti(m,e))) continue
      const c=caratteristiche(pixel,p,f,coloreCompatibile)
      if (!c) continue
      const costo=distanza(riferimento,c)+Math.abs(1-scala)*1.5+Math.abs(rotazione)*2
      if (costo<2.1) candidati.push({m,costo})
    }
  }
  candidati.sort((a,b)=>a.costo-b.costo)
  const scelti=[seme]
  for (const {m} of candidati) {
    if (scelti.length===numero) break
    if (!scelti.some(s=>sovrapposti(m,s))) scelti.push(m)
  }
  return scelti
}
