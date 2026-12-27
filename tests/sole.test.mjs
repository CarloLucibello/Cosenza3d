import assert from 'node:assert/strict'
import test from 'node:test'
import { clockTime, readTime, sunAt } from '../src/sun.ts'

const degrees=({altitude,bearing})=>[altitude,bearing].map(a=>a*180/Math.PI)
const near=(value,expected,message)=>assert.ok(Math.abs(value-expected)<.1,message+': '+value)

test('Il sole è nella posizione calcolata per la foto della confluenza, 8 marzo 2026 alle 12:30:28',()=>{
  const [altitude,bearing]=degrees(sunAt(12+30/60+28/3600,'2026-03-08'))
  near(altitude,45.56,'Altezza')
  near(bearing,188.83,'Azimut')
})

test('In aprile vale l’ora legale: il sole passa a sud verso le 13 e resta alto per tutto il cursore',()=>{
  assert.ok(degrees(sunAt(12.75))[1]<180 && degrees(sunAt(13))[1]>180)
  for (const hour of [8,18]) assert.ok(degrees(sunAt(hour))[0]>18,'Altezza alle '+hour)
  assert.ok(degrees(sunAt(18,'2026-12-21'))[0]>7.99,'In inverno il sole resta sopra l’orizzonte')
})

test('Ora e giorno si leggono dall’indirizzo e i valori errati non contano',()=>{
  const read=query=>readTime(new URLSearchParams(query))
  assert.deepEqual(read(''),{hour:9,day:'2026-04-22'})
  assert.deepEqual(read('ora=17:30&giorno=2026-03-08'),{hour:17.5,day:'2026-03-08'})
  assert.equal(read('ora=22').hour,18)
  assert.deepEqual(read('ora=tardi&giorno=ieri'),read(''))
  assert.equal(clockTime(9.25),'9:15')
})
