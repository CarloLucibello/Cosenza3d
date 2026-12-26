import * as THREE from 'three';
import {projectSurface, surface} from './materials.ts'
import {random, type Ground, type Point} from './geo.ts'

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

export function buildingTop(b: Building, ground: Ground): number {
  const h=Math.max(3,Math.min(42,b.h));
  const roofTop=buildingBase(b,ground)+h*.83+Math.min(3.2,h*.17)
  return roofTop+Math.min(.65,Math.max(.22,h*.04))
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
    const tint=wall.clone().multiplyScalar(.85+rand()*.30)
    quad(walls,point(i/bays,baseY),point(end/bays,baseY),point(end/bays,eaveY),point(i/bays,eaveY),tint)
    const start=walls.colors.length-18
    for (const k of [0,1,3]) for (let j=0;j<3;j++) walls.colors[start+3*k+j]*=.71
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

function roofRise(id:string,area:number,height:number) {
  const slope=.09+seeded(id+':roof')()*.05
  return Math.min(3.2,height*.17,.35+Math.sqrt(area)*slope)
}

function skylightPanel(batch:Batch, [a,b,c]:[Point3,Point3,Point3]) {
  const center=new THREE.Vector3().fromArray(a).add(new THREE.Vector3(...b)).add(new THREE.Vector3(...c)).divideScalar(3)
  const u=new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
  const v=new THREE.Vector3(...c).sub(new THREE.Vector3(...a))
  const radius=u.clone().cross(v).length()/(3*Math.max(u.length(),v.length(),u.distanceTo(v)))
  if(radius<.52) return
  const scale=Math.min(radius,.96)
  u.normalize()
  v.addScaledVector(u,-v.dot(u)).normalize()
  center.y+=.045
  function corner(x:number,y:number):Point3 {
    const p=center.clone().addScaledVector(u,x*scale*.72).addScaledVector(v,y*scale*.54)
    return [p.x,p.y,p.z]
  }
  quad(batch,corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),new THREE.Color(0x48555c))
}

function pointSegmentDistance(p: [number,number], a: [number,number], b: [number,number]) {
  const dx=b[0]-a[0],dz=b[1]-a[1],length2=dx*dx+dz*dz;
  const t=length2 ? Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/length2)) : 0;
  return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);
}

export function distanceToBoundary(p: [number,number], rings: [number,number][][]) {
  let distance=Infinity;
  for (const ring of rings) for (let i=0;i<ring.length;i++) {
    distance=Math.min(distance,pointSegmentDistance(p,ring[i],ring[(i+1)%ring.length]));
  }
  return distance;
}

function rectangleCorners(ring: [number,number][]): [number,number][] | null {
  const points=ring.map(p=>[p[0],p[1]] as [number,number]);
  let changed=true;
  while (changed && points.length>4) {
    changed=false;
    for (let i=0;i<points.length;i++) {
      const a=points[(i+points.length-1)%points.length],b=points[i],c=points[(i+1)%points.length];
      const ux=b[0]-a[0],uz=b[1]-a[1],vx=c[0]-b[0],vz=c[1]-b[1];
      if (Math.abs(ux*vz-uz*vx)<0.015*Math.hypot(ux,uz)*Math.hypot(vx,vz) && ux*vx+uz*vz>0) {
        points.splice(i,1);changed=true;break;
      }
    }
  }
  if (points.length!==4) return null;
  const edges=points.map((a,i)=>[points[(i+1)%4][0]-a[0],points[(i+1)%4][1]-a[1]] as [number,number]);
  const lengths=edges.map(([x,z])=>Math.hypot(x,z));
  const perpendicular=(Math.abs(edges[0][0]*edges[1][0]+edges[0][1]*edges[1][1])/(lengths[0]*lengths[1]))<0.08;
  const opposite=Math.abs(lengths[0]-lengths[2])/Math.max(lengths[0],lengths[2])<0.08 && Math.abs(lengths[1]-lengths[3])/Math.max(lengths[1],lengths[3])<0.08;
  return perpendicular && opposite ? points : null;
}

