import * as THREE from 'three'
import type { BuildingPart } from '../../../buildings.ts'
import { random, type Ground, type Obstacle } from '../../../geo.ts'
import { addPlants, kinds, plant } from '../../../vegetation.ts'
import { accendi } from '../../../lampade.ts'
import { weather } from '../../../materials.ts'
import type { Place } from '../../../places.ts'
import { facciata } from '../../facciata.ts'
import { Kit, paint } from '../../kit.ts'
import type { Face } from '../../profili.ts'
import { corpoRilevato, finestra, materiali } from './borgo.ts'
import { gradinate, orientaPietre, selciato } from './gradinate.ts'

const est = '628f9be131c84e2f-1'
const sud = 'ab007215880747f5-0:1', scala = '7006d74cb5584841-0:2'
const lati: Record<string, Record<number, number>> = {
  [est + ':16']: {7: 1, 8: 2},
  [est + ':14']: {4: 3},
  [est + ':15']: {0: 1, 1: 3},
  [scala]: {2: 5, 3: 2},
  [sud]: {2: 8, 3: 2},
}

function lanterna(f: Face, x: number, y: number) {
  f.block('ferro',x,y,.055,.34,.141)
  f.block('ferro',x,y+.25,.055,.057,.65)
  f.block('marmo',x,y+.29,.196,.38,.72,.53)
  for (const z of [y+.26, y+.67]) f.block('ferro',x,z,.324,.056,.78,.47)
  for (const s of [-1,1]) f.block('ferro',x+s*.119,y+.29,.028,.38,.73,.697)
  f.block('ferro',x,y+.712,.154,.11,.69,.56)
  const [u,v] = f.at(x,.68)
  accendi('hung',[u,y+.5,v],{radius:11})
}

function balcone(f: Face, x: number, y: number, mobile: boolean) {
  f.block('pietra',x,y-.171,1.96,.14,.76)
  for (const z of [y+.05,y+.96]) f.block('ferro',x,z,1.88,.044,.74,.675)
  for (const s of [-1,1]) {
    f.block('ferro',x+s*.91,y+.96,.038,.044,.73)
    f.block('ombra',x+s*.66,y-.42,.147,.25,.49)
    f.block('ferro',x+s*.91,y,.047,.97,.74,.68)
  }
  for (let j = -5; j <= 5; j++) f.panel('ferro',x+.151*j,y-.03,.025,1,.71)
  if (!mobile) for (const s of [-1,1]) for (let j = 0; j < 5; j++)
    f.block('ferro', x+s*.91, y, .021, .99, .138*j+.05, .138*j+.015)
}

// Il fronte a levante ha il piano terreno bugnato e due ordini di finestre separati da una fascia.
function palazzo(f: Face, n: number, y: number, h: number, mobile: boolean) {
  const passo = f.width/n
  f.block('bugnato',0,y-.81,f.width,3.54,.085)
  f.block('costa',0,y+2.72,f.width,.102,.167)
  f.block('marmo',0,y+2.81,f.width,.135,.21)
  f.block('pietra',0,y+5.88,f.width,.098,.142)
  f.block('marmo',0,h-.23,f.width,.14,.27)
  for (let i=0; i<n; i++) {
    const x = (i - (n-1)/2) * passo
    f.panel('pietra',x,y-.27,1.65,2.84,.12,.32)
    f.panel('fondo',x,y-.26,1.36,2.71,.155,.31)
    f.panel(i % 2 ? 'legno':'ferro',x,y-.12,1.19,2.47,.168,.26)
    f.block('costa',x,y+.08,1.53,.125,.32)
    for (const s of [-1,1]) f.panel('ombra',x+s*.072,y+1,.028,.148,.181)
    finestra(f,x,y+3.68,1.13,1.84,mobile,i%2===0)
    finestra(f,x,y+6.78,1.07,1.05,mobile)
    if (i%2===0) f.panel('legno',x,y+6.79,1.01,1.03,.099)
    const p = x + passo/2 - .24
    f.block('marmo',p,y+2.94,.39,h-y-3.3,.102)
    for (const z of [y+2.97,h-.46]) f.block('pietra',p,z,.53,.134,.159)
  }
  f.block('ferro',-f.width/2+.134,y,.068,h-y-.22,.157)
}

