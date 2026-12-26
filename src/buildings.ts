import * as THREE from 'three';
import {projectSurface, surface} from './materials.ts'
import {random, type Point} from './geo.ts'

export type Building = {
  id: string;
  ring: [number, number][];
  holes?: [number, number][][];
  h: number;
  source: string;
};

function signedArea(ring: [number, number][]) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area * 0.5;
}

export function buildingBase(b: Building, ground: (x: number, z: number) => number): number {
  let sum = 0;
  for (const [x, z] of b.ring) sum += ground(x, z);
  return sum / Math.max(1, b.ring.length);
}

function seeded(id: string) {
  let state = 2166136261
  for (let i=0;i<id.length;i++) state = Math.imul(state ^ id.charCodeAt(i), 16777619)
  return random(state)
}

type Batch = { positions:number[],colors:number[],indices:number[],uv:number[] };
type Point3 = [number, number, number];
const makeBatch = (): Batch => ({ positions: [], colors: [], indices: [], uv: [] });

function tri(batch: Batch, a: Point3, b: Point3, c: Point3, color: THREE.Color) {
  const i = batch.positions.length / 3;
  batch.positions.push(...a, ...b, ...c);
  for (let j = 0; j < 3; j++) batch.colors.push(color.r, color.g, color.b);
  batch.indices.push(i, i + 1, i + 2);
}

function quad(batch: Batch, a: Point3, b: Point3, c: Point3, d: Point3, color: THREE.Color) {
  tri(batch, a, b, d, color);
  tri(batch, b, c, d, color);
}

function box(batch: Batch, center: Point3, halfU: Point3, halfV: Point3, halfW: Point3, color: THREE.Color) {
  const corners: Point3[] = [];
  for (const [su, sv, sw] of [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]) {
    corners.push([
      center[0] + su*halfU[0] + sv*halfV[0] + sw*halfW[0],
      center[1] + su*halfU[1] + sv*halfV[1] + sw*halfW[1],
      center[2] + su*halfU[2] + sv*halfV[2] + sw*halfW[2],
    ]);
  }
  for (const f of [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]]) {
    quad(batch, corners[f[0]], corners[f[1]], corners[f[2]], corners[f[3]], color);
  }
}

function facade(
  walls: Batch, accents: Batch, a: Point, b: Point, normal: Point, baseY: number, eaveY: number,
  wall: THREE.Color, rand: () => number, interior:boolean, detailed:boolean,
) {
  const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz)
  const point=(t:number,y:number,out=0):Point3=>[a[0]+dx*t+normal[0]*out,y,a[1]+dz*t+normal[1]*out]
  const bays=Math.max(1,Math.round(length/(3.25+rand()*.8)))
  const height=eaveY-baseY, floors=Math.max(1,Math.round(height/3.5))
  const floorH=height/floors, row=1-Math.floor(rand()*8)/8
  const side=Math.floor(rand()*8)/8
  if (length<2.1) {
    quad(accents,point(0,baseY),point(1,baseY),point(1,eaveY),point(0,eaveY),wall)
    return
  }
  const span=3+Math.floor(rand()*4)
  for(let i=0;i<bays;i+=span) {
    const end=Math.min(i+span,bays)
    const v0=row-floors/8,v1=row, u0=side+i/8,u1=side+end/8
    const tint=wall.clone().multiplyScalar(.93+rand()*.14)
    quad(walls,point(i/bays,baseY),point(end/bays,baseY),point(end/bays,eaveY),point(i/bays,eaveY),tint)
    walls.uv.push(u0,v0,u1,v0,u0,v1,u1,v0,u1,v1,u0,v1)
    if (i>0 && detailed) {
      const t=i/bays
      const strip=.085/length
      quad(accents,point(t-strip,baseY,.08),point(t+strip,baseY,.08),point(t+strip,eaveY,.08),point(t-strip,eaveY,.08),iron)
    }
  }
  const left=0, right=1
  quad(accents,point(left,eaveY-.18,.18),point(right,eaveY-.18,.18),point(right,eaveY,.18),point(left,eaveY,.18),cornice)
  quad(accents,point(left,eaveY,0),point(right,eaveY,0),point(right,eaveY,.18),point(left,eaveY,.18),cornice)
  if (interior || length<4.2) return
  const door=(Math.floor(rand()*bays)+.5)/bays
  const w=Math.min(.91,length/bays*.36)/length
  for(let j=0;j<floors;j++) {
    const y=baseY+j*floorH+floorH*.14
    if (j===0) {
      quad(accents,point(door-w,baseY,.08),point(door+w,baseY,.08),point(door+w,y+2.36,.08),point(door-w,y+2.36,.08),timber)
      continue
    }
    if (!detailed || rand()>.61) continue
    const wide=rand()<.25 && bays>2
    const offset=Math.floor(rand()*Math.min(bays,3))
    for (let col=offset;col<bays;col+=wide?6:3) {
      const t=(col+.5)/bays
      const l=t-1.08/length,r=t+1.08/length+(wide && col+1<bays ? 1/bays:0)
      const slab=(from:number,to:number,bottom:number,top:number,depth:number,color:THREE.Color)=>
        quad(accents,point(from,bottom,depth),point(to,bottom,depth),point(to,top,depth),point(from,top,depth),color)
      quad(accents,point(l,y,.015),point(r,y,.015),point(r,y,.87),point(l,y,.87),cornice)
      slab(l,r,y-.14,y,.87,cornice)
      slab(l,r,y+.74,y+.82,.87,iron)
      slab(l,r,y+.09,y+.15,.87,iron)
      const posts=Math.ceil((r-l)*length/.36)
      for (let k=0;k<=posts;k++) {
        const pos=l+(r-l)*k/posts
        slab(pos,pos+.05/length,y,y+.78,.87,iron)
      }
    }
  }
}
const cornice=new THREE.Color('#ffe3bf'), iron=new THREE.Color('#393733'), timber=new THREE.Color('#654434')