function addRectRoof(batch: Batch, corners: [number,number][], roofY: number, rise: number, color: THREE.Color) {
  const edges=corners.map((a,i)=>[corners[(i+1)%4][0]-a[0],corners[(i+1)%4][1]-a[1]] as [number,number]);
  const lengths=edges.map(([x,z])=>Math.hypot(x,z));
  let A=corners[0],B=corners[1],C=corners[2],D=corners[3];
  let long=lengths[0],short=lengths[1];
  if (lengths[1]>lengths[0]) { A=corners[1];B=corners[2];C=corners[3];D=corners[0];long=lengths[1];short=lengths[0]; }
  const ux=(B[0]-A[0])/long,uz=(B[1]-A[1])/long;
  const center:[number,number]=[(A[0]+B[0]+C[0]+D[0])/4,(A[1]+B[1]+C[1]+D[1])/4];
  const inset=Math.min(short*0.42,long*0.22);
  const ridgeA:[number,number]=[center[0]-ux*(long/2-inset),center[1]-uz*(long/2-inset)];
  const ridgeB:[number,number]=[center[0]+ux*(long/2-inset),center[1]+uz*(long/2-inset)];
  const low=(p:[number,number]):Point3=>[p[0],roofY,p[1]],high=(p:[number,number]):Point3=>[p[0],roofY+rise,p[1]];
  quad(batch,low(A),low(B),high(ridgeB),high(ridgeA),color);
  quad(batch,low(D),low(C),high(ridgeB),high(ridgeA),color);
  tri(batch,low(A),low(D),high(ridgeA),color);
  tri(batch,low(B),high(ridgeB),low(C),color);
  return {
    anchor:[center[0],roofY+rise,center[1]] as Point3,
    panel:[low(A),low(B),high(ridgeA)] as [Point3,Point3,Point3],
  };
}

