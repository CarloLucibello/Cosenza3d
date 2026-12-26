import * as THREE from 'three'
import { random, type Ground } from '../geo.ts'
import type { Place } from '../places.ts'
import { Kit, paint } from '../places/kit.ts'
import { addPlants, kinds, plant } from '../vegetation.ts'
import { palazzi } from './palazzo.ts'
import type { Block, Palazzo } from './types.ts'

/** Block between Via Macallè and the lane to the south. The front comes from a photo of March 2026, the roof garden with its pool from the aerial view of 2025. */
const garden:Palazzo={
  name:'Palazzo con giardino pensile, Corso Mazzini',
  ring:[[-470.92,-1104.19],[-464.74,-1081.76],[-478.92,-1076.67],[-479.37,-1078.2],[-490.52,-1074.95],[-492.57,-1080],[-494.73,-1079.18],[-495.62,-1081.83],[-497.83,-1089.62],[-498.59,-1093.49]],
  ground:4.6, floor:3.16, floors:4,
  look:{wall:'#dedace',trim:'#e6e3da',base:'#cfcabd',shutters:null,blind:'#d9d4c6',rail:'solid',railColor:'#d6d2c5',front:3.5},
  sides:{
    0:{shops:'SSSPSS',rows:['SSSSSS','CCCCCC']},
    1:{shops:'SS.W',rows:['SS.W','C..W']},
    2:{rear:true},3:{rear:true},4:{rear:true},5:{rear:true},6:{rear:true},
    9:{rows:['WCCWCCWW']},
  },
  roof:{kind:'flat',color:'#a7907a',attic:1.05},
}
export const block:Block={replace:['99f7fb752eeb4bbc-0'],palazzi:[garden,{
  name:'Palazzo bianco, Via Marini Serra',
  ring:[[-495.62,-1081.83],[-503.67,-1079.17],[-502.38,-1075.54],[-499.59,-1076.74],[-497.06,-1067.47],[-508.03,-1065],[-510.23,-1072.91],[-515.58,-1071.72],[-518.15,-1062.84],[-533.03,-1059.44],[-526.99,-1081.26],[-503.17,-1090.28],[-502.28,-1087.63],[-497.83,-1089.62]],
  ground:4.4, floor:4.52, floors:5,
  look:{wall:'#d9d3c6',trim:'#ebe7dd',shutters:null,blind:'#cfc6b2',rail:'bars',railColor:'#5a5652'},
  sides:Object.fromEntries([0,1,2,3,4,5,6,7,8,11,12].map(i=>[i,{rear:true}])),
  roof:{kind:'flat',color:'#c9c6be',attic:.9},
}]}

function terrace(ground:Ground) {
  const k=new Kit(), rand=random(9977), {ring}=garden
  const y=ring.reduce((sum,p)=>sum+ground(...p),0)/ring.length+garden.ground+garden.floors*garden.floor+.05
  k.cap('lawn',[[-478.6,-1100],[-471.9,-1102.5],[-466.4,-1083.2],[-475.4,-1080.2],[-477,-1086.5]],y+.06)
  k.add('rim',new THREE.CylinderGeometry(3.9,3.9,.3,28),new THREE.Matrix4().makeTranslation(-481.4,y+.12,-1088.6))
  k.add('pool',new THREE.CylinderGeometry(3.45,3.45,.3,28),new THREE.Matrix4().makeTranslation(-481.4,y+.16,-1088.6))
  for (const [x,z,dm] of [[-473,-1094,34],[-472.4,-1090.4,26],[-470.6,-1086.8,38],[-474.8,-1097.4,22],[-468.9,-1085.2,24],[-478.6,-1098.4,20]] as const)
    addPlants([plant(x,y,z,dm>30?kinds.broadleaf:kinds.shrub,dm,rand)])
  return k.build({lawn:paint(0x6d8a48,'smooth'),rim:paint(0xd8cbb4,'smooth'),pool:paint(0x57aebb,'smooth')})
}

export default {name:'giardino-pensile',replace:block.replace,build:(ground,_,mobile)=>{
  const model=palazzi([block],ground,mobile)
  model.object.add(terrace(ground))
  return model
}} satisfies Place
