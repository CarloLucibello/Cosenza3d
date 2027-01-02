import * as THREE from 'three'
import { outline, type BuildingPart, type Facades } from '../buildings.ts'
import { dist, rad, type Ground, type Point } from '../geo.ts'
import { frame, type Frame } from '../places/kit.ts'
import { osservato } from '../prospetto.ts'
import { nearestWalk, telesio, walkAt } from './route.ts'
import { addLanterns } from './lanterns.ts'
import { freeAfterUpload, side } from '../telefono.ts'

export type Frontage = { f: Frame, y: number, along: number, right: boolean, edge: Point, letto: boolean }
type Vertex = [number, number, number]
type UvBox = [left: number, bottom: number, right: number, top: number]

const words = ['RISTORANTE LA REGINA', 'FEDERICO MAZZEI', 'ANTICA SALUMERIA', 'SARTORIA', 'LIBRERIA', 'SPEZIE', 'CERAMICHE', 'BOTTEGA']
const genericWords = ['SARTORIA', 'LIBRERIA', 'SPEZIE', 'CERAMICHE', 'BOTTEGA']
const limestone = new THREE.Color('#d7c6a5')
const wornStone = new THREE.Color('#9c8668')
const wood = new THREE.Color('#4b3326')
const timber = new THREE.Color('#8a5a36')
const dark = new THREE.Color('#252725')
const roller = new THREE.Color('#77736b')
// The photograph of the salumeria is in black and white: only light and dark are read there, the hues are guesses.
const marble = new THREE.Color('#a4957f'), walnut = new THREE.Color('#6a5040'), board = new THREE.Color('#574739'), slat = new THREE.Color('#86705a'), carved = new THREE.Color('#7c624b')
const room = new THREE.Color('#5a4c3e'), lit = new THREE.Color('#c9bb9c'), counter = new THREE.Color('#9d9485')
const awnings = [new THREE.Color('#a44f3d'), new THREE.Color('#58715a'), new THREE.Color('#c0a05c')]

// Eight signs at full size on top, then the four window displays, at half size on phones where nobody reads their goods.
export function atlasLayout() {
  const k = side(1, .5), w = 512 * k, h = 384 * k, perRow = 1024 / w
  const height = 256 + Math.ceil(4 / perRow) * h
  const display = (cell: number): UvBox => {
    const x = cell % perRow * w, top = 256 + Math.floor(cell / perRow) * h
    return [x / 1024, 1 - (top + h) / height, (x + w) / 1024, 1 - top / height]
  }
  const sign = (cell: number): UvBox => [cell % 2 * .5, 1 - (Math.floor(cell / 2) + 1) * 64 / height, cell % 2 * .5 + .5, 1 - Math.floor(cell / 2) * 64 / height]
  return { k, w, h, perRow, height, display, sign }
}

