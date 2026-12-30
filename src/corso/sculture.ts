import * as THREE from 'three'
import type { Ground, Obstacle, Point } from '../geo.ts'
import { Parts, work, type Work } from './sculture-forme.ts'
import { oval } from './paving.ts'

/** The sculptures of the Museo all'aperto Bilotti on the Corso: position and heading (degrees clockwise from north, front of the work), size of the work and of its base. */
export const WORKS:Work[]=[
  { id:'mastroianni-furia', x:-260.3, z:-500.5, heading:160, height:1.42, width:1.08, depth:0.295, color:'#3b3128', plinth:{ kind:'block', size:[1.3,0.85,0.7], color:'#b3afa6' } },
  { id:'fazzini-sibilla', x:-257.6, z:-510.1, heading:200, height:0.98, width:0.68, depth:0.33, color:'#40342a', plinth:{ kind:'block', size:[1.4,0.5,1.1], color:'#cdc9be' } },
  { id:'sironi-cariatide', x:-275, z:-531.3, heading:160, height:1.83, width:0.55, depth:0.3, color:'#ece8dc', plinth:{ kind:'block', size:[0.9,0.5,0.6], color:'#e6e3da' } },
  { id:'martini-dormiente', x:-272.9, z:-543.9, heading:190, height:0.7, width:1.2, depth:1, color:'#f0ede4', plinth:{ kind:'block', size:[1.6,0.9,1.3], color:'#ebe8e0' } },
  { id:'pomodoro-spirale', x:-284.5, z:-569.9, heading:158, height:10.2, width:1.97, depth:1.25, color:'#cfc6ae', plinth:{ kind:'round-planter', size:[5.5,0.45,5.5], color:'#a9a69d' } },
  { id:'gonzales-sfinge', x:-305.3, z:-627.9, heading:205, height:1.28, width:1.59, depth:0.97, color:'#3c3a2f', plinth:{ kind:'block', size:[1.9,0.75,1.3], color:'#ebe9e1' } },
  { id:'modigliani-cariatide', x:-320.9, z:-657.2, heading:165, height:2.265, width:0.75, depth:0.85, color:'#5d6e62', plinth:{ kind:'block', size:[1.05,1.15,1], color:'#e4e0d5' } },
  { id:'manzu-cardinale', x:-338.4, z:-698.4, heading:165, height:2.32, width:1.2, depth:0.85, color:'#6d786f', plinth:{ kind:'glass-box', size:[2,0.95,1.7], color:'#c9ddd4' } },
  { id:'sosno-colonna-1', x:-350.9, z:-720.9, heading:160, height:2.51, width:1.075, depth:0.048, color:'#f1efe9', plinth:{ kind:'slab', size:[1.4,0.2,0.5], color:'#8a5a46' } },
  { id:'sosno-colonna-2', x:-353.4, z:-730.5, heading:160, height:2.51, width:1.075, depth:0.048, color:'#f1efe9', plinth:{ kind:'slab', size:[1.4,0.2,0.5], color:'#8a5a46' } },
  { id:'sosno-colonna-3', x:-355.4, z:-739.3, heading:160, height:2.51, width:1.075, depth:0.048, color:'#f1efe9', plinth:{ kind:'slab', size:[1.4,0.2,0.5], color:'#8a5a46' } },
  { id:'dali-san-giorgio', x:-375.6, z:-797.3, heading:70, height:1.64, width:1.44, depth:0.84, scale:.96, color:'#4d4a42', plate:[-1.35,.45], plinth:{ kind:'glass-box', size:[2.3,0.7,1.18], color:'#cfe0d6' } },
  { id:'dechirico-archeologi', x:-409, z:-896.4, heading:170, height:1.7, width:1.2, depth:1.2, color:'#4a3d33', plinth:{ kind:'glass-box', size:[1.7,0.85,1.4], color:'#cfe0d6' } },
  { id:'rotella-rinascita', x:-424.9, z:-921.4, heading:250, height:2.1, width:1.09, depth:1.2, color:'#5a4a38', plinth:{ kind:'block', size:[1.6,1.1,0.9], color:'#d8d3c6' } },
  { id:'dechirico-metafisico', x:-428.7, z:-925.4, heading:160, height:3.2, width:0.86, depth:1.04, color:'#4a3f34', plinth:{ kind:'block', size:[1.1,0.7,1.2], color:'#c9c5ba' } },
  { id:'greco-bagnante', x:-436.2, z:-1002.6, heading:130, height:2.27, width:0.55, depth:0.65, color:'#4e4337', plinth:{ kind:'slab', size:[1.6,0.14,1.2], color:'#ebe9e2' } },
  { id:'greco-accoccolata', x:-439.6, z:-1015, heading:298.6, height:1.04, width:.5, depth:1, color:'#92bcae', plate:null, plinth:{ kind:'block', size:[1.23,0.98,1.55], color:'#d9dbd8' } },
  { id:'consagra-paracarro-grigio', x:-449.5, z:-997.8, heading:90, height:2.34, width:0.58, depth:0.5, color:'#5d5f63', plinth:{ kind:'tower', size:[0.7,1.15,0.6], color:'#e3e6e3' } },
  { id:'consagra-paracarro-rosa', x:-449.5, z:-1001.6, heading:90, height:2.34, width:0.58, depth:0.5, color:'#b98f86', plinth:{ kind:'tower', size:[0.7,1.15,0.6], color:'#e3e6e3' } },
  { id:'consagra-paracarro-giallo', x:-449.5, z:-1005.4, heading:90, height:2.34, width:0.58, depth:0.5, color:'#b99a6c', plinth:{ kind:'tower', size:[0.7,1.15,0.6], color:'#e3e6e3' } },
  { id:'consagra-paracarro-bianco', x:-449.5, z:-1009.2, heading:90, height:2.34, width:0.58, depth:0.5, color:'#efede7', plinth:{ kind:'tower', size:[0.7,1.15,0.6], color:'#e3e6e3' } },
  { id:'consagra-sedile-marquina', x:-468, z:-1010.8, heading:180, height:0.475, width:0.82, depth:0.285, color:'#1f1f22', plinth:{ kind:'block', size:[0.95,0.5,0.45], color:'#e9e9e6' } },
  { id:'consagra-sedile-botticino', x:-463, z:-1010.8, heading:180, height:0.475, width:0.82, depth:0.285, color:'#e8dfcc', plinth:{ kind:'block', size:[0.95,0.5,0.45], color:'#e9e9e6' } },
  { id:'manzu-medusa', x:-450.9, z:-1083, heading:255, height:0.6, width:0.6, depth:0.15, color:'#43372d', plinth:{ kind:'wall-slab', size:[0.9,1,0.1], color:'#ebe9e3' } },
  { id:'raphael-sorelle', x:-468, z:-1134.4, heading:160, height:0.98, width:0.68, depth:0.57, color:'#a9a39a', plinth:{ kind:'block', size:[1,0.5,0.85], color:'#b9b5ac' } },
  { id:'raphael-maternita', x:-482, z:-1157.5, heading:90, height:1.35, width:0.6, depth:0.68, color:'#9b9890', plinth:{ kind:'block', size:[0.85,0.45,0.8], color:'#a9a59c' } },
  { id:'rotella-lupo', x:-497, z:-1180, heading:270, height:1.13, width:0.18, depth:0.88, color:'#2f4a36', plinth:{ kind:'slab', size:[1.1,0.08,0.5], color:'#28372c' } },
  { id:'dechirico-ettore', x:-496.8, z:-1213.4, heading:12, height:2.3, width:1.24, depth:0.94, scale:.81, color:'#4b5154', plate:[-.85,.77], plinth:{ kind:'block', size:[1.28,0.59,1], color:'#8e8c85' } },
  { id:'sosno-sette-cuori', x:-508.4, z:-1245.4, heading:170, height:2, width:1.27, depth:0.15, color:'#f3f1ec', plinth:{ kind:'block', size:[1.4,0.88,0.75], color:'#8f8a80' } },
  { id:'consagra-ferro-rosso', x:-515.1, z:-1272.7, heading:160, height:1.3, width:1.13, depth:0.01, color:'#a3261c', plinth:{ kind:'block', size:[1.2,0.7,0.5], color:'#8e8c88' } },
  { id:'sosno-guerrieri-1', x:-519.2, z:-1284, heading:160, height:2.5, width:1.08, depth:0.05, color:'#9c2b1e', plinth:{ kind:'block', size:[1.3,0.4,0.5], color:'#a9a7a2' } },
  { id:'sosno-guerrieri-2', x:-518.6, z:-1288.9, heading:160, height:2.5, width:1.08, depth:0.05, color:'#9c2b1e', plinth:{ kind:'block', size:[1.3,0.4,0.5], color:'#a9a7a2' } }
]

