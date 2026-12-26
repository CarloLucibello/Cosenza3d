import * as THREE from 'three'
import { type Ground, type WaterPoint, clamp, weir } from './geo.ts'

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
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec2 vGround;\n' + shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vGround = position.xz;')
      shader.fragmentShader = `varying vec2 vGround;
        float h21(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
        float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
        ` + shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        {
          float dist=length(vViewPosition);
          float luma=dot(diffuseColor.rgb,vec3(.3,.55,.15));
          float woody=1.-smoothstep(.07,.16,luma);
          float near=1.-smoothstep(40.,380.,dist), near2=1.-smoothstep(10.,70.,dist);
          float grain=(n2(vGround*.7)-.5)*.5+(n2(vGround*2.3+9.1)-.5)*.34+(n2(vGround*6.1+3.7)-.5)*.2+(n2(vGround*17.+1.3)-.5)*.12*near2;
          float blot=n2(vGround*.075+4.2)-.5;
          float crowns=(n2(vGround*.16+1.7)-.5)*.5+(n2(vGround*.42+8.3)-.5)*.35;
          float far=smoothstep(120.,900.,dist)*(1.-smoothstep(3000.,7000.,dist));
          diffuseColor.rgb*=1.+grain*near*(1.-.5*woody)+blot*.3*near+crowns*woody*(.45+.55*far)*(.4+.6*near+far);
          float green=clamp((diffuseColor.g-diffuseColor.b)*4.,0.,1.)*(1.-woody);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.28,1.1,.72),smoothstep(.05,.3,n2(vGround*.06+11.)-.35)*green*near*.8);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.8,.92,.8),smoothstep(.55,.8,n2(vGround*.11+5.))*green*near*.6);
        }`)
    }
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
  const pos:number[]=[], uv:number[]=[], flow:number[]=[], depth:number[]=[], index:number[]=[]
  const bed=(c:number,half:number)=>.07-clamp((Math.abs(c)-half)*.52-.52,-2.4,4.2)
  for (const channel of channels) {
    channel.forEach(({x,z,y,half,along},i) => {
      const a=channel[Math.max(0,i-1)], b=channel[Math.min(i+1,channel.length-1)]
      const angle=Math.atan2(b.z-a.z,b.x-a.x), tx=Math.cos(angle), tz=Math.sin(angle)
      const off=pos.length/3
      // Offsets from the axis, in metres: the outer ones fade out over the sloping bank.
      const offsets=[-half-2.1,-half-1.2,-half-.5,-half+.6,-.55*half,0,.55*half,half-.6,half+.5,half+1.2,half+2.1]
      for (const c of offsets) {
        pos.push(x-tz*c,y+0.07,z+tx*c)
        uv.push(c,along)
        flow.push(tx,tz)
        depth.push(bed(c,half))
      }
      if (!i) return
      const n=offsets.length
      for (let j=0;j<n-1;j++) index.push(off-n+j,off-n+j+1,off+j,off-n+j+1,off+j+1,off+j)
    })
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setAttribute('flow',new THREE.Float32BufferAttribute(flow,2))
  geo.setAttribute('depth',new THREE.Float32BufferAttribute(depth,1))
  geo.setIndex(index)
  const material = new THREE.MeshPhongMaterial({color:0xffffff,specular:0xaab6b6,shininess:70,transparent:true,depthWrite:false,side:THREE.FrontSide})
  const time = { value:0 }
  const tone=(hex:string)=>({value:new THREE.Color(hex)})
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,{
      seconds:time, lip:{value:weir},
      deep:tone('#43544a'), shallow:tone('#a09878'), horizon:tone('#c3cdc8'), zenith:tone('#9db4bf'), foamColor:tone('#e4ebe5'),
    })
    shader.vertexShader = `varying vec2 river; varying vec2 vFlow; varying float vDepth; varying vec3 vWater;
      attribute vec2 flow; attribute float depth;
      ` + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n river = uv; vFlow = flow; vDepth = depth;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vWater = position;')
    shader.fragmentShader = `uniform float seconds, lip; uniform vec3 deep, shallow, horizon, zenith, foamColor;
      varying vec2 river; varying vec2 vFlow; varying float vDepth; varying vec3 vWater;
      float h21(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
      ` + shader.fragmentShader
      .replace('#include <color_fragment>',`
        float u=river.x, s=river.y+seconds*1.1;
        float dp=max(vDepth,0.);
        // Gentle ripples as a sum of drifting waves in world space, so the two rivers agree where they meet.
        vec2 wp=vWater.xz-vFlow*seconds*1.1;
        // Bend the wave fronts, otherwise the sum reads as a woven pattern from above.
        vec2 bent=wp+vec2(n2(wp*.19),n2(wp*.19+13.7))*9.+vec2(n2(wp*.71+5.),n2(wp*.71+21.))*1.7;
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
        vec3 wn=normalize(vec3(-g.x*.03*calm,1.,-g.y*.03*calm));
        vec3 V=normalize(cameraPosition-vWater);
        float cosv=clamp(dot(wn,V),0.,1.);
        float fres=.06+.7*pow(1.-cosv,3.2);
        vec3 R=reflect(-V,wn);
        vec3 sky=mix(horizon,zenith,smoothstep(.0,.65,R.y));
        float depthT=smoothstep(.0,1.5,dp);
        vec3 body=mix(shallow,deep,depthT);
        body*=1.+h*.07*depthT+(n2(vec2(u*1.6,s*1.2))-.5)*.16;
        float shore=1.-smoothstep(.0,.45,dp);
        float wobble=n2(vec2(u*3.,s*2.2+seconds*.7));
        diffuseColor.rgb=body;
        // Foam at the weir and thin lines on the shallows.
        float d=lip-river.y;
        float streak=n2(vec2(u*5.5,s*.7))*.6+n2(vec2(u*13.,s*1.9))*.4;
        float drop=smoothstep(-.2,.35,d)*(1.-smoothstep(.5,1.2,d));
        float foam=smoothstep(.23,.9,d)*(1.-smoothstep(1.1,5.5,d+(streak-.5)*3.2+h*.4));
        float lace=shore*smoothstep(.55,.85,wobble)*.34;
        float whiteness=clamp(drop*(.5+streak*.6)+foam*(.55+streak*.5)+lace,0.,1.);
        diffuseColor.rgb=mix(diffuseColor.rgb,foamColor,whiteness);
        diffuseColor.a=smoothstep(.0,.4,vDepth)*mix(.9,1.,depthT)*(1.-.0*shore);
        float mirror=fres*(1.-whiteness)*(.6+.4*depthT);
      `)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
      .replace('#include <opaque_fragment>',`
        outgoingLight=mix(outgoingLight,sky*(.85+.3*smoothstep(.2,.9,h*.5+.5)),clamp(mirror,0.,.85));
        #include <opaque_fragment>`)
  }
  const mesh=new THREE.Mesh(geo,material)
  mesh.receiveShadow=true
  scene.add(mesh)
  return time
}

export { vegetation } from './vegetation.ts'