function frontageAtlas({ k, w: cellW, h: cellH, perRow, height }: ReturnType<typeof atlasLayout>) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = height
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
    // Three slabs of veined stone in a dark frame, as in telesio-salumeria. The letters there are a script: italics stand in for it.
    if (word === 'ANTICA SALUMERIA') {
      ctx.fillStyle = '#2f231b'
      ctx.fillRect(x, y, 512, 64)
      for (const [left, width, text, size] of [[6, 92, 'dal 1950', 19], [106, 300, 'Antica Salumeria', 38], [414, 92, 'Telesio', 24]] as const) {
        ctx.fillStyle = '#a3937f'
        ctx.fillRect(x + left, y + 5, width, 54)
        for (let v = 0; v < width / 5; v++) {
          ctx.fillStyle = v * 7 % 3 ? 'rgba(92,72,54,.22)' : 'rgba(240,228,208,.2)'
          ctx.fillRect(x + left + v * 41 % (width - 30), y + 7 + v * 17 % 50, 12 + v * 13 % 18, 1.5)
        }
        ctx.font = `italic ${size}px Georgia, serif`
        ctx.fillStyle = '#f3ead6'
        ctx.fillText(text, x + left + width / 2, y + 34, width - 10)
      }
    }
  })

  const kinds = ['libri', 'ceramiche', 'spezie', 'stoffe']
  kinds.forEach((kind, i) => {
    ctx.setTransform(k, 0, 0, k, i % perRow * cellW, 256 + Math.floor(i / perRow) * cellH)
    const x = 0, y = 0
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

  const texture = freeAfterUpload(new THREE.CanvasTexture(canvas), canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function frontages(buildings: BuildingPart[], ground: Ground, models: Record<string, Facades>) {
  type Candidate = { building: BuildingPart, lato: number, a: Point, normal: Point, x: number, z: number, distance: number, along: number, right: boolean }
  const start = nearestWalk(...telesio[0]).along, end = nearestWalk(...telesio.at(-1)!).along
  const candidates: Candidate[] = []
  for (const building of buildings) {
    if (building.h < 4.5) continue
    for (const [lato,{a,b,normal,shared}] of outline(building.ring,false,building.party??[]).entries()) {
      if (shared || dist(a,b)<4.2) continue
      const x = (a[0]+b[0])/2, z = (a[1]+b[1])/2
      const {along,distance} = nearestWalk(x,z)
      if (along<start || along>end || distance>=10) continue
      const near = walkAt(along)
      if ((near.x-x)*normal[0]+(near.z-z)*normal[1] > .45*distance) {
        const heading = walkAt(along).heading * rad
        const right = normal[0] * -Math.cos(heading) + normal[1] * -Math.sin(heading) < 0
        candidates.push({building,lato,a,normal,x,z,distance,along,right})
      }
    }
  }
  const fronts: Frontage[] = [], used = new Set<BuildingPart>()
  for (let s = start+5; s < end-4; s += 9.5) {
    const options = candidates.filter(c => !used.has(c.building) && Math.abs(c.along-s)<7.5)
    const pick = options.sort((a,b) => a.distance-b.distance)[0]
    if (!pick) continue
    const {x,z,normal,along,building} = pick
    fronts.push({f:frame(x,z,Math.atan2(-normal[0],normal[1])/rad), y:ground(x,z), along, right:pick.right, edge:pick.a, letto:!!osservato(building.id,pick.lato)?.ground || !!models[building.id]?.[pick.lato]})
    used.add(building)
  }
  return fronts
}

/** Returns the walls with a shopfront, by their first corner. `models` are the fronts described one by one, which have their own. */
export function addShops(scene: THREE.Scene, ground: Ground, buildings: BuildingPart[], models: Record<string, Facades> = {}) {
  const fronts = frontages(buildings,ground,models)
  if (!fronts.length) return new Set<Point>()
  const atlas = atlasLayout()
  const telesioAlong = nearestWalk(70,7).along
  const salumeriaAlong = nearestWalk(192.1,181).along
  const visibleTelesio = fronts.filter(front => front.right && Math.abs(front.along-telesioAlong)<45).sort((a,b) => a.along-b.along)
  const namedTelesio = visibleTelesio.filter(front => front.along>=telesioAlong-2)
  const shopSigns = new Map<Frontage,string>()
  if (namedTelesio[0]) shopSigns.set(namedTelesio[0], 'RISTORANTE LA REGINA')
  const mazzei = namedTelesio.find(front => front.along> (namedTelesio[0]?.along ?? telesioAlong)+7)
  if (mazzei) shopSigns.set(mazzei, 'FEDERICO MAZZEI')
  const salumeria = fronts.filter(front => !front.right && Math.abs(front.along-salumeriaAlong)<10).sort((a,b) => Math.abs(a.along-salumeriaAlong)-Math.abs(b.along-salumeriaAlong))[0]
  if (salumeria) shopSigns.set(salumeria, 'ANTICA SALUMERIA')
  const salumeriaNeighbor = salumeria && fronts.filter(front => !front.right && front.along>salumeria.along+5 && front.along<salumeria.along+30).sort((a,b) => a.along-b.along)[0]
  // Where a photograph has read the ground floor, or a model draws it, an invented shop would hide it.
  const shops = new Set(fronts.filter(front => !front.letto || front===salumeria || front===salumeriaNeighbor || shopSigns.has(front)))
  const solid: number[] = [], colors: number[] = [], faces: number[] = [], uv: number[] = []
  const glazing: number[] = []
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
  function pane(p:(x:number,h:number,out:number)=>Vertex,left:number,right:number,bottom:number,top:number,out:number) {
    const a=p(left,bottom,out), b=p(right,bottom,out), c=p(right,top,out), d=p(left,top,out)
    glazing.push(...a,...b,...c,...a,...c,...d)
  }
  fronts.forEach((front,i) => {
    if (!shops.has(front)) return
    const {f,y,along,right} = front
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
    const documentedShutter=right && Math.abs(along-telesioAlong)<45
    const documentedShopRow=!right && along>=salumeriaAlong-9 && along<salumeriaAlong+25
    const signText=shopSigns.get(fronts[i]) ?? (documentedShutter || documentedShopRow ? undefined : genericWords[i%genericWords.length])
    const isSalumeria=fronts[i]===salumeria
    const isSalumeriaNeighbor=fronts[i]===salumeriaNeighbor
    const doorSign=i%2?1:-1, door=doorSign*.98, display=-doorSign*.51
    const stone=i%3===0?limestone:wornStone
    const word=i%8
    const shelf=atlas.display([3,0,2,1,1,2,3,1][word])
    const left=display-.8, rightEdge=display+.8
    if (isSalumeria) {
      // Metres read on the frontal photograph, with the door 2.15 m high: a frame of carved wood stands out from the wall, the door is set back in it.
      const low=Math.min(ground(...f.p2(0,-1.8)),ground(...f.p2(0,1.8)))-y-.05
      for (const s of [-1,1]) {
        const at=(a:number,b:number):[number,number]=>s<0?[-b,-a]:[a,b]
        panel(...at(1.2,1.86),low,.32,.26,marble,.26)
        panel(...at(1.2,1.86),.32,2.96,.24,walnut,.24)
        panel(...at(1.27,1.79),.38,1.8,.255,board,.02)
        panel(...at(1.27,1.79),1.87,2.9,.25,wood,.01)
        for (let h=1.9;h<2.88;h+=.052) panel(...at(1.28,1.78),h,h+.03,.27,slat,.02)
        for (const x of [1.2,1.8]) panel(...at(x,x+.055),.32,2.96,.285,carved,.05)
        // Beside the open door a glazed leaf, with the goods on its shelves, over a wooden panel.
        panel(...at(.46,1.2),low,2.92,.1,walnut,.1)
        panel(...at(.56,.99),.5,2.07,.11,shelf)
        panel(...at(.56,.99),2.22,2.77,.11,lit)
        panel(...at(.56,.99),.16,.4,.115,board,.02)
        for (const [h,k] of [[.5,2.07],[2.22,2.77]]) pane(p,...at(.56,.99),h,k,.13)
      }
      panel(-.46,.46,low,2.15,.02,room)
      panel(-.46,.46,1.2,2.15,.03,lit)
      // The arch at the back of the room, the bottles under it and the counter.
      for (let k=0;k<8;k++) {
        const [a,b]=[k,k+1].map(j=>Math.PI*j/8), rim=(t:number,r:number)=>p(-.2-r*Math.cos(t),1.4+r*Math.sin(t),.04)
        quad(rim(a,0),rim(b,0),rim(b,.34),rim(a,.34),room)
      }
      panel(-.46,.46,.62,1.4,.045,atlas.display(2))
      panel(-.46,-.1,low,.98,.06,counter,.02)
      panel(-.46,.46,2.15,2.92,.1,walnut,.1)
      panel(-.36,.36,2.22,2.77,.11,lit)
      pane(p,-.36,.36,2.22,2.77,.13)
      panel(-1.2,1.2,2.8,2.96,.24,walnut,.24)
      panel(-1.88,1.88,2.96,3.05,.31,carved,.31)
      panel(-1.88,1.88,3.05,3.52,.25,walnut,.25)
      panel(-1.8,1.8,3.07,3.49,.26,atlas.sign(words.indexOf('ANTICA SALUMERIA')))
      panel(-1.9,1.9,3.52,3.6,.33,carved,.33)
    } else {
      const bottom=Math.min(ground(...f.p2(0,door-.5)),ground(...f.p2(0,door+.5)))-y-.06
      panel(door-.53,door+.53,bottom,2.54,.13,stone,.15)
      panel(door-.41,door+.41,bottom,2.42,.155,wood)
      panel(door-.026,door+.026,bottom,2.41,.174,timber,.02)
      for (const h of [.28,.96,2.22]) panel(door-.41,door+.41,h,h+.045,.175,timber,.025)
      const handle=door-doorSign*.29
      panel(handle-.02,handle+.02,1.04,1.21,.21,brass,.06)

      panel(left-.1,rightEdge+.1,.24,2.07,.15,stone,.17)
      panel(left-.04,rightEdge+.04,.35,1.98,.17,wood)
      if (documentedShutter) {
        panel(left,rightEdge,.39,1.94,.18,dark,.08)
        for (let h=.49;h<1.92;h+=.12) panel(left+.025,rightEdge-.025,h,h+.025,.22,roller,.01)
      } else {
        panel(left,rightEdge,.39,1.94,.18,shelf)
        pane(p,left,rightEdge,.39,1.94,.21)
        panel(display-.018,display+.018,.38,1.95,.2,timber,.03)
      }
      panel(left-.1,rightEdge+.1,.24,.34,.23,stone,.08)
    }
    if (isSalumeriaNeighbor) {
      quad(p(-1.35,2.14,.12),p(1.35,2.14,.12),p(1.35,1.98,.8),p(-1.35,1.98,.8),dark)
      for (const x of [-1.22,1.22]) panel(x-.035,x+.035,1.73,2.12,.3,timber,.04)
    }
    if (signText && !isSalumeria) {
      const signLeft=left-.11, signRight=rightEdge+.11
      panel(signLeft,signRight,2.22,2.68,.17,dark,.19)
      panel(signLeft+.03,signRight-.03,2.25,2.65,.18,atlas.sign(words.indexOf(signText)))
    }
    if (!documentedShutter && !documentedShopRow && i%4===1) for (let k=0;k<8;k++) {
      const a=left-.1+k*.225, b=a+.225, color=k%2?limestone:awnings[i%3]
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
  const signs=mesh('Insegne e vetrine',faces,new THREE.MeshLambertMaterial({map:frontageAtlas(atlas)}))
  signs.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  if (glazing.length) mesh('Riflessi dei vetri delle botteghe',glazing,new THREE.MeshPhongMaterial({color:0xb8c6c8,specular:0xffffff,shininess:80,transparent:true,opacity:.11,depthWrite:false,side:THREE.DoubleSide}))
  addLanterns(scene,fronts)
  return new Set([...shops].map(front => front.edge))
}