export function sculture(ground:Ground,mobile=false) {
  const parts=new Parts(), obstacles:Obstacle[]=[]
  parts.coarse=mobile
  for (const w of WORKS) {
    const { top, base, wide, size, plinth }=work(parts,w,ground)
    if (top-ground(w.x,w.z)<2) continue
    const a=w.heading*Math.PI/180, c=Math.cos(a), s=Math.sin(a)
    const box=([width,depth]:[number,number]):Point[]=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[w.x+u*width/2*c-v*depth/2*s,w.z+u*width/2*s+v*depth/2*c])
    obstacles.push({ ring:box(wide?[Math.min(size[0]+.2,plinth[0]),Math.min(size[1]+.2,plinth[1])]:plinth.map((p,i)=>Math.max(p,size[i])) as [number,number]), top })
    if (w.plinth.kind==='round-planter') {
      obstacles.push({ ring:oval([w.x,w.z],plinth[0]/2,plinth[1]/2,0,20), top:base })
    } else if (wide && base-ground(w.x,w.z)>.5) obstacles.push({ ring:box(plinth), top:base })
  }
  const group=new THREE.Group()
  const mesh=parts.mesh('Sculture del MAB')
  mesh.userData.range=mobile?250:900
  group.add(mesh)
  return { object:group, obstacles }
}
