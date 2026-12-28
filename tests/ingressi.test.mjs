import assert from 'node:assert/strict'
import test from 'node:test'
import { ingresso, leggiProspetti, usaStrade } from '../src/prospetto.ts'

const roads=[[[[0,0],[60,0]],6],[[[60,60],[60,0]],6],[[[0,0],[60,60]],2]]
const wall=x=>({a:[x-1.5,-8],b:[x+1.5,-8],normal:[0,1]})
const house=(id,era=12)=>({id,lato:0,tipo:'fronte',era})
const bay={width:3,ground:'P',column:'C',top:'W',floors:3,exceptions:[0,0]}

test('Alla svolta la variante vale fino a 100 m di strada e ignora le scorciatoie pedonali',()=>{
  for (const z of [45,46]) {
    usaStrade(roads)
    assert.equal(ingresso(house('a:1'),wall(5),[bay],false),undefined)
    assert.equal(ingresso(house('a:2'),wall(4),[bay],false),undefined)
    const side={a:[68,z-1.5],b:[68,z+1.5],normal:[-1,0]}
    assert.deepEqual(ingresso(house('b'),side,[bay],false),z===45?{door:0,choice:'F'}:undefined)
  }
})

test('Il portale a due ante richiede una campata adatta alla sua larghezza',()=>{
  for (const [width,choice] of [[2.3,undefined],[2.5,'F'],[4.2,'E']]) {
    usaStrade(roads)
    const same=[{...bay,width}]
    assert.equal(ingresso(house('a'),wall(5),same,false),undefined)
    assert.equal(ingresso(house('b'),wall(15),same,false)?.choice,choice)
  }
})

test('Le campate si leggono dalla strada, comprese le eccezioni ai piani visibili',()=>{
  usaStrade(roads)
  const window={...bay,ground:'W',width:2.8}
  assert.equal(ingresso(house('a'),wall(5),[window,bay],false),undefined)
  assert.equal(ingresso(house('b'),wall(10),[{...bay,exceptions:[1,0]},window],true),undefined)
  assert.equal(ingresso(house('c'),wall(15),[{...bay,width:3.3},window],true),undefined)
  assert.deepEqual(ingresso(house('d',9),wall(20),[{...bay,exceptions:[0,0,1]},window],true),{door:0,choice:'Q'})
})

test('Le varianti restano ingressi, rispettano le foto e si fermano quando non c’è un’alternativa',()=>{
  usaStrade(roads)
  leggiProspetti({visto:{0:{ground:'P'}}})
  const next=id=>ingresso(house(id),wall(12),[bay],false)?.choice
  assert.deepEqual(['a','visto:2','b','c','d'].map(next),[undefined,undefined,'F','E',undefined])
  leggiProspetti(undefined)
  usaStrade(roads)
  assert.equal(next('a'),undefined)
  assert.equal(ingresso({...house('b'),cieco:true},wall(22),[bay],false),undefined)
  assert.equal(ingresso({...house('b'),tipo:'fianco'},wall(22),[bay],false),undefined)
  assert.equal(ingresso(house('b'),wall(22),[{...bay,ground:'W'}],false),undefined)
})
