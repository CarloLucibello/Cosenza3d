import assert from 'node:assert/strict'
import test from 'node:test'
import { dawnAt, fullDay, hourAt } from '../src/crepuscolo.ts'
import { clockTime, hourOf, moonAt, readTime, sunAt } from '../src/sun.ts'

const degrees=({altitude,bearing})=>[altitude,bearing].map(a=>a*180/Math.PI)
const near=(value,expected,message)=>assert.ok(Math.abs(value-expected)<.1,message+': '+value)

test('Il sole è nella posizione calcolata per la foto della confluenza, 8 marzo 2026 alle 12:30:28',()=>{
  const [altitude,bearing]=degrees(sunAt(12+30/60+28/3600,'2026-03-08'))
  near(altitude,45.56,'Altezza')
  near(bearing,188.83,'Azimut')
})

test('In aprile vale l’ora legale: il sole passa a sud verso le 13, sorge dopo le 6 e tramonta prima delle 20',()=>{
  assert.ok(degrees(sunAt(12.75))[1]<180 && degrees(sunAt(13))[1]>180)
  assert.ok(Math.abs(hourOf(0,true)-6.2)<.1 && Math.abs(hourOf(0,false)-19.6)<.1)
  for (const hour of [0,3,5,22,24]) assert.ok(degrees(sunAt(hour))[0]<-10,'Notte alle '+hour)
  assert.ok(degrees(sunAt(17,'2026-12-21'))[0]<0,'In dicembre alle 17 è già tramontato')
  assert.ok(Math.abs(degrees(sunAt(24))[0]-degrees(sunAt(0,'2026-04-23'))[0])<1e-9,'La mezzanotte chiude il giorno')
})

test('La luna sta di fronte al sole: sale dopo il tramonto e a mezzanotte è alta a sud',()=>{
  const [altitude,bearing]=degrees(moonAt(24.9))
  assert.ok(altitude>30 && Math.abs(bearing-180)<3)
  assert.ok(degrees(moonAt(20.5))[0]>8 && degrees(moonAt(5.5))[0]>5)
})

test('Fra un’ora e l’altra la luce non salta e di giorno resta quella piena',()=>{
  const full={...hourAt(12,{}),dusk:0,mirror:[1,1,1]}
  assert.equal(hourAt(fullDay,full),full)
  for (let h=0;h<24;h+=1/12) {
    const [a,b]=[h,h+1/12].map(hour=>hourAt(degrees(sunAt(hour))[0],full,dawnAt(hour)))
    for (const [name,value] of Object.entries(a)) [value].flat().forEach((v,i)=>{
      const change=Math.abs(v-[b[name]].flat()[i])
      assert.ok(change<.16,`${name} alle ${clockTime(h)}: ${change}`)
    })
  }
})

test('Ora e giorno si leggono dall’indirizzo e i valori errati non contano',()=>{
  const read=query=>readTime(new URLSearchParams(query))
  assert.deepEqual(read(''),{hour:17.75,day:'2026-04-22'})
  assert.deepEqual(read('check=1'),{hour:9,day:'2026-04-22'})
  assert.deepEqual(read('ora=17:30&giorno=2026-03-08'),{hour:17.5,day:'2026-03-08'})
  assert.equal(read('ora=22').hour,22)
  assert.equal(read('ora=31').hour,24)
  assert.deepEqual(read('ora=tardi&giorno=ieri'),read(''))
  assert.equal(clockTime(9.25),'9:15')
})
