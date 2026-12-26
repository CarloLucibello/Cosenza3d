import * as THREE from 'three'
import { outline, type Building } from '../buildings.ts'
import { dist, rad, type Ground, type Point } from '../geo.ts'
import { frame, type Frame } from '../places/kit.ts'
import { nearestWalk, telesio, walkAt } from './route.ts'
import { addLanterns } from './lanterns.ts'

export type Frontage = { f: Frame, y: number, along: number }
type Vertex = [number, number, number]
type UvBox = [left: number, bottom: number, right: number, top: number]

const words = ['SARTORIA', 'LIBRERIA', 'SPEZIE', 'CERAMICHE', 'BOTTEGA', 'LIQUORI', 'CUOIO', 'ANTICHITÀ']
const limestone = new THREE.Color('#d7c6a5')
const wornStone = new THREE.Color('#9c8668')
const wood = new THREE.Color('#4b3326')
const timber = new THREE.Color('#8a5a36')
const dark = new THREE.Color('#252725')
const awnings = [new THREE.Color('#a44f3d'), new THREE.Color('#58715a'), new THREE.Color('#c0a05c')]

function frontageAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const ctx = canvas.getContext('2d')!

  words.forEach((word, i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 64
    ctx.fillStyle = ['#463b32', '#30453c', '#574438', '#4b4a3e'][i % 4]
    ctx.fillRect(x, y, 512, 64)
    ctx.strokeStyle = '#d5c29a'
    ctx.lineWidth = 4
    ctx.strokeRect(x + 7, y + 6, 498, 52)
    ctx.font = 'bold 36px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#f0e2c3'
    ctx.fillText(word, x + 256, y + 33, 470)
  })

  const kinds = ['libri', 'ceramiche', 'spezie', 'stoffe']
  kinds.forEach((kind, i) => {
    const x = i % 2 * 512, y = 256 + Math.floor(i / 2) * 384
    const grad = ctx.createLinearGradient(x, y, x + 512, y + 384)
    grad.addColorStop(0, ['#413b32', '#574438', '#463d31', '#4a3b32'][i])
    grad.addColorStop(1, ['#252a27', '#312921', '#292b24', '#282722'][i])
    ctx.fillStyle = grad
    ctx.fillRect(x, y, 512, 384)
    const vignette = ctx.createRadialGradient(x + 270, y + 165, 20, x + 270, y + 170, 390)
    vignette.addColorStop(0, 'rgba(230,194,125,.13)')
    vignette.addColorStop(1, 'rgba(0,0,0,.62)')
    ctx.fillStyle = vignette
    ctx.fillRect(x, y, 512, 384)
    ctx.fillStyle = '#211e19'
    ctx.fillRect(x + 34, y + 42, 444, 7)
    ctx.fillRect(x + 34, y + 208, 444, 8)
    ctx.fillRect(x + 34, y + 342, 444, 8)
    ctx.fillStyle = '#815d3d'
    ctx.fillRect(x + 29, y + 45, 9, 170)
    ctx.fillRect(x + 474, y + 45, 9, 170)

    if (kind === 'libri') {
      const palette = ['#9b563c', '#b08a4d', '#496451', '#67604a', '#8d7560', '#384949']
      for (let shelf = 0; shelf < 2; shelf++) {
        let bx = x + 54
        while (bx < x + 442) {
          const w = 17 + ((bx + shelf * 13) % 17)
          ctx.fillStyle = palette[Math.floor(bx / 8 + shelf) % palette.length]
          ctx.fillRect(bx, y + 72 + shelf * 151, w, 112)
          ctx.fillStyle = 'rgba(238,218,170,.28)'
          ctx.fillRect(bx + 3, y + 78 + shelf * 151, 2, 92)
          bx += w + 5
        }
      }
    } else if (kind === 'ceramiche') {
      for (let row = 0; row < 2; row++) for (let n = 0; n < 5; n++) {
        const px = x + 82 + n * 80, py = y + 191 + row * 146
        ctx.fillStyle = ['#c5aa7a', '#708071', '#bb8d6a', '#d2c19a'][n % 4]
        ctx.beginPath()
        ctx.moveTo(px + 8, py - 63)
        ctx.lineTo(px + 16, py - 54)
        ctx.quadraticCurveTo(px + 33, py - 45, px + 29, py - 13)
        ctx.quadraticCurveTo(px + 26, py, px + 8, py)
        ctx.quadraticCurveTo(px - 10, py, px - 13, py - 14)
        ctx.quadraticCurveTo(px - 17, py - 45, px, py - 54)
        ctx.lineTo(px + 8, py - 63)
        ctx.fill()
      }
    } else if (kind === 'spezie') {
      const colors = ['#bf984e', '#9d5137', '#65754a', '#c4b270', '#7b5736']
      for (let row = 0; row < 2; row++) for (let n = 0; n < 8; n++) {
        const px = x + 58 + n * 51, py = y + 111 + row * 151 + (n % 3) * 7
        ctx.fillStyle = '#c9b17d'
        ctx.fillRect(px + 8, py - 59, 29, 8)
        ctx.fillStyle = colors[n % colors.length]
        ctx.fillRect(px + 11, py - 51, 23, 49)
        ctx.fillStyle = '#d4c49d'
        ctx.fillRect(px + 15, py - 36, 15, 17)
        ctx.fillStyle = 'rgba(255,235,190,.25)'
        ctx.fillRect(px + 13, py - 47, 3, 37)
      }
    } else {
      const colors = ['#8d5743', '#788366', '#c2a266', '#51636a', '#a88571']
      for (let row = 0; row < 2; row++) for (let n = 0; n < 6; n++) {
        const px = x + 65 + n * 64, py = y + 69 + row * 136 + (n % 2) * 12
        ctx.fillStyle = colors[n % colors.length]
        ctx.fillRect(px, py, 48, 119)
        ctx.fillStyle = 'rgba(244,224,182,.3)'
        ctx.fillRect(px + 6, py + 8, 3, 100)
        ctx.fillStyle = '#87603d'
        ctx.fillRect(px - 3, y + 185, 55, 6)
      }
    }
    const sheen = ctx.createLinearGradient(x, y, x + 448, y + 232)
    for (const [t, alpha] of [[0,.20],[.34,.08],[.35,.22],[.42,.19],[.43,.08],[1,.04]])
      sheen.addColorStop(t, 'rgba(204,224,234,'+alpha+')')
    ctx.fillStyle = sheen
    ctx.fillRect(x, y, 512, 384)
  })

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function frontages(buildings: Building[], ground: Ground) {
  type Candidate = { building: Building, a: Point, normal: Point, x: number, z: number, distance: number, along: number }
  const start = nearestWalk(...telesio[0]).along, end = nearestWalk(...telesio.at(-1)!).along
  const candidates: Candidate[] = []
  for (const building of buildings) {
    if (building.h < 4.5) continue
    for (const {a,b,normal,shared} of outline(building.ring,false,building.party??[])) {
      if (shared || dist(a,b)<4.2) continue
      const x = (a[0]+b[0])/2, z = (a[1]+b[1])/2
      const {along,distance} = nearestWalk(x,z)
      if (along<start || along>end || distance>=10) continue
      const near = walkAt(along)
      if ((near.x-x)*normal[0]+(near.z-z)*normal[1] > .45*distance)
        candidates.push({building,a,normal,x,z,distance,along})
    }
  }
  const fronts: Frontage[] = [], edges = new Set<Point>(), used = new Set<Building>()
  for (let s = start+5; s < end-4; s += 9.5) {
    const options = candidates.filter(c => !used.has(c.building) && Math.abs(c.along-s)<7.5)
    const pick = options.sort((a,b) => a.distance-b.distance)[0]
    if (!pick) continue
    const {x,z,normal,along} = pick
    fronts.push({f:frame(x,z,Math.atan2(-normal[0],normal[1])/rad), y:ground(x,z), along})
    edges.add(pick.a)
    used.add(pick.building)
  }
  return {fronts,edges}
}

