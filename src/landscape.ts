import * as THREE from 'three'
import { type Channel, type Ground, bedAt } from './geo.ts'
import { type Area, contains } from './areas.ts'
import { nextTask } from './loading.ts'
import { coarsener } from './terrainDetail.ts'

// Cells of 5 m on the side of a block of ground, and of the tile of four that replaces it from afar.
const block=128, tile=2*block
const coarsen={[block]:coarsener(block),[tile]:coarsener(tile)}

function groundMaterial({map,area,over:layers=[]}:Sheet,soil?:THREE.Texture) {
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  const material=new THREE.MeshLambertMaterial({map})
  material.customProgramCacheKey=()=>String(layers.length)
  for (const {map} of layers) {
    map.value.colorSpace=THREE.SRGBColorSpace
    map.value.anisotropy=4
  }
  material.onBeforeCompile = shader => {
    shader.uniforms.sheet={value:new THREE.Vector4(area.x,area.z,area.width,area.depth)}
    shader.vertexShader = 'uniform vec4 sheet; varying vec2 vGround;\n' + shader.vertexShader
      .replace('#include <uv_vertex>','vMapUv = .5+(position.xz-sheet.xy)/vec2(sheet.z,-sheet.w);')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vGround = position.xz;')
    shader.uniforms.soil={value:soil}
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
      }`)
  }
  return material
}

/** A photograph blended on top of a sheet. Its map and opacity can change during the game. */
type Overlay={ map:{value:THREE.Texture}, area:Area, opacity:{value:number} }
/** A ground texture. The overlays of `over` are blended on top of it, the last one above. */
export type Sheet={ map:THREE.Texture, area:Area, over?:Overlay[] }

/** Rests now and then, so that the page stays responsive. */
export async function terrain(scene: THREE.Scene, ground: Ground, sheets:Sheet[], farMap:THREE.Texture, soil?:THREE.Texture, dense?:(x:number,z:number)=>boolean, mobile=false) {
  // Beyond this distance from a block of 2 x 2 sectors a coarse version of it is drawn, off by this many metres at most.
  // From there a metre is about a pixel, and the thin pavements it covers have the colour of the photograph below.
  const reach=mobile?350:900, error=1
  // The same for a whole tile, twice as coarse.
  const distant=mobile?900:2600
  const [west,north]=[Math.min(...sheets.map(({area:a})=>a.x-a.width/2)),Math.min(...sheets.map(({area:a})=>a.z-a.depth/2))]
  // Tiles start from the corner of the last sheet, so that few of them lie across two sheets.
  const last=sheets.at(-1)!.area, snap=(low:number,corner:number)=>corner-Math.ceil((corner-low)/(5*tile))*5*tile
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
    const n=xs.length, nodes=n*zs.length
    // Cells drawn with a finer grid of their own. Its edges stay straight where it meets a coarse cell.
    const split=new Map<number,number>(), parts=3, own=(parts+1)**2
    if (close && dense) for (let row=0;row<zs.length-1;row++) for (let col=0;col<n-1;col++)
      if (dense(xs[col]+2.5,zs[row]+2.5)) split.set(row*n+col,nodes+split.size*own)
    const count=nodes+split.size*own, points=new Float32Array(count*3)
    // Close sectors have the size of the coarse hierarchy; the far ones are only culled.
    const span=close?block/2:100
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
    let crossed:Sheet[]=[], around:Sheet[]=[]
    for (let row=0;row<zs.length;row++) for (let col=0;col<n;col++) {
      const i=row*n+col, x=xs[col], z=zs[row], mx=(x+xs[col+1])/2, mz=(z+zs[row+1])/2
      if (!col) {
        if (row%80===79) await nextTask()
        around=sheets.filter(({area:a})=>within(z,a.z,a.depth+10))
        crossed=sheets.filter(({area:a})=>within(mz,a.z,a.depth))
      }
      place(i,x,!close || around.some(({area:a})=>within(x,a.x,a.width+10))?height(x,z):0,z)
      if (row===zs.length-1 || col===n-1) continue
      // Where sheets overlap the last one wins.
      let sheet=-1
      for (const s of crossed) if (within(mx,s.area.x,s.area.width)) sheet=sheets.indexOf(s)
      if ((sheet>=0)!==close) continue
      const key=(Math.floor(row/span)*n+Math.floor(col/span))*8+Math.max(0,sheet)
      if (!sectors.has(key)) sectors.set(key,[])
      cell(i,sectors.get(key)!)
      owner[i]=key%8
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
    await nextTask()
    // Shared normals avoid a change of light along sector boundaries.
    const normals=new Float32Array(count*3)
    for (const indices of sectors.values()) for (let k=0;k<indices.length;k+=3) {
      const a=3*indices[k], b=3*indices[k+1], c=3*indices[k+2]
      const ux=points[c]-points[b], uy=points[c+1]-points[b+1], uz=points[c+2]-points[b+2]
      const vx=points[a]-points[b], vy=points[a+1]-points[b+1], vz=points[a+2]-points[b+2]
      const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx
      for (const i of [a,b,c]) {
        normals[i]+=x
        normals[i+1]+=y
        normals[i+2]+=z
      }
    }
    await nextTask()
    const direct=(i:number,x:number,y:number,z:number)=>{
      const l=Math.hypot(x,y,z) || 1
      normals[3*i]=x/l
      normals[3*i+1]=y/l
      normals[3*i+2]=z/l
    }
    for (let i=0;i<nodes;i++) direct(i,normals[3*i],normals[3*i+1],normals[3*i+2])
    for (let i=nodes;i<count;i++) {
      const x=points[3*i], y=points[3*i+1], z=points[3*i+2], slope=(h:number)=>Math.max(-1,Math.min(1,h-y))
      direct(i,-slope(ground(x+1,z)),1,-slope(ground(x,z+1)))
    }
    await nextTask()
    const materials=layer.map(sheet=>groundMaterial(sheet,soil))
    const slot=new Int32Array(count).fill(-1)
    // Each mesh has vertices of its own: the GPU receives only the ground that comes into view.
    const add=(key:number,indices:number[],parent:THREE.Object3D,bounds=new THREE.Box3())=>{
      const geo=new THREE.BufferGeometry(), used:number[]=[]
      geo.setIndex(indices.map(i=>slot[i]<0?slot[i]=used.push(i)-1:slot[i]))
      for (const [name,attr] of Object.entries({position:points,normal:normals})) {
        const values=new Float32Array(used.length*3)
        used.forEach((i,j)=>{ for (let k=0;k<3;k++) values[3*j+k]=attr[3*i+k] })
        geo.setAttribute(name,new THREE.BufferAttribute(values,3))
      }
      for (const i of used) slot[i]=-1
      if (bounds.isEmpty()) bounds.setFromBufferAttribute(geo.getAttribute('position') as THREE.BufferAttribute)
      geo.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere())
      const mesh=new THREE.Mesh(geo,materials[key%8])
      mesh.receiveShadow=close
      parent.add(mesh)
      return mesh
    }
    // Blocks of sectors of one sheet, which change level together.
    type Tile={key:number, col:number, row:number, near:THREE.Group, bounds:THREE.Box3}
    const tiles=new Map<string,Tile>()
    const blocks=new Map<string,{key:number, col:number, row:number, bounds:THREE.Box3, meshes:THREE.Mesh[], tile:Tile}>()
    for (const [key,indices] of sectors) {
      const bounds=new THREE.Box3()
      if (!close) {
        add(key,indices,scene)
        continue
      }
      const at=Math.floor(key/8), col=Math.floor(at%n/2)*block, row=Math.floor(at/n/2)*block
      const corner=[col-col%tile,row-row%tile], name=[...corner,key%8].join()
      if (!tiles.has(name)) tiles.set(name,{key,col:corner[0],row:corner[1],near:new THREE.Group(),bounds:new THREE.Box3()})
      const inside=tiles.get(name)!, part=[col,row,key%8].join()
      if (!blocks.has(part)) blocks.set(part,{key,col,row,bounds:new THREE.Box3(),meshes:[],tile:inside})
      blocks.get(part)!.meshes.push(add(key,indices,inside.near,bounds))
      blocks.get(part)!.bounds.union(bounds)
      inside.bounds.union(bounds)
    }
    const simplified=(key:number,col:number,row:number,size:number,error:number,cell:(i:number,out:number[])=>void)=>{
      const heights=new Float32Array((size+1)**2), keep=new Uint8Array(size**2), indices:number[]=[]
      const node=(j:number)=>(row+Math.floor(j/(size+1)))*n+col+j%(size+1)
      for (let j=0;j<heights.length;j++) {
        const i=node(j)
        heights[j]=i<nodes?points[3*i+1]:0
      }
      // The cells of other sheets are left empty, and those of the river banks all stay.
      const at=(j:number)=>(row+Math.floor(j/size))*n+col+j%size
      const drawn=(j:number)=>col+j%size<n-1 && row+Math.floor(j/size)<zs.length-1 && owner[at(j)]===key%8
      for (let j=0;j<keep.length;j++) keep[j]=Number(!drawn(j) || split.has(at(j)))
      coarsen[size](heights,keep,error,error,(a,b,c)=>indices.push(node(a),node(b),node(c)))
      for (let j=0;j<keep.length;j++) if (keep[j] && drawn(j)) cell(at(j),indices)
      return indices
    }
    let made=0
    for (const {key,col,row,bounds,meshes,tile:{near}} of blocks.values()) {
      if (++made%12===0) await nextTask()
      const far=add(key,simplified(key,col,row,block,error,cell),near,bounds)
      // The shadow map takes the full version only, which leaves no acne on the ground.
      far.userData={beyond:reach,zone:bounds}
      for (const mesh of meshes) {
        mesh.castShadow=true
        mesh.userData={range:reach,zone:bounds}
      }
    }
    for (const {key,col,row,near,bounds:zone} of tiles.values()) {
      if (++made%6===0) await nextTask()
      near.userData={range:distant,zone}
      scene.add(near)
      add(key,simplified(key,col,row,tile,2*error,plain),scene,zone).userData={beyond:distant,zone}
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
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vWater = position;')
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
