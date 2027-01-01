import * as THREE from 'three'
import { random, type Ground, type Obstacle } from '../../../geo.ts'
import { weather } from '../../../materials.ts'
import { freeAfterUpload, side } from '../../../telefono.ts'
import { facciata } from '../../facciata.ts'
import { offset, type Kit, type P2, type P3 } from '../../kit.ts'
import { castello as c } from './borgo.ts'

function cubetti() {
  if (typeof document === 'undefined') return null
  const tela = document.createElement('canvas'), rand = random(1857)
  const n = side(512)
  tela.width = tela.height = n
  const g = tela.getContext('2d')!
  g.scale(n / 4.8, n / 4.8)
  g.fillStyle = '#9b9891'
  g.fillRect(0,0,4.8,4.8)
  // File di cubetti con giunti sfalsati. Il bordo chiaro segue il ventaglio di posa.
  for (let fila = 0; fila < 48; fila++) {
    const y = fila / 10
    for (let col = -1; col <= 48; col++) {
      const x = (col + (fila % 2) / 2) / 10
      const arco = (u: number) => .17 * Math.cos(Math.PI * u / .8)
      const tono = 147 + Math.floor(68 * rand()) + (fila % 12 ? 0 : 47)
      g.fillStyle = 'rgb(' + tono + ',' + (tono - 2) + ',' + (tono - 6) + ')'
      for (const z of [y, y > 2.4 ? y - 4.8 : y + 4.8]) {
        g.beginPath()
        g.moveTo(x + .005, z + arco(x) + .006)
        g.lineTo(x + .098, z + arco(x + .1) + .004)
        g.lineTo(x + .094, z + arco(x + .1) + .096)
        g.lineTo(x + .003, z + arco(x) + .095)
        g.closePath()
        g.fill()
      }
    }
  }
  const map = freeAfterUpload(new THREE.CanvasTexture(tela), tela)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  map.colorSpace = THREE.SRGBColorSpace
  map.userData.local = true
  return map
}

export const selciato = () => weather(new THREE.MeshLambertMaterial({ color: 0xb6b0ad, map: cubetti() }), 'plaster')

// Un unico orientamento anche dove cambia la pendenza tra un triangolo e il successivo.
export function orientaPietre(object: THREE.Group) {
  const mesh = object.getObjectByName('selciato') as THREE.Mesh
  const { position, uv } = mesh.geometry.attributes
  const [x0,z0] = c.p2(0,0), [x1,z1] = c.p2(1,0), u = x1 - x0, v = z1 - z0
  for (let i = 0; i < uv.count; i++) {
    const x = position.getX(i) - x0, z = position.getZ(i) - z0
    uv.setXY(i, (x * u + z * v) / 4.8, (z * u - x * v) / 4.8)
  }
}

function piazza(k: Kit, ostacoli: Obstacle[], ground: Ground) {
  const vertice = (x: number, z: number): P3 => {
    const [u,v] = c.p2(x,z)
    const margine = x < 27.76 && z < 12 ? .214 : .121
    return [u, ground(u,v) + margine, v]
  }
  const colonne = [23.86,24.49,25.2,25.9,26.67,27.2,27.76,29.3,31.2,33.2,35.6,37.92,40.22]
  const file = [-1.52,0,1.3,2.9,4.8,6,7.2,8.4,9.5,11.38,13.7,15.7,18.05,20.23,22.64,25.57]
  for (let i = 1; i < colonne.length; i++) for (let j = 1; j < file.length; j++) {
    const x = colonne[i-1], y = colonne[i], z = file[j-1], w = file[j]
    if (x < 27.76 && z >= 20.23) continue
    const a = vertice(x,z), b = vertice(y,z), d = vertice(x,w), e = vertice(y,w)
    k.walkable('selciato',ostacoli,a,b,e)
    k.walkable('selciato',ostacoli,a,e,d)
    const ciglio = (l: P3, r: P3) =>
      k.face('costa', [l[2]-r[2],0,r[0]-l[0]], l,r,[r[0],r[1]-.35,r[2]],[l[0],l[1]-.35,l[2]])
    if (j === 1) ciglio(b,a)
    if (j === file.length - 1 || w === 20.23 && x < 27.76) ciglio(d,e)
    if (i === 1 || x === 27.76 && z >= 20.23) ciglio(a,d)
    if (i === colonne.length - 1) ciglio(e,b)
  }
}

