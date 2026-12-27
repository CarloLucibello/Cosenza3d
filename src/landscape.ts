import * as THREE from 'three'
import { type Channel, type Ground, bedAt } from './geo.ts'
import { type Area, contains } from './areas.ts'
import { nextTask } from './loading.ts'
import { coarsener } from './terrainDetail.ts'
import type { roadSurface } from './roadSurface.ts'
import { squareNormal, squareShader } from './duomo/selciato.ts'

// Cells of 5 m on the side of a block of ground, and of the tile of four that replaces it from afar.
const block=128, tile=2*block
const coarsen:Record<number,ReturnType<typeof coarsener>>={}

function groundMaterial({map,area,over:layers=[]}:Sheet,soil?:THREE.Texture,streets?:ReturnType<typeof roadSurface>) {
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  const material=new THREE.MeshLambertMaterial({map})
  material.customProgramCacheKey=()=>`terrain-${layers.length}-${!!streets}`
  for (const {map} of layers) {
    map.value.colorSpace=THREE.SRGBColorSpace
    map.value.anisotropy=4
  }
  material.onBeforeCompile = shader => {
    shader.uniforms.sheet={value:new THREE.Vector4(area.x,area.z,area.width,area.depth)}
    shader.vertexShader = 'uniform vec4 sheet; varying vec2 vGround;\n' + shader.vertexShader
      .replace('#include <uv_vertex>','vMapUv = .5+((modelMatrix*vec4(position,1.)).xz-sheet.xy)/vec2(sheet.z,-sheet.w);')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vGround = (modelMatrix*vec4(position,1.)).xz;')
    shader.uniforms.soil={value:soil}
    if (streets) Object.assign(shader.uniforms,streets.uniforms)
    const overlays=layers.map(({map,area,opacity},i)=>{
      shader.uniforms[`overlayMap${i}`]=map
      shader.uniforms[`overlayArea${i}`]={value:new THREE.Vector4(area.x,area.z,area.width,area.depth)}
      shader.uniforms[`overlayOpacity${i}`]=opacity
      return `if (overlayOpacity${i}>0.) {
        vec4 r=overlayArea${i};
        float edge=min(r.z*.5-abs(vGround.x-r.x),r.w*.5-abs(vGround.y-r.y));
        if (edge>0.) {
          vec2 uv=vec2(.5+(vGround.x-r.x)/r.z,.5-(vGround.y-r.y)/r.w);
          diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(overlayMap${i},uv).rgb,overlayOpacity${i}*smoothstep(0.,30.,edge));
        }
      }`
    }).join('\n')
    shader.fragmentShader = `varying vec2 vGround;
      uniform sampler2D soil;
      ${layers.map((_,i)=>`uniform sampler2D overlayMap${i}; uniform vec4 overlayArea${i}; uniform float overlayOpacity${i};`).join('\n')}
      float h21(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
      ${streets?.shader??''}
      ${streets?squareShader:''}
      ` + shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      ${overlays}
      {
        float dist=length(vViewPosition);
        float luma=dot(diffuseColor.rgb,vec3(.3,.55,.15));
        float woody=1.-smoothstep(.07,.16,luma);
        float near=1.-smoothstep(80.,490.,dist);
        float grass=smoothstep(.15,.43,1.-diffuseColor.b/max(.02,diffuseColor.g));
        float paving=(1.-grass)*smoothstep(.26,.41,luma);
        float grain=dot(texture2D(soil,vGround/6.).rgb,vec3(1.,1.95,1.3))-1.;
        grain+=.45*(texture2D(soil,mat2(.032,.024,-.024,.032)*vGround).g*4.2-1.);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.86,.91,1.02),grass);
        vec2 block=vGround*vec2(1.82,2.7);
        block.x+=.5*mod(floor(block.y),2.);
        vec2 seam=abs(fract(block)-.5);
        float joint=smoothstep(.441,.493,max(seam.x,seam.y));
        diffuseColor.rgb*=1.+paving*(1.-smoothstep(20.,95.,dist))*((h21(floor(block))-.5)*.15-joint*.22);
        float blot=n2(vGround*.075+4.2)-.5;
        float crowns=(n2(vGround*.16+1.7)-.5)*.5+(n2(vGround*.42+8.3)-.5)*.35;
        float far=smoothstep(120.,900.,dist)*(1.-smoothstep(3000.,7000.,dist));
        diffuseColor.rgb*=1.+grain*near*(.19+.57*grass)+blot*.26*near+crowns*(woody+.33*grass)*(.45+far)*(.4+.6*near+far);
        float green=clamp((diffuseColor.g-diffuseColor.b)*4.,0.,1.)*(1.-woody);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.28,1.1,.72),smoothstep(.05,.3,n2(vGround*.06+11.)-.35)*green*near*.8);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.8,.92,.8),smoothstep(.55,.8,n2(vGround*.11+5.))*green*near*.6);
        ${streets?`diffuseColor.rgb=streets(diffuseColor.rgb,vGround,dist);
        vec4 square=squareGround(vGround,clamp(.55*max(length(dFdx(vGround)),length(dFdy(vGround))),.001,.7));
        diffuseColor.rgb=mix(diffuseColor.rgb,square.rgb,square.a);`:''}
      }`)
    if (streets) shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+squareNormal)
  }
  return material
}

/** A photograph blended on top of a sheet. Its map and opacity can change during the game. */
type Overlay={ map:{value:THREE.Texture}, area:Area, opacity:{value:number} }
/** A ground texture. The overlays of `over` are blended on top of it, the last one above. */
export type Sheet={ map:THREE.Texture, area:Area, over?:Overlay[] }

/**
 * A coarse version of the near ground: squares of `size` cells simplified by `error` metres, drawn from `from` metres on.
 * It sinks by `sink` metres at most, or the houses would float.
 * A cell of the river banks is drawn in full only where its true surface lies more than `bank` metres off the plain cell.
 */
type Level={ size:number, error:number, sink:number, from:number, bank:number }

/** Rests now and then, so that the page stays responsive. `dense` cells get a finer grid, `wet` ones lie under a river. */
export async function terrain(scene: THREE.Scene, ground: Ground, sheets:Sheet[], farMap:THREE.Texture, soil?:THREE.Texture, dense?:(x:number,z:number)=>boolean, mobile=false, wet?:(x:number,z:number)=>boolean, streets?:ReturnType<typeof roadSurface>) {
  // From afar the thin pavements the coarse ground covers have the colour of the photograph below. A pixel of a phone
  // is a metre at 500 m, and the error of the coarse versions is 1 m from 200 m and 4.5 m from 450 m: sectors of 320 m
  // and then tiles of 1280 m, twice, the second time with the river banks plain. Along the banks the ground keeps the
  // shading of the full one up to 800 m, where it would show as dark outlines. The desktop keeps blocks and tiles.
  const levels:Level[]=mobile
    ? [{size:block/2,error:1,sink:1,from:200,bank:.6},{size:tile,error:4.5,sink:3,from:450,bank:.6},{size:tile,error:4.5,sink:3,from:800,bank:Infinity}]
    : [{size:block,error:1,sink:1,from:900,bank:-1},{size:tile,error:2,sink:2,from:2600,bank:Infinity}]
  for (const size of [tile,...levels.map(l=>l.size)]) coarsen[size]??=coarsener(size)
  const unit=levels.at(-1)!.size
  const [west,north]=[Math.min(...sheets.map(({area:a})=>a.x-a.width/2)),Math.min(...sheets.map(({area:a})=>a.z-a.depth/2))]
  // Squares start from the corner of the last sheet, so that few of them lie across two sheets.
  const last=sheets.at(-1)!.area, snap=(low:number,corner:number)=>corner-Math.ceil((corner-low)/(5*unit))*5*unit
  const [left,top]=[snap(west,last.x-last.width/2),snap(north,last.z-last.depth/2)]
  const [east,south]=[Math.max(...sheets.map(({area:a})=>a.x+a.width/2)),Math.max(...sheets.map(({area:a})=>a.z+a.depth/2))]
  const edgesX=sheets.flatMap(({area:a})=>[a.x-a.width/2,a.x+a.width/2]), edgesZ=sheets.flatMap(({area:a})=>[a.z-a.depth/2,a.z+a.depth/2])
  // The far grid is finer around the detailed sheets, so that their edges meet without gaps.
  function wide(low:number,high:number,edges:number[]) {
    const middle=(low+high)/2, from=Math.floor(Math.min(low-120,middle-1500)/60)*60, to=Math.ceil(Math.max(high+120,middle+1500)/60)*60
    const values:number[]=[]
    for (let x=-6000;x<=6000;x+=x<from || x>=to?60:30) values.push(x)
    // It has a line along every edge, also where an edge falls between two of its steps.
    return [...new Set([...values,...edges])].sort((a,b)=>a-b)
  }
  const farX=wide(west,east,edgesX), farZ=wide(north,south,edgesZ)
  // Along such an edge the far grid is straight between two of its lines, so the sheet is too.
  const oddX=new Set(edgesX.filter(v=>v%30)), oddZ=new Set(edgesZ.filter(v=>v%30))
  const covered=(x:number,z:number)=>sheets.some(({area})=>contains(area,x,z))
  function height(x:number,z:number) {
    const across=oddX.has(x) && !(covered(x-1,z) && covered(x+1,z)), down=oddZ.has(z) && !(covered(x,z-1) && covered(x,z+1))
    if (across===down) return ground(x,z)
    const v=across?z:x, lines=across?farZ:farX, i=lines.findIndex(line=>line>v), [a,b]=[lines[i-1],lines[i]], t=(v-a)/(b-a)
    return across?ground(x,a)*(1-t)+ground(x,b)*t:ground(a,z)*(1-t)+ground(b,z)*t
  }
  const narrow=(low:number,high:number)=>Array.from({length:(high-low)/5+1},(_,i)=>low+5*i)
  for (const close of [false,true]) {
    const xs=close?narrow(left,east):farX, zs=close?narrow(top,south):farZ
    const layer:Sheet[]=close?sheets:[{map:farMap,area:{x:0,z:0,width:12000,depth:12000}}]
    const n=xs.length, rows=zs.length, nodes=n*rows
    // Cells drawn with a finer grid of their own. Its edges stay straight where it meets a coarse cell.
    const split=new Map<number,number>(), parts=3, own=(parts+1)**2+4
    if (close && dense) for (let row=0;row<rows-1;row++) for (let col=0;col<n-1;col++)
      if (dense(xs[col]+2.5,zs[row]+2.5)) split.set(row*n+col,nodes+split.size*own)
    const count=nodes+split.size*own, points=new Float32Array(count*3)
    // Close sectors have the size of the coarse hierarchy; the far ground is one piece.
    const span=close?block/2:Infinity
    const sectors=new Map<number,number[]>(), owner=new Uint8Array(nodes)
    const plain=(i:number,out:number[])=>{ out.push(i,i+n,i+1,i+1,i+n,i+n+1) }
    const cell=(i:number,out:number[])=>{
      const first=split.get(i), m=parts+1
      if (first===undefined) plain(i,out)
      else for (let v=0;v<parts;v++) for (let u=0;u<parts;u++) {
        const j=first+v*m+u
        out.push(j,j+m,j+1,j+1,j+m,j+m+1)
      }
    }
    const place=(i:number,x:number,y:number,z:number)=>{
      points[3*i]=x
      points[3*i+1]=y
      points[3*i+2]=z
    }
    const within=(v:number,middle:number,size:number)=>Math.abs(v-middle)<=size/2
    // For the row at hand: the x-ranges that need a height, and those of each sheet that owns the cells.
    let around:number[]=[], crossed:number[]=[]
    for (let row=0;row<rows;row++) for (let col=0;col<n;col++) {
      const i=row*n+col, x=xs[col], z=zs[row], mx=(x+xs[col+1])/2
      if (!col) {
        if (row%80===79) await nextTask()
        around=[]; crossed=[]
        const mz=(z+zs[row+1])/2
        sheets.forEach(({area:a},k)=>{
          if (within(z,a.z,a.depth+10)) around.push(a.x-a.width/2-5,a.x+a.width/2+5)
          if (within(mz,a.z,a.depth)) crossed.push(k,a.x-a.width/2,a.x+a.width/2)
        })
      }
      let near=!close
      for (let k=0;k<around.length && !near;k+=2) near=x>=around[k] && x<=around[k+1]
      place(i,x,near?height(x,z):0,z)
      if (row===rows-1 || col===n-1) continue
      // Where sheets overlap the last one wins.
      let sheet=-1
      for (let k=0;k<crossed.length;k+=3) if (mx>=crossed[k+1] && mx<=crossed[k+2]) sheet=crossed[k]
      if ((sheet>=0)!==close) continue
      const key=(Math.floor(row/span)*n+Math.floor(col/span))*8+Math.max(0,sheet)
      if (!sectors.has(key)) sectors.set(key,[])
      cell(i,sectors.get(key)!)
      owner[i]=close?key%8+1:1
      const first=split.get(i)
      if (first===undefined) continue
      const m=parts+1
      for (let v=0;v<m;v++) for (let u=0;u<m;u++) {
        const px=x+5*u/parts, pz=z+5*v/parts, j=first+v*m+u
        const alongX=v===0 && !split.has(i-n) || v===parts && !split.has(i+n)
        const alongZ=u===0 && !split.has(i-1) || u===parts && !split.has(i+1)
        const a=u/parts, b=v/parts
        place(j,px,alongX?ground(x,pz)*(1-a)+ground(x+5,pz)*a:alongZ?ground(px,z)*(1-b)+ground(px,z+5)*b:ground(px,pz),pz)
      }
    }
    // How far a bank cell, drawn in full, lies from the same cell drawn plain. A cell drawn plain has corners of its
    // own, after the nodes of the full one, which shade as the inside of the cell does.
    const off=new Map<number,number>()
    for (const [i,first] of split) {
      const [a,b,c,d]=[i,i+1,i+n,i+n+1].map(k=>points[3*k+1]), m=parts+1
      ;[i,i+1,i+n,i+n+1].forEach((k,q)=>place(first+m*m+q,points[3*k],points[3*k+1],points[3*k+2]))
      let most=0
      for (let v=0;v<m;v++) for (let u=0;u<m;u++) {
        const tx=u/parts, tz=v/parts, plainHeight=tx+tz<=1?a*(1-tx-tz)+b*tx+c*tz:d*(tx+tz-1)+b*(1-tz)+c*(1-tx)
        most=Math.max(most,Math.abs(points[3*(first+v*m+u)+1]-plainHeight))
      }
      off.set(i,most)
    }
    await nextTask()
    // Shared normals avoid a change of light along sector boundaries.
    const normals=new Float32Array(count*3)
    for (const indices of sectors.values()) for (let k=0;k<indices.length;k+=3) {
      const a=3*indices[k], b=3*indices[k+1], c=3*indices[k+2]
      const ux=points[c]-points[b], uy=points[c+1]-points[b+1], uz=points[c+2]-points[b+2]
      const vx=points[a]-points[b], vy=points[a+1]-points[b+1], vz=points[a+2]-points[b+2]
      const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx
      normals[a]+=x; normals[a+1]+=y; normals[a+2]+=z
      normals[b]+=x; normals[b+1]+=y; normals[b+2]+=z
      normals[c]+=x; normals[c+1]+=y; normals[c+2]+=z
    }
    await nextTask()
    const direct=(i:number,x:number,y:number,z:number)=>{
      const l=Math.hypot(x,y,z) || 1
      normals[3*i]=x/l
      normals[3*i+1]=y/l
      normals[3*i+2]=z/l
    }
    for (let i=0;i<nodes;i++) direct(i,normals[3*i],normals[3*i+1],normals[3*i+2])
    const sloped=(i:number)=>{
      const x=points[3*i], y=points[3*i+1], z=points[3*i+2], slope=(h:number)=>Math.max(-1,Math.min(1,h-y))
      direct(i,-slope(ground(x+1,z)),1,-slope(ground(x,z+1)))
    }
    for (let i=nodes;i<count;i++) sloped(i)
    // A node with bank cells all around belongs to no triangle of the full ground, only to the plain cells seen from afar.
    for (const i of split.keys()) for (const k of [i,i+1,i+n,i+n+1]) if (!normals[3*k+1]) sloped(k)
    for (const first of split.values()) {
      const m=parts+1, inner=[first+m+1,first+m+2,first+2*m+1,first+2*m+2]
      const x=inner.reduce((sum,k)=>sum+normals[3*k],0), y=inner.reduce((sum,k)=>sum+normals[3*k+1],0), z=inner.reduce((sum,k)=>sum+normals[3*k+2],0)
      for (let q=0;q<4;q++) direct(first+m*m+q,x,y,z)
    }
    await nextTask()
    const materials=layer.map(sheet=>groundMaterial(sheet,soil,close?streets:undefined))
    const slot=new Int32Array(count).fill(-1)
    // Each mesh has vertices of its own: the GPU receives only the ground that comes into view.
    const add=(key:number,indices:number[],parent:THREE.Object3D,bounds=new THREE.Box3())=>{
      const geo=new THREE.BufferGeometry(), used:number[]=[], order=new Uint32Array(indices.length)
      for (let k=0;k<indices.length;k++) {
        const i=indices[k]
        order[k]=slot[i]<0?slot[i]=used.push(i)-1:slot[i]
      }
      geo.setIndex(new THREE.BufferAttribute(used.length>=65535?order:Uint16Array.from(order),1))
      const position=new Float32Array(used.length*3), normal=new Float32Array(used.length*3)
      for (let j=0;j<used.length;j++) {
        const i=3*used[j]
        position[3*j]=points[i]; position[3*j+1]=points[i+1]; position[3*j+2]=points[i+2]
        normal[3*j]=normals[i]; normal[3*j+1]=normals[i+1]; normal[3*j+2]=normals[i+2]
        slot[used[j]]=-1
      }
      geo.setAttribute('position',new THREE.BufferAttribute(position,3))
      geo.setAttribute('normal',new THREE.BufferAttribute(normal,3))
      if (bounds.isEmpty()) bounds.setFromBufferAttribute(geo.getAttribute('position') as THREE.BufferAttribute)
      geo.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere())
      const mesh=new THREE.Mesh(geo,materials[key%8])
      mesh.receiveShadow=close
      parent.add(mesh)
      return mesh
    }
    if (!close) {
      // The far ground lies beyond the reach of the drone, and the haze softens it more and more: the farther a node is
      // from the sheets, the more metres it may be off. A pixel is worth `pixel` metres per metre of distance, and a
      // multiple of that where the haze is thick (as in the finishing pass of daylight.ts). It sinks half as much as it
      // rises: a house a little deeper in the ground goes unnoticed, one that floats on the skyline does not.
      const margin=250, [pixel,haze]=mobile?[100,4]:[1000,0], allow=new Float32Array(nodes)
      const across=sheets.map(({area:a})=>xs.map(x=>a.width/2-Math.abs(x-a.x))), down=sheets.map(({area:a})=>zs.map(z=>a.depth/2-Math.abs(z-a.z)))
      for (let row=0;row<rows;row++) for (let col=0;col<n;col++) {
        let inside=-Infinity
        for (let k=0;k<sheets.length;k++) inside=Math.max(inside,Math.min(across[k][col],down[k][row]))
        const d=margin+Math.max(0,-inside)
        allow[row*n+col]=d/pixel*(1+haze*(1-Math.exp(-d*(.000125+.000000062*d))))
      }
      const at=(c:number,r:number)=>r*n+c, drawn=(c:number,r:number)=>c>=0 && r>=0 && c<n-1 && r<rows-1 && owner[at(c,r)]===1
      // Two squares across, cut where the sheets leave the fewest cells to draw.
      const cut=(cells:number,used:(line:number)=>number)=>{
        let best=-1, least=Infinity
        for (let line=Math.max(0,cells-tile);line<=Math.min(cells,tile);line++) if (used(line)<least) [best,least]=[line,used(line)]
        return best
      }
      const cutX=cut(n-1,line=>{ let k=0; for (let r=0;r<rows-1;r++) k+=Number(drawn(line-1,r) || drawn(line,r)); return k })
      const cutZ=cut(rows-1,line=>{ let k=0; for (let c=0;c<n-1;c++) k+=Number(drawn(c,line-1) || drawn(c,line)); return k })
      const side=tile+1
      // One piece on each side of the cut, so that the one out of view is not drawn.
      for (const col0 of [cutX-tile,cutX]) {
        const indices:number[]=[]
        for (const row0 of [cutZ-tile,cutZ]) {
          // Only the two sides where the squares meet need all their nodes.
          const borders=(col0<cutX?2:1)|(row0<cutZ?8:4)
          const heights=new Float32Array(side*side), up=new Float32Array(side*side), down=new Float32Array(side*side), keep=new Uint8Array(tile*tile)
          const node=(j:number)=>(row0+Math.floor(j/side))*n+col0+j%side
          for (let j=0;j<heights.length;j++) {
            const c=col0+j%side, r=row0+Math.floor(j/side)
            if (c>=0 && r>=0 && c<n && r<rows) {
              heights[j]=points[3*node(j)+1]
              up[j]=allow[node(j)]
              down[j]=up[j]/2
            }
          }
          for (let j=0;j<keep.length;j++) keep[j]=Number(!drawn(col0+j%tile,row0+Math.floor(j/tile)))
          coarsen[tile](heights,keep,up,down,(a,b,c)=>indices.push(node(a),node(b),node(c)),borders)
          for (let j=0;j<keep.length;j++) if (keep[j] && drawn(col0+j%tile,row0+Math.floor(j/tile))) plain(at(col0+j%tile,row0+Math.floor(j/tile)),indices)
        }
        if (indices.length) add(0,indices,scene)
      }
      continue
    }
    // Squares of every level, nested: a square holds the finer levels inside it, which it shows up to its distance.
    type Square={key:number, col:number, row:number, bounds:THREE.Box3, fine:THREE.Mesh[], home:THREE.Object3D, group?:THREE.Group}
    const squares=levels.map(()=>new Map<string,Square>())
    for (const [key,indices] of sectors) {
      const at=Math.floor(key/8), cells=[at%n*span,Math.floor(at/n)*span], chain:Square[]=[]
      for (let k=levels.length-1;k>=0;k--) {
        const {size}=levels[k], col=Math.floor(cells[0]/size)*size, row=Math.floor(cells[1]/size)*size, name=[col,row,key%8].join()
        if (!squares[k].has(name)) {
          const home=k+1<levels.length?chain[k+1].group!:scene, square:Square={key,col,row,bounds:new THREE.Box3(),fine:[],home}
          if (k) home.add(square.group=new THREE.Group())
          squares[k].set(name,square)
        }
        chain[k]=squares[k].get(name)!
      }
      const bounds=new THREE.Box3()
      chain[0].fine.push(add(key,indices,chain[0].home,bounds))
      for (const square of chain) square.bounds.union(bounds)
    }
    const banks=new Uint8Array(nodes)
    for (const i of split.keys()) banks[i]=1
    // Close to the rivers, where bridges and walls stand on the ground and the shadow map gives it no room, the coarse
    // ground may be off by 0.3 m at most: the error grows from there to its full value at 90 m from a bank cell.
    // Distances in squares of 20 m.
    const wide=Math.ceil(n/4), tall=Math.ceil(rows/4), away=new Uint8Array(wide*tall).fill(255)
    for (const i of split.keys()) away[(Math.floor(i/n)>>2)*wide+((i%n)>>2)]=0
    for (let i=wide+1;i<away.length;i++) away[i]=Math.min(away[i],away[i-1]+2,away[i-wide]+2,away[i-wide-1]+3,away[i-wide+1]+3)
    for (let i=away.length-wide-2;i>=0;i--) away[i]=Math.min(away[i],away[i+1]+2,away[i+wide]+2,away[i+wide+1]+3,away[i+wide-1]+3)
    // Squares of 20 m with water, known before asking for every node.
    const damp=new Uint8Array(wide*tall)
    if (wet) for (let r=0;r<rows;r+=2) for (let c=0;c<n;c+=2) if (wet(xs[c],zs[r])) damp[(r>>2)*wide+(c>>2)]=1
    const calm=Float32Array.from(away,k=>Math.min(1,Math.max(0,(k*10-10)/80)))
    // The network of a square, kept for the levels that share it.
    const networks=new Map<string,{triangles:number[], keep:Uint8Array, mine:Uint8Array}>()
    const simplified=(key:number,col:number,row:number,{size,error,sink,bank}:Level)=>{
      const side=size+1, sheet=key%8, name=[size,error,col,row,sheet].join()
      const at=(j:number)=>(row+Math.floor(j/size))*n+col+j%size
      if (!networks.has(name)) {
        const heights=new Float32Array(side*side), up=new Float32Array(side*side), down=new Float32Array(side*side), nodeAt=new Int32Array(side*side)
        const keep=new Uint8Array(size*size), mine=new Uint8Array(size*size), triangles:number[]=[]
        for (let r=0;r<side;r++) {
          const z=row+r, base=z*n+col, calmRow=(z>>2)*wide
          for (let c=0;c<side;c++) {
            const i=base+c, j=r*side+c, near=i<nodes && col+c<n
            nodeAt[j]=i
            heights[j]=i<nodes?points[3*i+1]:0
            const bound=error>.3?.3+(error-.3)*(near?calm[calmRow+((col+c)>>2)]:1):error
            // The other stretches of river have no bank cells, but the ground must not rise over their water: the bed is 1.2 m deep.
            up[j]=near && damp[calmRow+((col+c)>>2)] && wet!(xs[col+c],zs[z])?Math.min(bound,.7):bound
            down[j]=Math.min(bound,sink)
          }
        }
        // The cells of other sheets are left empty, and those of the river banks all stay.
        for (let r=0;r<size;r++) {
          const base=(row+r)*n+col
          for (let c=0;c<size;c++) {
            const i=base+c, j=r*size+c
            mine[j]=Number(col+c<n-1 && row+r<rows-1 && owner[i]===sheet+1)
            keep[j]=Number(!mine[j] || banks[i])
          }
        }
        coarsen[size](heights,keep,up,down,(a,b,c)=>{ triangles.push(nodeAt[a],nodeAt[b],nodeAt[c]) })
        networks.set(name,{triangles,keep,mine})
      }
      const {triangles,keep,mine}=networks.get(name)!, indices=triangles.slice()
      const here=(i:number)=>{ const c=i%n-col, r=Math.floor(i/n)-row; return c>=0 && c<size && r>=0 && r<size && owner[i]===sheet+1 }
      const emit=(a:number,b:number,c:number,chains:number[][]):void=>{
        for (const [p,q,r] of [[a,b,c],[b,c,a],[c,a,b]]) for (const [u,v,...line] of chains) {
          if (p===u && q===v) { emit(p,line[0],r,chains); emit(line[0],line[1],r,chains); emit(line[1],q,r,chains); return }
          if (p===v && q===u) { emit(p,line[1],r,chains); emit(line[1],line[0],r,chains); emit(line[0],q,r,chains); return }
        }
        indices.push(a,b,c)
      }
      for (let j=0;j<keep.length;j++) {
        if (!keep[j] || !mine[j]) continue
        const i=at(j), first=split.get(i), m=parts+1
        if (first===undefined) plain(i,indices)
        else if (off.get(i)!>bank) cell(i,indices)
        else if (bank<Infinity) {
          // The plain cell with corners of its own, and the nodes of the full cell along its sides.
          const [c0,c1,c2,c3]=[0,1,3,2].map(q=>first+m*m+q)
          const chains=[[c0,c1,first+1,first+2],[c0,c3,first+m,first+2*m],[c1,c2,first+m+parts,first+2*m+parts],[c3,c2,first+parts*m+1,first+parts*m+2]]
          emit(c0,c3,c1,chains)
          emit(c1,c3,c2,chains)
        } else {
          // Plain: only the sides along the edge of the piece, where a finer one may be drawn in full, get their nodes.
          const chains:number[][]=[]
          const edge=(neighbour:number,p:number,q:number,...line:number[])=>{ if (split.has(neighbour) && !here(neighbour)) chains.push([p,q,...line]) }
          edge(i-n,i,i+1,first+1,first+2)
          edge(i-1,i,i+n,first+m,first+2*m)
          edge(i+1,i+1,i+n+1,first+m+parts,first+2*m+parts)
          edge(i+n,i+n,i+n+1,first+parts*m+1,first+parts*m+2)
          emit(i,i+n,i+1,chains)
          emit(i+1,i+n,i+n+1,chains)
        }
      }
      return indices
    }
    let made=0
    for (const [k,level] of levels.entries()) for (const {key,col,row,bounds,fine,home,group} of squares[k].values()) {
      if (++made%8===0) await nextTask()
      add(key,simplified(key,col,row,level),home,bounds).userData={beyond:level.from,zone:bounds}
      if (group) group.userData={range:level.from,zone:bounds}
      // The shadow map takes the full version only, which leaves no acne on the ground.
      for (const mesh of fine) {
        mesh.castShadow=true
        mesh.userData={range:level.from,zone:bounds}
      }
    }
  }
}

export function waterways(scene: THREE.Scene, channels: Channel[]) {
  const pos:number[]=[], uv:number[]=[], depth:number[]=[], lane:number[]=[], index:number[]=[]
  // Stretches of river that leave the view on their own, as [river, start, end] in the index.
  const reaches:[number,number,number][]=[]
  const bed=(c:number,half:number)=>.07-bedAt(Math.abs(c)-half)
  channels.forEach((channel,k) => {
    let origin=0
    const fork=channels.filter(path=>path!==channel).flat().filter(p=>Math.abs(p.along)<42)
    channel.forEach(({x,z,y,half,along},i) => {
      const a=channel[Math.max(0,i-1)], b=channel[Math.min(i+1,channel.length-1)]
      const angle=Math.atan2(b.z-a.z,b.x-a.x), tx=Math.cos(angle), tz=Math.sin(angle)
      const off=pos.length/3
      // Offsets from the axis, in metres: the outer ones fade out over the sloping bank.
      const offsets=[-half-2.1,-half-1.2,-half-.5,-half+.6,-.55*half,0,.55*half,half-.6,half+.5,half+1.2,half+2.1]
      for (const c of offsets) {
        const u=x-tz*c, v=z+tx*c
        let d=bed(c,half)
        if (Math.abs(along)<30) for (const p of fork) d=Math.max(d,bed(Math.hypot(u-p.x,v-p.z),p.half))
        pos.push(u,y+0.07,v)
        uv.push(c,along)
        depth.push(d)
        lane.push(k)
      }
      if (!i) return
      const n=offsets.length
      if (i===1 || Math.abs(along-origin)>1250) {
        reaches.push([k,index.length,0])
        origin=along
      }
      for (let j=0;j<n-1;j++) index.push(off-n+j,off-n+j+1,off+j,off-n+j+1,off+j+1,off+j)
      reaches.at(-1)![2]=index.length
    })
  })
  // Crests of the weirs as (river, metres upstream of the confluence); the shader draws the fall below each.
  const lips=channels.flatMap((channel,k)=>channel.weirs.map(d=>new THREE.Vector2(k,d))).slice(0,64)
  while (lips.length<64) lips.push(new THREE.Vector2(-1,0))
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setAttribute('depth',new THREE.Float32BufferAttribute(depth,1))
  geo.setAttribute('lane',new THREE.Float32BufferAttribute(lane,1))
  geo.setIndex(index)
  // The destination alpha records how much of the bank is still visible through the water.
  const material = new THREE.MeshPhongMaterial({
    color:0xffffff,specular:0x343738,shininess:135,transparent:true,
    blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor
  })
  const time = { value:0 }
  const tone=(hex:string)=>({value:new THREE.Color(hex)})
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,{
      seconds:time, lips:{value:lips},
      deep:tone('#424637'), shallow:tone('#958264'), horizon:tone('#deebef'), zenith:tone('#779ac1'), foamColor:tone('#e4ebe5'),
    })
    shader.vertexShader = `varying vec2 river; varying float vDepth; varying vec3 vWater; varying float vLane;
      attribute float depth; attribute float lane;
      ` + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n river = uv; vDepth = depth; vLane = lane;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vWater = (modelMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader = `uniform float seconds; uniform vec2 lips[64]; uniform vec3 deep, shallow, horizon, zenith, foamColor;
      varying vec2 river; varying float vDepth; varying vec3 vWater; varying float vLane;
      float h21(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
      ` + shader.fragmentShader
      .replace('#include <color_fragment>',`
        float u=river.x, s=river.y+seconds*1.1;
        float dp=max(vDepth,0.);
        if (dp<.01) discard;
        // A shared wave phase keeps the reflections continuous where the two rivers meet.
        vec2 wp=vWater.xz;
        // Bend the wave fronts, otherwise the sum reads as a woven pattern from above.
        vec2 bent=wp+vec2(n2(wp*.19),n2(wp*.19+13.7))*3.+vec2(n2(wp*1.1+5.),n2(wp*1.1+21.))*.65;
        vec2 g=vec2(0.); float h=0.;
        vec4 k1=vec4(1.7,.6,.7,0.), k2=vec4(-2.9,1.4,1.1,2.), k3=vec4(4.6,-2.1,1.9,4.), k4=vec4(.9,3.8,.8,1.), k5=vec4(-6.3,-3.6,2.4,3.), k6=vec4(8.1,4.4,3.1,5.);
        float ph;
        ph=dot(k1.xy,bent)+k1.w+seconds*k1.z; h+=.5*sin(ph);  g+=.5*k1.xy*cos(ph);
        ph=dot(k2.xy,bent)+k2.w+seconds*k2.z; h+=.4*sin(ph);  g+=.4*k2.xy*cos(ph);
        ph=dot(k3.xy,bent)+k3.w+seconds*k3.z; h+=.25*sin(ph); g+=.25*k3.xy*cos(ph);
        ph=dot(k4.xy,bent)+k4.w+seconds*k4.z; h+=.2*sin(ph);  g+=.2*k4.xy*cos(ph);
        ph=dot(k5.xy,bent)+k5.w+seconds*k5.z; h+=.12*sin(ph); g+=.12*k5.xy*cos(ph);
        ph=dot(k6.xy,bent)+k6.w+seconds*k6.z; h+=.08*sin(ph); g+=.08*k6.xy*cos(ph);
        g*=.6+.8*n2(wp*.35);
        h*=1.-.7*smoothstep(50.,240.,length(vViewPosition));
        float closeUp=1.-smoothstep(25.,170.,length(vViewPosition));
        vec2 q=wp*3.1; float a0=n2(q);
        g+=vec2(n2(q+vec2(.3,0.))-a0,n2(q+vec2(0.,.3))-a0)*(1./.3)*.55*closeUp;
        q=wp*8.3+7.7; a0=n2(q);
        g+=vec2(n2(q+vec2(.3,0.))-a0,n2(q+vec2(0.,.3))-a0)*(1./.3)*.4*closeUp;
        float calm=mix(.45,1.,smoothstep(.1,1.2,dp))*(1.-.75*smoothstep(90.,520.,length(vViewPosition)));
        vec3 wn=normalize(vec3(-g.x*.032*calm,1.,-g.y*.032*calm));
        vec3 V=normalize(cameraPosition-vWater);
        float cosv=clamp(dot(wn,V),0.,1.);
        float fres=.037+.77*pow(1.-cosv,3.55);
        vec3 R=reflect(-V,wn);
        vec3 sky=mix(horizon,zenith,smoothstep(.0,.65,R.y));
        float depthT=smoothstep(.0,1.25,dp);
        vec3 body=mix(shallow,deep,depthT);
        body*=1.+h*.07*depthT+(n2(vec2(u*1.6,s*1.2))-.5)*.16;
        float shore=1.-smoothstep(.0,.45,dp);
        float wobble=n2(vec2(u*3.,s*2.2+seconds*.7));
        diffuseColor.rgb=body;
        // Foam at the weir and thin lines on the shallows.
        float d=-9.;
        for (int i=0;i<64;i++) if (abs(lips[i].x-vLane)<.5) { float t=lips[i].y-river.y; if (t>-.6 && t<14.) d=t; }
        float streak=n2(vec2(u*5.5,s*.7))*.6+n2(vec2(u*13.,s*1.9))*.4;
        float drop=smoothstep(-.2,.35,d)*(1.-smoothstep(.5,1.2,d));
        float foam=smoothstep(.23,.9,d)*(1.-smoothstep(1.1,5.2,d+(streak-.5)*5.5+h*.6));
        float lace=shore*smoothstep(.55,.85,wobble)*.34;
        float fizz=n2(vec2(u*19.,s*6.));
        float whiteness=clamp(drop*(.18+streak*.86)+foam*(.11+streak*.48+fizz*.39)+lace,0.,1.);
        diffuseColor.rgb=mix(diffuseColor.rgb,foamColor,whiteness);
        // Keep exposed shallow margins visible through the water, as in the March view of the confluence.
        diffuseColor.a=smoothstep(.0,1.1,dp)*mix(.8,1.,depthT);
        float mirror=fres*(1.-whiteness)*(.6+.4*depthT);
      `)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
      .replace('#include <opaque_fragment>',`
        outgoingLight=mix(outgoingLight,sky*(.85+.3*smoothstep(.2,.9,h*.5+.5)),clamp(mirror,0.,.85));
        #include <opaque_fragment>`)
  }
  // The 11 points across and a section every 3 m, then 7 points and a section every 6 m, then a few points and a
  // section every 12 m, or where the level drops. Each stretch has all of them, one drawn at a time.
  const [near,far]=[150,450]
  const versions=[{lanes:[0,2,3,5,7,8,10],every:2,from:near,to:far},{lanes:[0,3,5,7,10],every:4,from:far,to:Infinity}]
  function simplified(start:number,end:number,lanes:number[],every:number) {
    const first=index[start], rows=(end-start)/60, out:number[]=[]
    for (let i=1,from=first;i<=rows;i++) {
      const to=first+11*i
      if (i<rows && i%every && Math.abs(pos[3*to+1]-pos[3*from+1])<.3) continue
      for (let j=1;j<lanes.length;j++) {
        const [a,b]=[lanes[j-1],lanes[j]]
        out.push(from+a,from+b,to+a,from+b,to+b,to+a)
      }
      from=to
    }
    return out
  }
  for (const [k,start,end] of reaches) {
    const zone=new THREE.Box3(), vertex=new THREE.Vector3()
    for (let i=start;i<end;i++) zone.expandByPoint(vertex.fromArray(pos,3*index[i]))
    const full=new THREE.BufferGeometry().setIndex(geo.index)
    full.setDrawRange(start,end-start)
    const stretches:[THREE.BufferGeometry,{range?:number,beyond?:number}][]=[[full,{range:near}]]
    for (const {lanes,every,from,to} of versions) {
      const rough=new THREE.BufferGeometry().setIndex(simplified(start,end,lanes,every))
      stretches.push([rough,to===Infinity?{beyond:from}:{beyond:from,range:to}])
    }
    for (const [stretch,levels] of stretches) {
      for (const [name,attribute] of Object.entries(geo.attributes)) stretch.setAttribute(name,attribute)
      stretch.boundingSphere=zone.getBoundingSphere(new THREE.Sphere())
      const mesh=new THREE.Mesh(stretch,material)
      mesh.name='Fiumi'
      mesh.userData={...levels,zone}
      mesh.receiveShadow=true
      // Under any other transparent surface, and always in the same order where the two rivers overlap.
      mesh.renderOrder=k/channels.length-1
      scene.add(mesh)
    }
  }
  return time
}

export { vegetation } from './vegetation.ts'
