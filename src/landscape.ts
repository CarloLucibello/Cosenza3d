import * as THREE from 'three'
import { type Ground, type Network, type WaterPoint, random, clamp, weir } from './geo.ts'

export function daylight(scene: THREE.Scene, mobile: boolean) {
  const sun = new THREE.DirectionalLight(0xffedd3, 2.59)
  const direction = new THREE.Vector3(-0.84, 0.94, 0.32).normalize()
  sun.position.copy(direction).multiplyScalar(1100)
  sun.position.y += 276
  sun.target.position.set(0,276,0)
  sun.castShadow = true
  const size = mobile ? 1536 : 4096
  sun.shadow.mapSize.set(size,size)
  Object.assign(sun.shadow.camera, { near: 40, far: 2200, left:-685,right:685,top:650,bottom:-650 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.38
  sun.shadow.bias = -0.00006
  sun.shadow.radius = 1.7
  scene.add(sun,sun.target,new THREE.HemisphereLight(0xe4f1ff, 0xffe6d3,1.76))
  scene.fog = new THREE.FogExp2(0xc3d7e1,0.000426)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(9400,40,22),new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite:false,
    uniforms: { lightDir:{ value:direction } },
    vertexShader: `
      varying vec3 v;
      void main() {
        v=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 v;
      uniform vec3 lightDir;
      float hash(vec2 p) {
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec3 d=normalize(v);
        float h=max(0.,d.y);
        vec3 col=mix(vec3(.64,.77,.84),vec3(.115,.396,.73),smoothstep(.0,.48,pow(h,.78)));
        col=mix(col,vec3(.036,.202,.545),smoothstep(.36,1.,h));
        vec2 u=(d.xz/(h+.04))*vec2(1.2,2.4)+14.;
        float n=noise(u)*.53+noise(2.17*u)*.27+noise(4.4*u)*.14+noise(9.*u)*.06;
        float clouds=smoothstep(.56,.74,n)*smoothstep(.025,.19,h);
        col=mix(col,vec3(.94,.949,.947),.71*clouds);
        float sun=max(0.,dot(d,lightDir));
        col+=vec3(1.,.86,.56)*(.22*pow(sun,9.)+.36*pow(sun,190.)+smoothstep(.99989,.99999,sun));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-5
  sky.frustumCulled=false
  scene.add(sky)
  return sky
}

export function terrain(scene: THREE.Scene, ground: Ground, nearMap: THREE.Texture, farMap: THREE.Texture) {
  for (const close of [false,true]) {
    const radius=close?750:6000, map=close?nearMap:farMap
    const axis:number[]=[]
    for (let x=-radius;x<=radius;x+=close?5:x< -1500 || x>=1500?60:30) axis.push(x)
    const n=axis.length, points=new Float32Array(n*n*3), uv=new Float32Array(n*n*2)
    const grid=new THREE.BufferGeometry()
    const sectors=new Map<number,number[]>()
    for (let row=0;row<n;row++) for (let col=0;col<n;col++) {
      const i=row*n+col, x=axis[col], z=axis[row]
      points[3*i]=x
      points[3*i+1]=ground(x,z)
      points[3*i+2]=z
      uv[2*i]=.5+x/(2*radius)
      uv[2*i+1]=.5-z/(2*radius)
      if (row===n-1 || col===n-1) continue
      if (!close && Math.max(Math.abs(x+15),Math.abs(z+15))<750) continue
      const key=Math.floor(row/50)*10+Math.floor(col/50)
      if (!sectors.has(key)) sectors.set(key,[])
      sectors.get(key)!.push(i,i+n,i+1,i+1,i+n,i+n+1)
    }
    // Shared normals avoid a change of light along sector boundaries.
    grid.setAttribute('position',new THREE.BufferAttribute(points,3))
    grid.setAttribute('uv',new THREE.BufferAttribute(uv,2))
    grid.setIndex([...sectors.values()].flat())
    grid.computeVertexNormals()
    map.colorSpace=THREE.SRGBColorSpace
    map.anisotropy=4
    const material=new THREE.MeshLambertMaterial({map})
    for (const indices of sectors.values()) {
      const geo=new THREE.BufferGeometry()
      for (const [name,attr] of Object.entries(grid.attributes)) geo.setAttribute(name,attr)
      geo.setIndex(indices)
      const bounds=new THREE.Box3(), vertex=new THREE.Vector3()
      for (const i of indices) bounds.expandByPoint(vertex.fromArray(points,3*i))
      geo.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere())
      const mesh=new THREE.Mesh(geo,material)
      mesh.receiveShadow=mesh.castShadow=close
      scene.add(mesh)
    }
  }
}

export function waterways(scene: THREE.Scene, channels: WaterPoint[][]) {
  const pos:number[]=[], uv:number[]=[], index:number[]=[]
  for (const channel of channels) {
    channel.forEach(({x,z,y,half,along},i) => {
      const a=channel[Math.max(0,i-1)], b=channel[Math.min(i+1,channel.length-1)]
      const angle=Math.atan2(b.z-a.z,b.x-a.x)
      const off=pos.length/3
      for (const side of [-1,0,1]) {
        const d=(half+1.6)*side
        pos.push(x-Math.sin(angle)*d,y+0.07,z+Math.cos(angle)*d)
        uv.push(side,along)
      }
      if (!i) return
      for (const j of [off,off+1]) index.push(j-3,j-2,j,j-2,j+1,j)
    })
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const material = new THREE.MeshPhongMaterial({color:0x3e797b,specular:0x9abab6,shininess:31,side:THREE.DoubleSide})
  const time = { value:0 }
  material.onBeforeCompile = shader => {
    shader.uniforms.seconds = time
    shader.uniforms.lip = {value:weir}
    shader.vertexShader = 'varying vec2 river;\n' + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n river = uv;')
    shader.fragmentShader = 'uniform float seconds, lip; varying vec2 river;\n' + shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float s=river.y+seconds*1.35, u=river.x;
      float w=sin(s*4.+sin(u*17.+s*.6)*1.3)+sin(s*6.6-u*13.)*.55;
      float wave=sin(s*3.1+u*52.)*.4+sin(u*115.-s*1.5)*.24;
      float edge=smoothstep(.42,.98,abs(river.x));
      diffuseColor.rgb*=1.+w*.095+wave*.075;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.32,.195),edge*.69);
      diffuseColor.rgb+=.17*smoothstep(1.38,1.64,w+wave*.35);
      float d=lip-river.y;
      float drop=smoothstep(-.2,.35,d)*(1.-smoothstep(.5,1.2,d));
      float foam=smoothstep(.23,.9,d)*(1.-smoothstep(1.1,4.6,d+wave+w*.53));
      float fizz=sin(u*159.+.76*sin(s*10.+u*67.))*.2+wave*.22;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.88,.84),clamp(drop*(.52+fizz)+foam*(.83+fizz),0.,1.));
    `)
  }
  const mesh=new THREE.Mesh(geo,material)
  mesh.receiveShadow=true
  scene.add(mesh)
  return time
}