function lapide(k: Kit, ostacoli: Obstacle[], mobile: boolean) {
  const ring = c.rect(17.94,23.91,-.33,13.7)
  k.prism('calce', ring, 483, 493.96, 'costa')
  k.band('pietra', ring, 493.89, 494.06, .05)
  ostacoli.push({ ring, top: 494.06 })
  const f = facciata(k, c.p2(23.91,12.76), c.p2(23.91,0), 0)
  f.block('ferro', 0, 488.07, 2.89, 4.18, .16)
  f.block('bronzo', 0, 488.83, 2.04, 2.93, .22)
  f.panel('targa', 0, 488.94, 1.83, 2.68, .234)
  f.block('ferro', 0, 487.97, 3.08, .15, .41)
  for (const x of [-1.08, 0, 1.08]) {
    f.relief('bronzo', [[x-.14,487.98],[x+.14,487.98],[x+.07,487.52],[x-.07,487.52]], .32, -.035)
    f.oval('ferro',x,487.77,.076,.084,.337,8)
  }
  for (const s of [-1, 1]) f.block('targa', .65*s, 488.38, .56, .28, .23, .15)
  f.block('ombra', 0, 487.79, 3.04, .23, .196, -.036)
  if (mobile) return
  for (const x of [-.57, 0, .57]) for (let i = 0; i < 29; i++)
    f.panel('bronzo', x, 489.14 + i * .064, .315 + .143 * Math.abs(Math.sin(i*31.7+x)), .021, .251)
  for (let i=0; i<5; i++) f.panel('bronzo',0,491.07+i*.082,.85-.08*i,.026,.26)
  for (const y of [488.52,492]) for (let i = -7; i <= 7; i++)
    f.oval('bronzo', i*.158, y+.038*(i%2), .126, .065, .264, 6)
  for (const s of [-1, 1]) for (let i = 0; i < 19; i++)
    f.oval('bronzo', s * (1.13 + .045 * (i % 2)), 488.55 + i * .19, .073, .16, .257, 6)
  f.oval('bronzo', 0, 488.41, .19, .26, .32)
}

export function gradinate(k: Kit, ostacoli: Obstacle[], ground: Ground, mobile: boolean) {
  piazza(k, ostacoli, ground)
  lapide(k, ostacoli, mobile)
  const gradino = (ring: P2[], bottom: number, top: number, piano: string) => {
    k.prism('costa', ring, bottom, top, piano)
    ostacoli.push({ ring, top, tread: true })
  }
  const terrazza = 496.02
  const bordo = (x: number) => 17.74 + 1.63 * (1-(x/10.3)**2)
  const curvaFronte = (d: number) => Array.from({length: 17}, (_,i) => {
    const x = 10.3 * (i/8-1)
    return c.p2(x, bordo(x)+d)
  })
  gradino([c.p2(-10.3,-.08), ...curvaFronte(0), c.p2(10.3,-.08)], 488, terrazza, 'selciato')
  for (let i = -5; i <= 5; i++)
    k.cap('pietra', c.rect(i*1.94-.082,i*1.94+.082,6.53,bordo(i*1.94)-.16), terrazza+.011)
  for (let i = 0; i < 6; i++)
    k.cap('pietra', c.rect(-10.3,10.3,7.08+i*1.94,7.24+i*1.94), terrazza+.017)
  k.cap('pietra', c.rect(-5.38,5.38,18.43,18.57), terrazza+.017)
  for (let i = 0; i < 7; i++) {
    const y = terrazza + (7 - i) * .18
    const curva = (d: number) => Array.from({length: 21}, (_, j) => {
      const x = (j-10)*.781
      return c.p2(x, Math.max(.02, 1.76 + 1.13*i - .048*x*x - d))
    })
    const ring = [c.p2(-7.81,-.05), ...curva(0), c.p2(7.81,-.05)]
    gradino(ring, y - .18, y, 'selciato')
    k.cap('marmo', [...curva(0), ...curva(.162).reverse()], y+.011)
  }
  const scala = (a: number, b: number, z0: number, z1: number, n: number, base: number) => {
    const alzata = (terrazza - base) / n
    const x = (i: number) => a + (b-a)*i/n
    for (let i = 0; i < n; i++) {
      const y = terrazza - i * alzata, u = x(i), v = x(i+1)
      gradino(c.rect(u,v,z0,z1), y - 3.8, y, 'lastra')
      k.cap('pietra', c.rect(v, v - Math.sign(v-u)*.071, z0,z1), y+.012)
    }
    // Copertina continua. I quattro gradini per tratto limitano l'errore del volume di collisione.
    for (const z of [z0, z1 - .25]) for (let i = 0; i < n; i += 4) {
      const ring = c.rect(x(i),x(i+4),z,z+.25), top = terrazza - i * alzata + .91
      const [x0, z0] = ring[0], [x1, z1] = ring[1], dx = x1-x0, dz = z1-z0
      const bordo = (u: number,v: number) => top - 4*alzata*((u-x0)*dx + (v-z0)*dz)/(dx*dx+dz*dz)
      k.walls('pietrame',ring, top-4.1, (u,v) => bordo(u,v)-.115)
      k.walls('costa',ring, (u,v) => bordo(u,v)-.115, bordo)
      k.face('pietra',[0,1,0], ...ring.map(([u,v]): P3 => [u,bordo(u,v),v]))
      ostacoli.push({ring,top})
    }
  }
  scala(10.3,27.76,13.7,17.74,56,485.87)
  gradino(c.rect(27.76,28.08,13.7,17.74), 485.12, 485.87, 'lastra')
  scala(-10.3,-17.64,8.5,13.5,16,493.59)
  const parapetto = [...curvaFronte(-.29),...curvaFronte(.073).reverse()]
  for (const ring of [parapetto, c.rect(-10.3,-10,13.5,17.46), c.rect(10,10.3,6.02,13.7)]) {
    k.prism('pietrame',ring,489.6,496.53)
    k.prism('laterizio',ring,496.53,496.91,'costa')
    k.band('laterizio',ring,496.78,496.95,.064)
    k.cap('costa',offset(ring,.065),496.96)
    ostacoli.push({ring,top:496.96})
  }
}
