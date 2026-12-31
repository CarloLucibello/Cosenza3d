import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { esitoFronte, inquadratura, raggruppa, riepilogo } from '../scripts/ciclo.mjs'
import { SCARTO, contaMetri, tratti } from '../scripts/ciclo/metri.mjs'
import { frontiMisurati, muro, quotaModello, quoteDi, riscontri, sulMuro, triangoli } from '../scripts/ciclo/misure.mjs'
import { asseSezioni, preparaSezioni, sezioniInFoto, visibileDallaCamera } from '../scripts/ciclo/sezioni.mjs'
import { leggiCoppie } from '../scripts/confronti.mjs'
import { citta } from '../scripts/facciate/citta.mjs'
import { ottica, parete } from '../scripts/facciate/geometria.mjs'
import { accoppia, pagina } from '../scripts/prima-dopo.mjs'

const vicino=(a,b,e=.02)=>assert.ok(Math.abs(a-b)<=e,`${a} invece di ${b}`)

// A gabled front 12 m wide, looking south: eaves at 10, ridge at 13, a door frame, a cornice, a landing and a cross.
function facciata() {
  const scene=new THREE.Scene(), group=new THREE.Group(), box=(x0,x1,y0,y1,z0,z1)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0)); mesh.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2); group.add(mesh)
  }
  const points=list=>list.map(p=>new THREE.Vector2(...p)), shape=new THREE.Shape(points([[0,0],[12,0],[12,10],[6,13],[0,10]]))
  // A bell opening beside the ridge must not pass for the top of the wall.
  shape.holes.push(new THREE.Path(points([[5.3,10.4],[5.3,11.6],[5.7,11.6],[5.7,10.4]])))
  group.add(new THREE.Mesh(new THREE.ShapeGeometry(shape)))
  box(5.2,5.8,10.3,11.7,-.7,-.55)
  box(4,8,4.2,4.6,0,.3)
  box(5,7,5.5,5.8,0,.5)
  box(3,9,0,.6,0,2)
  box(5.95,6.05,13.2,14.4,-.05,.05)
  const far=new THREE.Mesh(new THREE.BoxGeometry(12,30,1)); far.userData.beyond=100; group.add(far)
  group.position.set(100,240,50)
  scene.add(group)
  return triangoli(scene,{da:[100,50],a:[112,50]})
}

test('Le quote del modello si leggono sui bordi, non dove la foto le vorrebbe',()=>{
  const list=facciata(), quota=(tipo,s,y,altro)=>quotaModello(list,{tipo,s,y,...altro})
  vicino(quota('cuspide',6,252.2),253)
  vicino(quota('cima',.1,249.2),250.05)
  vicino(quota('sporge',6,243.5,{finestra:1}),244.2)
  // The cornice stands out more than the frame, which is closer to the photograph.
  vicino(quota('rientra',6,244.9),245.8)
  vicino(quota('piano',6,240.2),240.6)
  assert.equal(quota('rientra',6,248,{finestra:.5}),null,'una quota inventata sul muro liscio')
  assert.equal(quota('cima',20,250),null)
})

test('Un pixel torna sul punto del muro da cui viene',()=>{
  const wall={da:[100,50],a:[112,50]}, camera={pose:[108,242,75,-12,8],fov:50,roll:2}, size=[1200,900]
  for (const [s,y] of [[1,241],[6,250],[11,246]]) {
    const p=sulMuro(camera,size,wall,ottica(camera,size).pixel(parete(wall).punto([s,y])))
    vicino(p.s,s,1e-6); vicino(p.y,y,1e-6)
  }
})

test('Le quote annotate a San Gaetano sono quelle di docs/foto-citta/prova.md',()=>{
  const attese={'Colmo del timpano':261.4,Gronda:258.85,'Centro del rosone':255.8,'Cornice del portale':250.4,'Colmo della porta':248.9,Soglia:244.2}
  const fronti=frontiMisurati().filter(f=>f.livelli && f.id.startsWith('gaetano-'))
  assert.equal(fronti.length,2)
  for (const f of fronti) for (const {nome,foto,gioco} of quoteDi(f)) { vicino(foto,attese[nome],.2); assert.equal(gioco,null) }
})