function foliageGeometry() {
  const g = new THREE.IcosahedronGeometry(1,0)
  const pos = g.getAttribute('position')
  const colors:number[] = []
  for (let i=0;i<pos.count;i++) {
    const l=clamp(.83+pos.getY(i)*.39,.45,1.2)
    colors.push(l,l,l*.97)
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

export function vegetation(scene: THREE.Scene, trees: Network['trees'], ground: Ground, mobile: boolean) {
  const rand=random(6631), dummy=new THREE.Object3D(), color=new THREE.Color()
  const crownGeo=foliageGeometry(), trunkGeo=new THREE.CylinderGeometry(.13,.21,1,5,1,true)
  const crownMat=new THREE.MeshLambertMaterial({vertexColors:true})
  const trunkMat=new THREE.MeshLambertMaterial({color:0x6a5137})
  const palette=['#688238','#677a38','#809142','#486c32','#6e833c','#538045','#678b48','#3c5a35','#788140']
  const buckets = new Map<number,Network['trees']>()
  for (const tree of trees) {
    const [x,z]=tree
    if (Math.abs(x+92)<7 && Math.abs(z-295)<11) continue
    if (mobile && Math.max(Math.abs(x),Math.abs(z))>470 && rand()<.66) continue
    const key=Math.floor((x+750)/375)+4*Math.floor((z+750)/375)
    if (!buckets.has(key)) buckets.set(key,[])
    buckets.get(key)!.push(tree)
  }
  for (const list of buckets.values()) {
    const trunks = new THREE.InstancedMesh(trunkGeo,trunkMat,list.length)
    const leaves = new THREE.InstancedMesh(crownGeo,crownMat,list.length*3)
    let k=0
    list.forEach(([x,z,dm],i)=>{
      const h=dm/10, y=ground(x,z)-.35, r=rand(), cypress=r<.14, pine=r>.8
      const w=h*(cypress?.105:pine?.39:.335)*(.84+.38*rand())
      const crownH=h*(cypress?.49:pine?.23:.39)
      const trunkH=h-crownH
      dummy.position.set(x,y+trunkH/2,z)
      dummy.rotation.set(0,rand()*6.28,0)
      dummy.scale.set(h/9,trunkH,h/9)
      dummy.updateMatrix()
      trunks.setMatrixAt(i,dummy.matrix)
      const tint=cypress ? '#325537' : palette[Math.floor(rand()*palette.length)]
      const patches=cypress || mobile || Math.max(Math.abs(x),Math.abs(z))>520 ? 1:3
      for (let j=0;j<patches;j++) {
        const s=j===0?1:.49+rand()*.28
        const a=rand()*6.28
        const offset=j===0?0:w*.65
        dummy.position.set(x+Math.cos(a)*offset,y+trunkH-(j?rand()*.12*h:0),z+Math.sin(a)*offset)
        dummy.scale.set(w*s,crownH*s,w*s*(.9+rand()*.23))
        dummy.rotation.set(rand()*.15,rand()*6.28,rand()*.15)
        dummy.updateMatrix()
        leaves.setMatrixAt(k,dummy.matrix)
        leaves.setColorAt(k++,color.set(tint).multiplyScalar(.79+rand()*.4))
      }
    })
    leaves.count=k
    trunks.castShadow=leaves.castShadow=true
    leaves.receiveShadow=true
    scene.add(leaves,trunks)
  }
}
