import * as THREE from 'three'
import { quad, type Facades, type Wall } from '../../buildings.ts'
import { facadeGroup, Mason, type Front } from '../../corso/palazzo.ts'
import type { Side } from '../../corso/types.ts'
import { dist, random, type Ground, type Point } from '../../geo.ts'
import { angolo, seta, sud, type DividedFront } from './schede.ts'
import { drawDetails } from './dettagli.ts'
import { plaster } from './intonaco.ts'

const color=(value:string)=>new THREE.Color(value)

function face(a:Point,b:Point,side:Side & {wall:string}):Front {
  const length=dist(a,b)
  return {points:[a,b],length,at:[0,length],normals:[[(a[1]-b[1])/length,(b[0]-a[0])/length]],
    side,look:side,plain:false,yard:false}
}

function build(m:Mason,f:Front,ground:Ground,foot:number,level:number,shops:number,floors:number,top:number,flat=false) {
  const floor=(top-level-shops)/floors
  m.front(f,{ground:shops,street:level,floor,floors,roof:{kind:flat?'flat':'gable'}},level,top,ground,random(92),foot)
  if (!shops) for (const batch of [m.skin.panels,m.skin.shell]) m.panel(batch,f,0,f.length,foot,level,0,color(f.look.wall),.76)
  return floor
}

// The footprint can span several houses. Close each one separately under the measured roof planes.
function sections({a,b}:Wall,cuts:number[],tops:number[],width:number,m:Mason) {
  const length=dist(a,b), split=length-width
  const at=(s:number):Point=>[a[0]+(b[0]-a[0])*s/length,a[1]+(b[1]-a[1])*s/length]
  const x=cuts.map(t=>t*length)
  function height(s:number) {
    const k=x.findIndex((v,i)=>i>0 && v>=s)
    return tops[k-1]+(tops[k]-tops[k-1])*(s-x[k-1])/(x[k]-x[k-1])
  }
  return (right:boolean,side:Side & {wall:string})=>{
    const start=right?split:0, end=right?length:split
    const f=face(at(start),at(end),side), [nx,nz]=f.normals[0]
    const profile=[start,...x.filter(s=>s>start && s<end),end]
    const top=Math.min(...profile.map(height)), wall=color(side.wall)
    for (let i=1;i<profile.length;i++) {
      const l=profile[i-1],r=profile[i],p=height(l),q=height(r)
      if (Math.max(p,q)-top<.001) continue
      const point=(s:number,y:number)=>m.point(f,s-start,y,0)
      quad(m.skin.walls,point(l,top),point(r,top),point(r,q),point(l,p),wall,[nx,0,nz])
    }
    return {f,top}
  }
}

function divided(spec:DividedFront,ground:Ground,mobile:boolean):Record<string,Facades> {
  return {[spec.id]:{[spec.index]:(wall,foot,cuts,tops)=>{
    const m=new Mason(!mobile), part=sections(wall,cuts,tops,spec.width,m)
    const {f,top}=part(true,spec.side)
    const level=spec.floor===undefined?ground(...wall.b):Math.max(foot,top-spec.floors*spec.floor)
    const floor=build(m,f,ground,foot,level,spec.ground,spec.floors,top)
    const levels={street:level,foot,roof:top,first:level+spec.ground,floor,floors:spec.floors}
    plaster(m,f,foot,top,spec.surface)
    if (spec.beforeNeighbour) drawDetails(m,f,levels,spec.beforeNeighbour)
    const {neighbour}=spec, {f:left,top:eave}=part(false,neighbour.side)
    build(m,left,ground,foot,neighbour.atFoot?foot:level,spec.ground,neighbour.floors,eave,neighbour.atFoot)
    if (spec.neighbourDetails) drawDetails(m,left,levels,spec.neighbourDetails)
    drawDetails(m,f,levels,spec.details)
    return facadeGroup(m,mobile,true)
  }}}
}

export function riformaSud(ground:Ground,mobile:boolean) {
  return divided(sud,ground,mobile)
}

export function lungocrati(ground:Ground,mobile:boolean) {
  return divided(seta,ground,mobile)
}