test('Un fronte incompatibile si ferma e non mostra quote',()=>{
  const fronti=new Map(frontiMisurati().map(f=>[f.id,f])), quote=[{nome:'Gronda',scarto:0}]
  const fermo=esitoFronte(fronti.get('bilotti-centro'),quote)
  assert.match(fermo.ferma,/larghezza/)
  assert.deepEqual(fermo.quote,[])
  const buono=esitoFronte(fronti.get('gaetano-chiesa-piazza'),quote)
  assert.equal(buono.ferma,null)
  assert.equal(buono.gronda,'compatibile')
  assert.deepEqual(buono.quote,quote)
  // Moving the camera by a few metres is enough.
  const f=fronti.get('gaetano-chiesa-piazza'), [x,...pose]=f.foto.camera.pose
  assert.ok(riscontri({...f,foto:{...f.foto,camera:{...f.foto.camera,pose:[x-6,...pose]}}}).ferma)
})

test('La posa misurata prevale su quella stimata del manifesto e le viste vicine usano una sola build',()=>{
  const viste=leggiCoppie().filter(c=>['gaetano-scala','gaetano-piazza','castello-portico'].includes(c.id)).map(c=>inquadratura(c)), per=Object.fromEntries(viste.map(v=>[v.id,v]))
  const {foto}=frontiMisurati().find(f=>f.id==='gaetano-chiesa-scala')
  assert.deepEqual(per['gaetano-scala'].camera.pose,foto.camera.pose)
  assert.deepEqual(per['gaetano-scala'].camera.size,[1200,1600])
  assert.equal(per['castello-portico'].misurata,false)
  assert.deepEqual(per['castello-portico'].fronti,[])
  assert.deepEqual(raggruppa(viste).map(g=>g.viste.map(v=>v.id)),[['castello-portico'],['gaetano-scala','gaetano-piazza']])
})

test('La sezione in foto taglia la carreggiata alla cornice e lascia vuoto un bordo interno incerto',()=>{
  const tratto={da:[0,0],a:[1,0],sezioni:[{metro:0,carreggiata:4,
    sinistra:{cordolo:-2,rialzoCm:15,interno:-3,conflitto:true},destra:{cordolo:2,rialzoCm:15}},
  {metro:1,motivo:'Incrocio o raccordo sulla sezione.'}]}
  const [{metro,segni,segmenti}]=sezioniInFoto(tratto,{pose:[0,100.5,0,0,0],fov:60},[960,640],()=>100)
  assert.equal(metro,0)
  assert.deepEqual(segni.map(s=>s.tipo),['carreggiata','cordolo'])
  assert.ok(segni[1].pixel[1]<segni[0].pixel[1])
  const strada=segmenti.find(s=>s.tipo==='carreggiata')
  assert.deepEqual(strada.pixel[0],segni[0].pixel)
  vicino(strada.pixel[1][1],640,1e-8)
  assert.ok(!segmenti.some(s=>s.tipo==='marciapiede'))
})

test('Le sezioni del rilievo di Loreto e Misasi si proiettano senza completare i lati mancanti',()=>{
  const {ground}=citta(), size=[1500,1200]
  for (const [nome,progressive] of [['Piazza Loreto',[10,80]],['Via Riccardo Misasi',[20,50,80]]]) {
    const tratto=preparaSezioni(asseSezioni(nome)), {da,a}=tratto, lunghezza=Math.hypot(a[0]-da[0],a[1]-da[1])
    for (const metro of progressive) {
      const [x,z]=da.map((v,i)=>v+(a[i]-v)*metro/lunghezza), pose=[x,ground(x,z)+60,z,0,-82]
      const proiezione=sezioniInFoto(tratto,{pose,fov:55,centro:[.51,.49]},size,ground).find(s=>s.metro===metro)
      assert.equal(proiezione.segni.filter(s=>s.tipo==='carreggiata').length,nome==='Piazza Loreto'?1:2)
      assert.ok(proiezione.segni.some(s=>s.tipo==='muro'))
      assert.ok(proiezione.segmenti.some(s=>s.tipo==='marciapiede'))
    }
  }
  assert.throws(()=>asseSezioni('-10,,-9,-9'),/Indica Piazza Loreto/)
  assert.throws(()=>asseSezioni('-10,-10,-10,-10'),/Indica Piazza Loreto/)
})

