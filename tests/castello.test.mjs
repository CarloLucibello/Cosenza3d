import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { quotaModello, triangoli } from '../scripts/ciclo/misure.mjs'
import { addCastle } from '../src/castle.ts'

const yaw=11*Math.PI/180, corte=384
const mondo=(x,z)=>[-78.62+x*Math.cos(yaw)+z*Math.sin(yaw),346.31-x*Math.sin(yaw)+z*Math.cos(yaw)]
const muro=(da,a)=>({da:mondo(...da),a:mondo(...a),basso:380,alto:400})

// Metres from the left end of the wall and above the courtyard, found together in two or three photographs of 1 May 2022: docs/castello.md.
const letti=[
  ['fronte nord',[.9,-35.6],[-24.6,-35.6],[[14.88,12.34,'cima'],[12.59,10.17,'cima'],[25.2,9.05,'cima'],[3.68,8.26,'sporge'],[3.68,6.28,'rientra'],[7.5,8.24,'sporge'],[7.5,5.91,'rientra'],[11.4,8.21,'sporge'],[11.4,6.25,'rientra']]],
  ['muro della corte',[-22.6,-12.9],[3.35,-12.9],[[9.47,12.94,'cima'],[.2,9.94,'cima'],[25.8,10.11,'cima'],[7.97,3.69,'sporge'],[14,4.4,'sporge'],[14,2.08,'rientra']]],
  ['ala est',[3.35,-12.9],[3.35,23.3],[[19.72,9.39,'cima'],[22.49,9.33,'cima']]],
  ['ruderi',[1.05,18.4],[-20.75,18.4],[[13.65,3.31,'sporge'],[4.65,1.75,'rientra'],[4.39,4.21,'sporge']]],
]

test('I muri del Castello hanno le quote lette nelle foto',()=>{
  const scene=new THREE.Scene()
  addCastle(scene,()=>380)
  for (const [nome,da,a,quote] of letti) {
    const list=triangoli(scene,muro(da,a),1.5,[-6,3])
    for (const [s,y,tipo] of quote) {
      const q=quotaModello(list,{s,y:corte+y,tipo,finestra:.6})
      assert.ok(q!==null && Math.abs(q-corte-y)<.2,`${nome}, ${tipo} a ${s} m: ${q===null?'assente':(q-corte).toFixed(2)} invece di ${y}`)
    }
  }
})