type Casa = Side & { wall:string, shops:string, rows:string[], first:number }

/** A wall of the old town drawn from its record, or two houses side by side: `width` is the one on the right. */
const disegna=(ground:Ground,mobile:boolean)=>(right:Casa,left?:Casa,width?:number):Facades[number]=>(wall,foot,cuts,tops)=>{
  const m=new Mason(!mobile), part=sections(wall,cuts,tops,width??dist(wall.a,wall.b),m)
  const draw=(side:Casa,last:boolean)=>{
    const {f,top}=part(last,{frames:'#483730',rail:'iron',railColor:'#38312b',brackets:true,
      balconyOut:.59,balconyWidth:1.9,trim:'#dacbb4',head:2.31,bands:true,base:null,boards:false,...side})
    const level=Math.min(...f.points.map(p=>ground(...p)))
    build(m,f,ground,foot,level,side.first,side.rows.length,top)
  }
  if (left) draw(left,false)
  draw(right,true)
  return facadeGroup(m,mobile,false)
}

/** Largo Dionesalvi and the corner palace on the little square below it, from the photographs of 1 January 2027. */
export function telesio(ground:Ground,mobile:boolean):Record<string,Facades> {
  const casa=disegna(ground,mobile), cultura={wall:'#e6dac2',trim:'#f4efe3',frames:'#6b3f26',bands:false,rustic:false}
  return {
    '37ab3237bb5d477b-0:12': {
      3:casa({...cultura,first:5.1,shops:'QQQ',shopOpenings:[1.95,2.2,1.95],rows:['CCC','WWW'],openingWidths:[1.4,1.4,1.4],
        balconyOut:.95,hood:true,rollers:['000','777'],storeys:[{head:3.3},{head:3.1,sill:1.5,hood:false}]}),
      4:casa({...cultura,frames:'#3f2a22',first:4.4,shops:'WQ.',shopOpenings:[.8,1.5],rows:['DB.','D..','...'],bayWidths:[2.3,2.7,3.3],
        shopWidths:[2.3,2.7,3.3],openingWidths:[1,1.55,1],balconyWidth:2.2,balconyOut:.55,brackets:false,storeys:[{head:2.75}]},
        {...cultura,first:5.1,shops:'Q',shopOpenings:[1.25],rows:['W','.'],openingWidths:[.95],sill:.35,storeys:[{head:2.9}]},8.3),
    },
    'a1a3a7366d644f2b-0:1': {
      5:casa({wall:'#a88f68',brick:true,trim:'#c9b288',quoins:'#c6ab7c',base:'#c2ab83',frames:'#4a3a30',first:4.35,shops:'AAAA',
        shopOpenings:[2.5,2.5,2.5,2.5],shopAwnings:[null,null,null,null],rows:['WWWW','BBBB','WWWW'],openingWidths:[1.25,1.25,1.25,1.25],
        shutters:'#6f5f50',shutterPanels:false,balconyWidth:2.35,balconyOut:.75,bands:false,rollers:['7777','9999','7077'],
        storeys:[{head:2.75,sill:.15},{head:2.9},{head:2.1,sill:.6}]}),
    },
  }
}