function disegnaCasa(k: Kit, b: BuildingPart, ground: Ground, mobile: boolean) {
  const parete = b.id === sud ? 'avorio' : b.id === scala ? 'calce':'bianco'
  const { quota, ostacolo } = corpoRilevato(k, b, ground, parete)
  for (let i = 0; i < b.ring.length; i++) {
    const a = b.ring[i], d = b.ring[(i+1)%b.ring.length]
    if (b.party?.includes(i)) continue
    const f = facciata(k,a,d,0), h = Math.min(quota(...a),quota(...d))
    if (f.width < 2.34) continue
    const note = lati[b.id][i], n = note ?? Math.max(1,Math.round(f.width/3.7))
    if (b.id.startsWith(est) && note && !(b.id.endsWith(':15') && i === 1)) {
      palazzo(f, n, 485.05, h, mobile)
      if (b.id.endsWith(':15')) lanterna(f, f.width/2-.28, 488.12)
      continue
    }
    const piani = h - ground(...f.at(0)) > 8.67 ? 2 : 1
    f.block('pietra',0,h-.29,f.width,.093,.12)
    f.block('costa',0,h-.16,f.width,.15,.29)
    for (let j = 0; j < n; j++) {
      const x = (j - (n-1)/2)*f.width/n, y = ground(...f.at(x))
      const balconata = note && (b.id === sud || b.id === scala && i === 3 && j === 0)
      for (let p = 0; p < piani; p++) {
        const lungo = !!balconata && !p
        const base = h - (lungo ? 2.87 : 2.36) - p * 3.11
        if (base < y + 1.5) continue
        finestra(f,x,base,1.12,lungo ? 2.27 : 1.71,mobile)
        if (lungo) balcone(f,x,base,mobile)
      }
      if (note && y < h - 2.36 - (piani-1)*3.11 - 2.18) {
        f.panel('costa',x,y-.46,1.83,2.99,.052,.56)
        f.panel('fondo',x,y-.44,1.54,2.84,.08,.56)
        f.panel('legno',x,y-.34,1.33,2.62,.105,.51)
      }
    }
    if (b.id === scala && i === 3) lanterna(f, -f.width/2+.27,489.15)
    if (b.id === sud && i === 2) lanterna(f, f.width*.25,488.35)
  }
  return ostacolo
}

export default {
  name: 'Piazza degli Eroi a Rende',
  replace: Object.keys(lati),
  build(ground,buildings,mobile) {
    const k = new Kit(), obstacles: Obstacle[] = []
    for (const b of buildings) if (Object.hasOwn(lati,b.id)) obstacles.push(disegnaCasa(k,b,ground,mobile))
    gradinate(k,obstacles,ground,mobile)
    const rand = random(1857)
    addPlants([
      plant(-6746.74,ground(-6746.74,-4544.34)-.15,-4544.34,kinds.conifer,141,rand,1,49),
      plant(-6724.94,ground(-6724.94,-4562.56)-.15,-4562.56,kinds.broadleaf,108,rand,1,44),
    ])
    const object = k.build({ ...materiali(), avorio:paint(0xdbccba), bianco:paint(0xd8d4c8),
      bugnato:weather(new THREE.MeshLambertMaterial({color:0xb8ab99}),'stone'),
      laterizio:weather(new THREE.MeshLambertMaterial({color:0xa66e55}),'brick'),
      bronzo:paint(0x4c514e,'smooth'), targa:paint(0xabaaa4,'smooth'), pietrame:weather(new THREE.MeshLambertMaterial({color:0xaa9e90}),'bank'), selciato:selciato(), lastra:paint(0xa6a198,'stone') })
    orientaPietre(object)
    return {object,obstacles}
  },
} satisfies Place
