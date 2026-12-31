import * as THREE from 'three'
import { contains, east, north, west } from '../../areas.ts'
import type { P2 } from '../kit.ts'
import { freeAfterUpload, onPhone } from '../../telefono.ts'
import { backlit } from '../../superfici.ts'

// All the lettering of the district is painted on one board: signs that share its material are joined in one draw call.
type Rect=[x:number,y:number,w:number,h:number]
type Board={ g:CanvasRenderingContext2D, map:THREE.CanvasTexture, material:THREE.MeshLambertMaterial, lit?:THREE.MeshLambertMaterial, free:Rect[] }
type Slot={ board:Board, x:number, y:number }
const side=1024, margin=4, slots=new Map<string,Slot>(), boards=new Map<number,Board[]>()

function blank():Board {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=side
  const map=freeAfterUpload(new THREE.CanvasTexture(canvas),canvas)
  map.userData.local=true
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  const board:Board={g:canvas.getContext('2d')!,map,material:new THREE.MeshLambertMaterial({map,alphaTest:.4}),free:[[0,0,side,side]]}
  // Once on the GPU the canvas is gone: a poster that comes later goes to a new board.
  const release=map.onUpdate!
  map.onUpdate=texture=>{ board.free=[]; release(texture) }
  return board
}

// The tightest free rectangle takes the picture and is cut into what remains beside and below it.
function reserve(atlas:Board[],w:number,h:number):Slot {
  const W=w+2*margin, H=h+2*margin
  if (W>side || H>side) throw new Error('Insegna troppo grande per la tavola')
  for (const board of atlas) {
    const fits=board.free.filter(r=>r[2]>=W && r[3]>=H).sort((a,b)=>Math.min(a[2]-W,a[3]-H)-Math.min(b[2]-W,b[3]-H))[0]
    if (!fits) continue
    const [x,y,fw,fh]=fits, rest:Rect[]=fw-W>fh-H ? [[x+W,y,fw-W,fh],[x,y+H,W,fh-H]] : [[x+W,y,fw-W,H],[x,y+H,fw,fh-H]]
    board.free=[...board.free.filter(r=>r!==fits),...rest]
    return {board,x:x+margin,y:y+margin}
  }
  atlas.push(blank())
  return reserve(atlas,w,h)
}

/** Plane facing `out`, painted by `draw` in a space `pixels` wide. Equal keys share the picture. Without `back` it is cut out. */
export function poster(group:THREE.Group,p:P2,out:P2,y:number,width:number,height:number,key:string,back:string|null,
  draw:(g:CanvasRenderingContext2D,w:number,h:number)=>void,pixels=width>4?512:192,lit=false) {
  if (typeof document==='undefined') return
  const district=onPhone()?-1:[west,north,east].findIndex(area=>contains(area,...p))
  const h=Math.round(pixels*height/width), name=[district,key,pixels,h].join('|')
  let slot=slots.get(name)
  if (!slot) {
    if (!boards.has(district)) boards.set(district,[])
    slots.set(name,slot=reserve(boards.get(district)!,pixels,h))
    const {g,map}=slot.board
    g.save()
    g.translate(slot.x,slot.y)
    g.beginPath()
    g.rect(-margin,-margin,pixels+2*margin,h+2*margin)
    g.clip()
    if (back) {
      g.fillStyle=back
      g.fillRect(-margin,-margin,pixels+2*margin,h+2*margin)
    }
    draw(g,pixels,h)
    g.restore()
    map.needsUpdate=true
  }
  const plane=new THREE.PlaneGeometry(width,height), uv=plane.getAttribute('uv')
  for (let i=0;i<uv.count;i++) uv.setXY(i,(slot.x+uv.getX(i)*pixels)/side,1-(slot.y+(1-uv.getY(i))*h)/side)
  const {board}=slot
  const mesh=new THREE.Mesh(plane,lit?(board.lit??=backlit(board.material.clone())):board.material)
  mesh.rotation.y=Math.atan2(...out)
  mesh.position.set(p[0],y,p[1])
  mesh.receiveShadow=true
  group.add(mesh)
  return mesh
}

export function sign(group:THREE.Group,p:P2,out:P2,y:number,width:number,height:number,text:string,color:string) {
  poster(group,p,out,y,width,height,text+color,'#f6f3eb',(g,w,h)=>{
    g.fillStyle=color
    g.font='bold '+Math.floor(h*.72)+'px sans-serif'
    g.textAlign='center'
    g.textBaseline='middle'
    g.fillText(text,w/2,h/2,w*.94)
  })
}