export function piazze(ground:Ground,mobile:boolean):Record<string,Facades> {
  const casa=disegna(ground,mobile)
  const angolo={wall:'#e4cbb6',trim:'#ddcbb9',first:3.32,balconyWidth:2,balconyOut:.51}
  return {
    '08d9a52e0f004926-0:4': {
      2:casa({wall:'#e4d1b3',first:3.18,shops:'G.',shopWidths:[4,2.4],rows:['B.','CC','CC'],
        bayWidths:[3.7,2.7],balconyWidth:2.7,hood:true,rollers:['0','02','04'],
        storeys:[undefined,{balconyOut:1.12,railBase:{height:.77,color:'#515c42'}},{balconyOut:1.12}]},
        {wall:'#d7b6ac',first:3.15,shops:'P.',rows:['DD','WW','BD'],bands:false,sill:.58,
          openingWidths:[1.15,1.08],rollers:['80','00','07']},6.65),
    },
    '65c88bd2534f486a-0:3': {
      // A dark fascia over the two shop windows on the left, a striped awning on the bar (C3D-51F2A76B, foto 3, 4).
      2:casa({...angolo,shops:'QSS',shopAwnings:[null,'#d9be5a',null],rows:['WWW','BBB','DDD'],frames:'#4a3026',hood:true,
        shopOpenings:[2.35,2.9,2.9],rollers:['200','010','301']},
        {...angolo,shops:'SS',rows:['WW','BB','DD'],frames:'#4a3026',hood:true,shopAwnings:[null,null],
          fascia:{labels:['CIRCOLO DEL POPOLO'],color:'#d8dde6',background:'#1d2533',start:.3},shopOpenings:[2.95,2.9],rollers:['01','00','00']},11.3),
      3:casa({...angolo,first:3.04,shops:'W.PQ',rows:['W.DD','..BB','..DD'],bayWidths:[4.1,2.8,3.2,3],
        shopWidths:[4.1,2.8,3.2,3],airConditioners:[[2],[3]],shopAwnings:[null,null,null,null]}),
    },
    '65c88bd2534f486a-0:1': {
      0:casa({wall:'#eadcc6',first:3.1,shops:'QHHQAQA',rows:['W..WW.WW','WWWWWWWW'],bands:false,
        shopOpenings:[1.72,1.6,1.6,1.73,1.55,1.7,1.55],sill:.59,
        openingWidths:Array(8).fill(.94),bayWidths:[4.1,2,2.4,2.8,2,3.6,2.1,3.76],head:2.24,
        rollers:['7..77.77','76777767'],trim:'#c6b29a',shutters:'#74513a',shutterPanels:true}),
    },
    // The neoclassical palace on Piazza dei Valdesi: rusticated ground floor, balconies in stone, arched windows under the cornice (C3D-E014CA93, foto 2, 3).
    '60820916aa634760-1:1': {
      3:casa({wall:'#dccaa6',trim:'#eee2c8',base:'#c8b68f',rustic:true,first:5,shops:'WPW',shopOpenings:[1.5,1.9,1.5],
        rows:['BBB','AAA','WWW'],rail:'stone',railColor:'#d9cdb4',balconyOut:.6,balconyWidth:1.7,bands:true,hood:true,frames:'#5a4636'}),
    },
    // Two houses in one wall: a narrow one on the left with a stone portal and three floors, then the palace with three arches in rustication
    // (C3D-60BA0E48, foto 16, 17, 18).
    '6cffee83a52043ad-1:5': {
      1:casa({wall:'#ccab79',first:4.59,shops:'HQP',rows:['DDD','BBB','BBB','WWW'],hood:true,
        trim:'#d7c7af',quoins:'#c6b49b',base:'#ceba9b',rustic:true,head:2.79,balconyWidth:2.5,
        balconyOut:.78,shopOpenings:[2.16,1.5,1.85],storeys:[{wall:'#bda781'},{wall:'#a78f69'},
          {wall:'#a0835d'},{wall:'#ab9268',sill:1.05,head:2.18,hood:false}],airConditioners:[[0],[2]]},
        {wall:'#ccab79',first:4.59,shops:'Q',rows:['D','B','B'],hood:true,trim:'#d7c7af',quoins:'#c6b49b',base:'#ceba9b',rustic:true,
          head:2.79,balconyWidth:2.6,balconyOut:.8,shopOpenings:[3],storeys:[{wall:'#bda781'},{wall:'#a78f69'},{wall:'#a0835d'}]},10.6),
    },
  }
}

export function salita(a:Point,b:Point,ground:Ground,roof:number,floors:number,mobile:boolean) {
  const m=new Mason(!mobile), f=face(a,b,angolo.side)
  const street=ground(...b), first=street+angolo.ground, foot=Math.min(street,ground(...a))-1.7
  const floor=build(m,f,ground,foot,street,angolo.ground,floors,roof,true)
  drawDetails(m,f,{street,foot,roof,first,floor,floors},angolo.details)
  return facadeGroup(m,mobile,false)
}