export function addBuildings(scene: THREE.Scene, data: Building[], ground: Ground, mobile=false): void {
  const zones=new Map<number,Batch[]>()
  const plaster=['#fbecd4','#e0cdb8','#e7c68c','#ffead2','#dda582','#f0c2ae','#f5e3c9','#efe2d1','#cab899','#f6d897','#d6b38d','#c78769','#ded3c6','#ffe9b8'].map(c=>new THREE.Color(c))
  const terracotta=['#e59b75','#ebb58c','#cd7650','#e5905b','#d78152','#de8b64','#cfa28b','#d98360'].map(c=>new THREE.Color(c))
  const stone = new THREE.Color('#c7a984');

  for (const b of data) {
    if (b.ring.length < 3 || Math.abs(signedArea(b.ring)) < 3 || b.h < 2) continue;
    const rand = seeded(b.id);
    const ring = b.ring;
    const key=Math.floor(ring[0][0]/250)+10*Math.floor(ring[0][1]/250)
    if (!zones.has(key)) zones.set(key,[makeBatch(),makeBatch(),makeBatch()])
    const [walls,roofs,accents]=zones.get(key)!
    const holes = b.holes ?? [];
    const elevations = ring.map(([x,z]) => ground(x,z));
    const finiteElevations = elevations.filter(Number.isFinite);
    if (!finiteElevations.length) continue;
    const lowGround = Math.min(...finiteElevations)
    const meanGround = buildingBase(b,ground)
    const wallBottom = lowGround - 1.1
    const detailed = Math.abs(ring[0][0])<(mobile?195:378) && Math.abs(ring[0][1])<495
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
    const roofY=eaveY;
    const simpleRectangle=holes.length===0 ? rectangleCorners(ring) : null;
    let chimneyAnchor:Point3|null=null, antennaAnchor:Point3|null=null, skylight:[Point3,Point3,Point3]|null=null;
    if (simpleRectangle) {
      const area=Math.abs(signedArea(simpleRectangle));
      const rise=roofRise(b.id,area,h);
      const roof=addRectRoof(roofs,simpleRectangle,roofY,rise,roofColor);
      chimneyAnchor=roof.anchor;
      skylight=roof.panel;
      antennaAnchor=null;
    } else if (triangles.length===1) {
      const t=triangles[0].map(index=>[allPts[index].x,allPts[index].y] as [number,number]);
      const center:[number,number]=[(t[0][0]+t[1][0]+t[2][0])/3,(t[0][1]+t[1][1]+t[2][1])/3];
      const rise=roofRise(b.id,Math.abs(signedArea(t)),h);
      chimneyAnchor=[center[0],roofY+rise,center[1]];
      tri(roofs,[t[0][0],roofY,t[0][1]],[t[1][0],roofY,t[1][1]],[center[0],roofY+rise,center[1]],roofColor);
      tri(roofs,[t[1][0],roofY,t[1][1]],[t[2][0],roofY,t[2][1]],[center[0],roofY+rise,center[1]],roofColor);
      tri(roofs,[t[2][0],roofY,t[2][1]],[t[0][0],roofY,t[0][1]],[center[0],roofY+rise,center[1]],roofColor);
    } else {
      const edgeUse=new Map<string,{a:number;b:number;count:number}>();
      for (const t of triangles) for (const [a,c] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]) {
        const key=a<c?`${a}:${c}`:`${c}:${a}`;
        const item=edgeUse.get(key);
        if (item) item.count++;
        else edgeUse.set(key,{a:Math.min(a,c),b:Math.max(a,c),count:1});
      }
      const midpoint=new Map<string,Point3>();
      const candidates:{rise:number;point:Point3}[]=[];
      for (const [key,edge] of edgeUse) {
        const a=allPts[edge.a],c=allPts[edge.b],p:[number,number]=[(a.x+c.x)/2,(a.y+c.y)/2];
        let rise=0;
        if (edge.count===2) {
          const distance=distanceToBoundary(p,[ring,...holes]);
          rise=Math.min(3.2,h*.17,distance*(.3+seeded(b.id+':edge:'+key)()*.12))
          candidates.push({rise,point:[p[0],roofY+rise,p[1]]});
        }
        midpoint.set(key,[p[0],roofY+rise,p[1]]);
      }
      candidates.sort((a,c)=>c.rise-a.rise);
      chimneyAnchor=candidates[0]?.point ?? null;
      antennaAnchor=candidates[1]?.point ?? null;
      let panelArea=0;
      for (const t of triangles) {
        const a=allPts[t[0]],c=allPts[t[1]],d=allPts[t[2]];
        const points:[[number,number],[number,number],[number,number]]=[[a.x,a.y],[c.x,c.y],[d.x,d.y]];
        const keys=[[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]].map(([u,v])=>u<v?`${u}:${v}`:`${v}:${u}`);
        const edgeMid=keys.map(key=>midpoint.get(key)!) as [Point3,Point3,Point3];
        const low=points.map(p=>[p[0],roofY,p[1]] as Point3);
        const [ab,bc,ca]=edgeMid;
        tri(roofs,low[0],ab,ca,roofColor);
        tri(roofs,ab,low[1],bc,roofColor);
        tri(roofs,ca,bc,low[2],roofColor);
        tri(roofs,ab,bc,ca,roofColor);
        const centerArea=Math.abs((bc[0]-ab[0])*(ca[2]-ab[2])-(bc[2]-ab[2])*(ca[0]-ab[0]))*0.5;
        if (centerArea>panelArea && Math.min(ab[1],bc[1],ca[1])>roofY+0.04) {
          panelArea=centerArea;
          skylight=[ab,bc,ca]
        }
      }
    }
    const area=Math.abs(signedArea(ring));
    if (chimneyAnchor && rand()<0.42 && area>28) {
      const chimneyH=Math.min(0.65,Math.max(0.22,h*0.04));
      box(accents,[chimneyAnchor[0],chimneyAnchor[1]+chimneyH/2,chimneyAnchor[2]],[0.19,0,0],[0,chimneyH/2,0],[0,0,0.19],stone);
    }
    if (skylight && rand()<0.3 && area>75) skylightPanel(accents,skylight)
    if (antennaAnchor && rand()<0.16 && area>90) {
      const antennaH=Math.min(0.5,Math.max(0.22,h*0.015));
      box(accents,[antennaAnchor[0],antennaAnchor[1]+antennaH/2,antennaAnchor[2]],[0.035,0,0],[0,antennaH/2,0],[0,0,0.035],iron);
    }
  }

  const materials=[surface('plaster'),surface('roof'),null].map(map=>
    new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,map}))
  for (const group of zones.values()) for (const [i,batch] of group.entries()) {
    if (!batch.indices.length) continue
    const geom=geometry(batch)
    if (i===1) projectSurface(geom,4.8)
    const mesh=new THREE.Mesh(geom,materials[i])
    mesh.name=['Facciate','Tetti','Dettagli'][i]
    mesh.castShadow=i!==2
    mesh.receiveShadow=true
    scene.add(mesh)
  }
}