function geometry(batch: Batch) {
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.Float32BufferAttribute(batch.positions, 3));
  result.setAttribute('color', new THREE.Float32BufferAttribute(batch.colors, 3));
  if(batch.uv.length) result.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uv,2))
  result.setIndex(batch.indices);
  result.computeVertexNormals();
  return result;
}

function roofPoint(point: [number, number], roofY: number, peak: number, ridgeX: boolean, ridge: number, halfSpan: number): Point3 {
  const cross = ridgeX ? point[1] : point[0];
  return [point[0], roofY + peak*Math.max(0, 1-Math.abs(cross-ridge)/halfSpan), point[1]];
}

function insideRing(point: [number,number], ring: [number,number][]) {
  let inside = false;
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[i], b=ring[j];
    if ((a[1]>point[1]) !== (b[1]>point[1]) && point[0] < (b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
  }
  return inside;
}

function addSplitRoof(batch: Batch, triangle: [number,number][], roofY: number, peak: number, ridgeX: boolean, ridge: number, halfSpan: number, color: THREE.Color) {
  const signed = (p: [number,number]) => (ridgeX ? p[1] : p[0]) - ridge;
  for (const side of [-1, 1]) {
    const clipped: [number,number][] = [];
    for (let i = 0; i < 3; i++) {
      const a = triangle[i], b = triangle[(i+1)%3];
      const da = signed(a)*side, db = signed(b)*side;
      if (da >= -1e-7) clipped.push(a);
      if ((da < -1e-7 && db > 1e-7) || (da > 1e-7 && db < -1e-7)) {
        const t = da/(da-db);
        clipped.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
      }
    }
    for (let i = 1; i < clipped.length-1; i++) {
      tri(batch, roofPoint(clipped[0],roofY,peak,ridgeX,ridge,halfSpan), roofPoint(clipped[i],roofY,peak,ridgeX,ridge,halfSpan), roofPoint(clipped[i+1],roofY,peak,ridgeX,ridge,halfSpan), color);
    }
  }
}

export function addBuildings(scene: THREE.Scene, data: Building[], ground: (x: number, z: number) => number): void {
  const walls = makeBatch(), roofs = makeBatch(), accents = makeBatch();
  const plaster=['#fbecd4','#e0cdb8','#e7c68c','#ffead2','#dda582','#f0c2ae','#f5e3c9','#efe2d1','#cab899','#f6d897','#d6b38d','#c78769','#ded3c6','#ffe9b8'].map(c=>new THREE.Color(c))
  const terracotta=['#d88051','#e29a69','#bf6a46','#e5905b','#cc754b','#de8b64','#c98b70','#c16f54'].map(c=>new THREE.Color(c))
  const stone = new THREE.Color('#c7a984');

  for (const b of data) {
    if (b.ring.length < 3 || Math.abs(signedArea(b.ring)) < 3 || b.h < 2) continue;
    const rand = seeded(b.id);
    const ring = b.ring;
    const holes = b.holes ?? [];
    const elevations = ring.map(([x,z]) => ground(x,z));
    const finiteElevations = elevations.filter(Number.isFinite);
    if (!finiteElevations.length) continue;
    const lowGround = Math.min(...finiteElevations)
    const meanGround = buildingBase(b,ground)
    const wallBottom = lowGround - 1.1
    const detailed = Math.abs(ring[0][0])<378 && Math.abs(ring[0][1])<495
    const h = Math.max(3, Math.min(42, b.h));
    const eaveY = meanGround + h*(0.78+rand()*0.05);
    const wallColor = plaster[Math.floor(rand()*plaster.length)].clone().multiplyScalar(0.94+rand()*0.12);
    const roofColor = terracotta[Math.floor(rand()*terracotta.length)];

    for (const [wallRing, isHole] of [[ring,false], ...holes.map(hole=>[hole,true] as const)] as [typeof ring, boolean][]) {
      const orientation = Math.sign(signedArea(wallRing)) || 1;
      for (let i=0; i<wallRing.length; i++) {
        const a=wallRing[i], c=wallRing[(i+1)%wallRing.length];
        const dx=c[0]-a[0], dz=c[1]-a[1], length=Math.hypot(dx,dz);
        if (length < 1e-4) continue;
        const outward: [number,number] = [dz/length*orientation, -dx/length*orientation];
        const normal: [number,number] = isHole ? [-outward[0],-outward[1]] : outward;
        facade(walls,accents,a,c,normal,wallBottom,eaveY,wallColor,rand,isHole,detailed)
      }
    }

    const pts=ring.map(([x,z])=>new THREE.Vector2(x,z));
    const holePts=holes.map(hole=>hole.map(([x,z])=>new THREE.Vector2(x,z)));
    const allPts=[...pts,...holePts.flat()];
    const triangles=THREE.ShapeUtils.triangulateShape(pts,holePts);
    const minX=Math.min(...ring.map(p=>p[0])), maxX=Math.max(...ring.map(p=>p[0]))
    const minZ=Math.min(...ring.map(p=>p[1])), maxZ=Math.max(...ring.map(p=>p[1]))
    const ridgeX=(maxX-minX)>(maxZ-minZ)
    const ridge=ridgeX?(minZ+maxZ)/2:(minX+maxX)/2
    const halfSpan=Math.max(0.5,(ridgeX?maxZ-minZ:maxX-minX)/2)
    const peak=Math.min(h*0.19,Math.max(0.45,(ridgeX?maxZ-minZ:maxX-minX)*0.13));
    const roofY=eaveY;
    for (const t of triangles) {
      const triangle=t.reverse().map(index=>[allPts[index].x,allPts[index].y] as [number,number]) as [number,number][];
      addSplitRoof(roofs,triangle,roofY,peak,ridgeX,ridge,halfSpan,roofColor);
    }

    for (const boundary of [ring,...holes]) for (let i=0; i<boundary.length; i++) {
      const a=boundary[i], c=boundary[(i+1)%boundary.length];
      const crossA=(ridgeX?a[1]:a[0])-ridge, crossC=(ridgeX?c[1]:c[0])-ridge;
      const segments:[[number,number],[number,number]][]=[];
      if (crossA*crossC < -1e-8) {
        const t=crossA/(crossA-crossC);
        const mid:[number,number]=[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t];
        segments.push([a,mid],[mid,c]);
      } else segments.push([a,c]);
      for (const [start,end] of segments) {
        const topStart=roofPoint(start,roofY,peak,ridgeX,ridge,halfSpan);
        const topEnd=roofPoint(end,roofY,peak,ridgeX,ridge,halfSpan);
        if (Math.max(topStart[1],topEnd[1]) <= eaveY+0.02) continue;
        quad(accents,[start[0],eaveY,start[1]],[end[0],eaveY,end[1]],topEnd,topStart,wallColor);
      }
    }

    let chimneyPoint:[number,number]=[ring.reduce((sum,p)=>sum+p[0],0)/ring.length,ring.reduce((sum,p)=>sum+p[1],0)/ring.length];
    if (!insideRing(chimneyPoint,ring) || holes.some(hole=>insideRing(chimneyPoint,hole))) {
      const first=triangles[0];
      if (first) chimneyPoint=[(allPts[first[0]].x+allPts[first[1]].x+allPts[first[2]].x)/3,(allPts[first[0]].y+allPts[first[1]].y+allPts[first[2]].y)/3];
    }
    if (rand()<0.74 && Math.abs(signedArea(ring))>28) {
      const chimneyH=0.65+rand()*0.55;
      const chimneyBase=roofPoint(chimneyPoint,roofY,peak,ridgeX,ridge,halfSpan)[1];
      box(accents,[chimneyPoint[0],chimneyBase+chimneyH/2,chimneyPoint[1]],[0.2,0,0],[0,chimneyH/2,0],[0,0,0.2],stone);
    }
  }

  for (const batch of [walls,roofs,accents]) {
    if (!batch.indices.length) continue
    const geom=geometry(batch)
    if (batch===roofs) projectSurface(geom,4.8)
    const map=batch===walls ? surface('plaster') : batch===roofs ? surface('roof') : null
    const mesh=new THREE.Mesh(geom,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,map}))
    mesh.castShadow=batch!==accents
    mesh.receiveShadow=true
    scene.add(mesh)
  }
}
