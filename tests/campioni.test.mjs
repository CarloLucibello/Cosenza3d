import { deepEqual, equal, ok, throws } from 'node:assert/strict'
import { test } from 'node:test'
import { cercaCampioni } from '../scripts/materiali/campioni.mjs'

function foto() {
  const width=254, height=130, data=new Uint8ClampedArray(width*height*4)
  for (let p=0;p<data.length;p+=4) data.set([27,29,32,255],p)
  function superficie(x,y,colore) {
    for (let j=0;j<40;j++) for (let i=0;i<45;i++) {
      const p=4*((y+j)*width+x+i)
      data.set([...colore(i,j),255],p)
    }
    return [x,x+45,y,y+40,y,y+40]
  }
  const mattone=(i,j)=>{
    const grana=(i*17+j*11)%5-2
    const giunto=j%7===0?19:0
    return [160+grana-giunto,113+grana-giunto,83+grana-giunto]
  }
  const seme=superficie(8,10,mattone)
  const simili=[superficie(72,10,mattone),superficie(136,10,mattone)]
  superficie(200,10,()=>[155,108,78])
  superficie(8,75,(i,j)=>[44+j,75+i,115+j])
  superficie(72,75,(i,j)=>[34+i%24,60+(i*j)%47,22+j%17])
  superficie(136,75,(i,j)=>mattone(i,j).map(c=>c*.55))
  superficie(200,75,(i,j)=>i<17 || i>28?mattone(i,j):[43,39,36])
  return {immagine:{width,height,data},seme,simili}
}

function dentro([left,right,tl,bl,tr,br], [x0,x1,y0,y1]) {
  return left>=x0-1 && right<=x1+1 && Math.min(tl,tr)>=y0-1 && Math.max(bl,br)<=y1+1
}

test('trova la stessa finitura e si astiene sulle superfici diverse o coperte',()=>{
  const {immagine,seme,simili}=foto()
  const risultati=cercaCampioni(immagine,seme,8)
  equal(risultati.length,3)
  deepEqual(risultati[0],seme)
  for (const superficie of simili) equal(risultati.filter(r=>dentro(r,superficie)).length,1)
  deepEqual(cercaCampioni(immagine,seme,8),risultati)
  deepEqual(cercaCampioni(immagine,seme,2),risultati.slice(0,2))
})

test('esclude le aperture indicate dal chiamante',()=>{
  const {immagine,seme,simili}=foto()
  const risultati=cercaCampioni(immagine,seme,8,{escludi:[simili[0]]})
  equal(risultati.length,2)
  ok(dentro(risultati[1],simili[1]))
  throws(()=>cercaCampioni(immagine,seme,2,{escludi:[seme]}),/zona esclusa/)
  throws(()=>cercaCampioni(immagine,seme,2,{escludi:[[1,2]]}),/esclusione non valida/)
})

test('gestisce il campione singolo e rifiuta coordinate fuori immagine',()=>{
  const {immagine,seme}=foto()
  deepEqual(cercaCampioni(immagine,seme,0),[])
  deepEqual(cercaCampioni(immagine,seme,1),[seme])
  throws(()=>cercaCampioni(immagine,[-1,...seme.slice(1)],2),/Maschera iniziale/)
})