test('La facciata davanti alla camera nasconde i punti dietro di sé, compresi quelli del suo retro',()=>{
  const tratto={da:[0,-2],a:[0,-18],limite:30}, camera={pose:[0,101,0,0,0]}
  const edificio={ring:[[-2,-5],[2,-5],[2,-14],[-2,-14]],h:10}, visibile=visibileDallaCamera(tratto,camera,()=>100,[edificio])
  assert.ok(visibile([0,100,-5.01]),'il segno sul piede della facciata visibile resta')
  assert.ok(!visibile([0,100,-14]),'il retro della stessa sagoma resta coperto')
  assert.ok(!visibile([0,100,-18]),'la strada dietro la sagoma resta coperta')
  assert.ok(visibile([14,100,-18]),'la strada accanto alla sagoma resta in campo')
})

const giro=(quote,altro={})=>({giro:1,inizio:'2026-12-30T10:00:00.000Z',secondi:{totale:20.3},viste:[{id:'gaetano-piazza'}],
  fronti:[{id:'gaetano-chiesa-piazza',nome:'Chiesa',larghezza:'compatibile',gronda:'compatibile',ferma:null,quote,...altro}]})

test('Un muro è verificato solo con posa confermata e quote entro la tolleranza nell’ultimo giro',()=>{
  const fronti=frontiMisurati(), key='fcc7662e4a8c46dd-2:3/1', si=giro([{nome:'Gronda',scarto:SCARTO}]), no=giro([{nome:'Gronda',scarto:-.6}])
  assert.deepEqual([...tratti(fronti,[no,si],muro).keys()],[key])
  for (const giri of [[],[si,no],[giro([])],[giro([{nome:'Gronda',scarto:null}])],[giro([{nome:'Gronda',scarto:0}],{gronda:'incerto'})],[giro([{nome:'Gronda',scarto:0}],{ferma:'motivo'})]])
    assert.equal(tratti(fronti,giri,muro).size,0)
  assert.match(riepilogo([no]),/\| 1 \| 2026-12-30 10:00 \| gaetano-piazza \| 20,3 s \| Gronda −0,60 m \|/)
})

test('I metri di un tratto si dividono in tre conteggi che non si sovrappongono',()=>{
  // Two houses along a street: 10 m and 20 m of front. The backs look at no street.
  const casa=(id,x,w)=>({id,ring:[[x,0],[x+w,0],[x+w,-60],[x,-60]]}), edifici=[casa('a',0,10),casa('b',30,20)], vie=[{nome:'Via Prova',tratti:[[[-50,8],[100,8]]]}]
  const dati={edifici,vie,destinazione:id=>({tipo:id==='a'?'dedicato':'generico'}),verificati:new Map([['a/0',[[0,4],[2,6]]]])}
  assert.deepEqual(contaMetri([-10,-70,60,10],dati),{totale:30,verificati:6,descritti:4,stimati:20,muri:2})
  assert.deepEqual(contaMetri([-10,-70,20,10],{...dati,verificati:undefined}),{totale:10,verificati:0,descritti:10,stimati:0,muri:1})
  assert.equal(contaMetri([-10,-70,60,10],{...dati,via:'Altra via'}).totale,0)
  assert.equal(contaMetri([-10,-70,60,10],{...dati,letto:id=>id==='b'}).stimati,0)
})

test('La pagina affianca le viste comuni e scrive le definizioni',()=>{
  const {viste,sole}=accoppia(['a.jpg','a-gioco.jpg','b.png','note.txt'],['a-gioco.jpg','c.jpg'])
  assert.deepEqual(viste,[{id:'a',prima:'a-gioco.jpg',dopo:'a-gioco.jpg'}])
  assert.deepEqual(sole,['b','c'])
  const html=pagina({titolo:'<Via>',rect:[0,0,10,10],viste,sole,modifiche:['Porta & soglia'],conto:{totale:30,verificati:6,descritti:4,stimati:20,muri:2}})
  assert.match(html,/&lt;Via&gt;/)
  assert.match(html,/Porta &amp; soglia/)
  for (const testo of ['posa misurata','pose stimate','dal generatore','6 m','20%']) assert.ok(html.includes(testo),testo)
})