export function addShops(scene: THREE.Scene, ground: Ground, buildings: Building[]) {
  const {fronts,edges} = frontages(buildings,ground)
  if (!fronts.length) return edges
  const solid: number[] = [], colors: number[] = [], faces: number[] = [], uv: number[] = []
  const brass = new THREE.Color('#b9934f')
  function quad(a: Vertex, b: Vertex, c: Vertex, d: Vertex, finish: THREE.Color | UvBox) {
    if (finish instanceof THREE.Color) {
      solid.push(...a,...b,...c,...a,...c,...d)
      for (let i=0;i<6;i++) colors.push(finish.r,finish.g,finish.b)
    } else {
      const [u,v,s,t] = finish
      faces.push(...a,...b,...c,...a,...c,...d)
      uv.push(u,v,s,v,s,t,u,v,s,t,u,t)
    }
  }
  fronts.forEach(({f,y},i) => {
    const p = (x:number,h:number,out:number) => f.p3(-out,y+h,x)
    function panel(left:number,right:number,low:number,high:number,out:number,finish:THREE.Color|UvBox,depth=0) {
      const a=p(left,low,out), b=p(right,low,out), c=p(right,high,out), d=p(left,high,out)
      quad(a,b,c,d,finish)
      if (!depth || !(finish instanceof THREE.Color)) return
      const back=out-depth, e=p(left,low,back), g=p(right,low,back), j=p(right,high,back), k=p(left,high,back)
      quad(e,a,d,k,finish)
      quad(b,g,j,c,finish)
      quad(d,c,j,k,finish)
      quad(e,g,b,a,finish)
    }
    const sign=i%2?1:-1, door=sign*.98, display=-sign*.51
    const stone=i%3===0?limestone:wornStone
    const bottom=Math.min(ground(...f.p2(0,door-.5)),ground(...f.p2(0,door+.5)))-y-.06
    panel(door-.53,door+.53,bottom,2.54,.13,stone,.15)
    panel(door-.41,door+.41,bottom,2.42,.155,wood)
    panel(door-.026,door+.026,bottom,2.41,.174,timber,.02)
    for (const h of [.28,.96,2.22]) panel(door-.41,door+.41,h,h+.045,.175,timber,.025)
    const handle=door-sign*.29
    panel(handle-.02,handle+.02,1.04,1.21,.21,brass,.06)

    const l=display-.8, r=display+.8, word=i%words.length
    const cell=[3,0,2,1,1,2,3,1][word], u=cell%2*.5, t=.75-Math.floor(cell/2)*.375
    panel(l-.1,r+.1,.24,2.07,.15,stone,.17)
    panel(l-.04,r+.04,.35,1.98,.17,wood)
    panel(l,r,.39,1.94,.18,[u,t-.375,u+.5,t])
    panel(display-.018,display+.018,.38,1.95,.2,timber,.03)
    panel(l-.1,r+.1,.24,.34,.23,stone,.08)
    const s=word%2*.5, v=1-Math.floor(word/2)*.0625
    panel(l-.11,r+.11,2.22,2.68,.17,dark,.19)
    panel(l-.08,r+.08,2.25,2.65,.18,[s,v-.0625,s+.5,v])

    if (i%4===1) for (let k=0;k<8;k++) {
      const a=l-.1+k*.225, b=a+.225, color=k%2?limestone:awnings[i%3]
      quad(p(a,2.16,.05),p(b,2.16,.05),p(b,2,.8),p(a,2,.8),color)
      panel(a,b,1.9,2,.8,color)
    }
  })

  function mesh(name:string,positions:number[],material:THREE.Material) {
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
    g.computeVertexNormals()
    const m=new THREE.Mesh(g,material)
    m.name=name
    m.castShadow=m.receiveShadow=true
    scene.add(m)
    return g
  }
  const frames=mesh('Portoni e telai delle botteghe',solid,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}))
  frames.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  const signs=mesh('Insegne e vetrine',faces,new THREE.MeshLambertMaterial({map:frontageAtlas()}))
  signs.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  addLanterns(scene,fronts)
  return edges
}
