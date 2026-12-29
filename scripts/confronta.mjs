// Usage: node scripts/confronta.mjs <folder> <build A> <build B> [name=pose ...]
// Captures the same poses in two builds (folders made by vite build) and measures how much the pictures differ.
// A pose is as in views.mjs: x,y,z,heading,pitch | seconds | corso:seconds | piedi:metres, or walk:x,z,heading,pitch. A y written +12 is metres above the ground.
// Without poses it uses a list of about 70 that covers the flights, the visits of the map, the walks, the corners, high views and low flights.
// PHONE=1 uses the settings of a phone. JOBS=2 pages per build, WORST=12 side-by-side pictures, ONLY=<regex> keeps the poses whose name matches,
// THRESHOLD=6 is the tile difference, in levels of 255, that counts as visible, FLOOR=1 captures A twice to measure the noise floor with A against B.
// ORA=17:30 and GIORNO=2026-03-08 set the sun. With the same build twice (A = B) the numbers are the noise floor of the tool.
// Writes <folder>/index.json, a/ and b/ with the captures, worst/ with A | B | difference (x5) and contact.jpg with all the differences, worst first.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { city, corso, east, inset, north, oldTown, rende, west } from '../src/areas.ts'
import { corsoVisits, eastVisits, northVisits, rendeVisits, stops, visits, westVisits } from '../src/map.ts'
import { walkAt, walkLength, walkStops } from '../src/walk/route.ts'
import { launch } from './browser.mjs'
import { describe, go, openGame, parsePose, serve, warm } from './misure.mjs'

const slug=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const fly=(name,pose)=>[name,{kind:'fly',...pose}]
const bearing=(x,z,tx,tz)=>(Math.atan2(tx-x,z-tz)*180/Math.PI+360)%360

/** About 70 poses: [name, spec]. */
export function standardPoses() {
  const list=[]
  const tour=(prefix,route,times)=>times.forEach(t=>list.push([prefix+String(t).padStart(2,'0'),{kind:'tour',t,route}]))
  tour('volo-','centro',[18,46,75,90])
  tour('corso-','corso',[0,34,67,90])
  for (const {name,t} of stops) list.push(['sosta-'+slug(name),{kind:'tour',t,route:'centro'}])
  const places=[...visits,...corsoVisits,...westVisits,...northVisits,...eastVisits,...rendeVisits]
  for (const {name,pose} of places) list.push(fly('vista-'+slug(name),pose))
  for (const {name,walk} of places) if (walk) list.push(['piedi-'+slug(name),{kind:'walk',...walk}])
  for (const {id,at} of [...walkStops.filter(s=>s.id!=='rendano'),{id:'tratto',at:640}]) list.push(['piedi-'+id,{kind:'piedi',metres:at}])
  list.push(['piedi-rendano',{kind:'piedi',metres:walkLength-30}])
  // Corners of the playable area, moved inwards, looking at the middle of the city.
  const corners=[[-3120,500],[-3120,-2760],[-2000,-2760],[-2000,-4300],[-2400,-4300],[-2400,-6700],[100,-6700],[100,-4300],[500,-4300],[500,-1100],[1400,-1100],[1400,500]]
  corners.forEach(([x,z],i)=>{
    const spots=[-1,1].flatMap(sx=>[-1,1].map(sz=>[x+70*sx,z+70*sz])).filter(([u,v])=>inset(city,u,v)>=50)
    const [px,pz]=spots.sort((p,q)=>Math.hypot(p[0]+400,p[1]+1500)-Math.hypot(q[0]+400,q[1]+1500))[0]
    list.push(fly('angolo-'+(i+1),{x:px,y:330,z:pz,heading:Math.round(bearing(px,pz,-400,-1500)),pitch:-8}))
  })
  // From the south of each district, high, looking at its middle.
  for (const [name,area,y,heading] of [['centro-storico',oldTown,480,0],['corso',corso,470,160],['ovest',west,520,90],['nord',north,540,180],['est',east,420,270],['rende',rende,560,200],['collegamento',{x:-1310,z:-1130},400,45]]) {
    const d=420, r=heading*Math.PI/180
    list.push(fly('alto-'+name,{x:Math.round(area.x-d*Math.sin(r)),y,z:Math.round(area.z+d*Math.cos(r)),heading,pitch:-32}))
  }
  // Ten metres above streets, along them.
  for (const [name,at] of [['telesio',175],['tratto',320],['duomo',500]]) {
    const {x,z,heading}=walkAt(at)
    list.push(fly('basso-'+name,{x:Math.round(x),agl:9,z:Math.round(z),heading:Math.round(heading),pitch:-3}))
  }
  for (const {name,walk:{x,z,heading}} of corsoVisits.filter(v=>['Corso Mazzini','Piazza Kennedy','Piazza dei Bruzi'].includes(v.name))) {
    list.push(fly('basso-'+slug(name),{x,agl:9,z,heading,pitch:-3}))
  }
  return list
}

// Runs in a blank page: pictures are decoded, compared and drawn there, so that no image library is needed.
function imageTools() {
  const GAIN=5
  const base64=blob=>new Promise(resolve=>{ const r=new FileReader(); r.onload=()=>resolve(r.result.split(',')[1]); r.readAsDataURL(blob) })
  const jpeg=(canvas,quality)=>canvas.convertToBlob({type:'image/jpeg',quality}).then(base64)
  async function decode(b64,type) {
    const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
    const bitmap=await createImageBitmap(new Blob([bytes],{type}),{colorSpaceConversion:'none'})
    const canvas=new OffscreenCanvas(bitmap.width,bitmap.height), g=canvas.getContext('2d',{willReadFrequently:true})
    g.drawImage(bitmap,0,0)
    return {canvas,w:bitmap.width,h:bitmap.height,data:g.getImageData(0,0,bitmap.width,bitmap.height).data}
  }
  const difference=(A,B,tile)=>{
    const {w,h}=A, tx=Math.ceil(w/tile), ty=Math.ceil(h/tile)
    if (B.w!==w || B.h!==h) throw new Error('Le due catture hanno dimensioni diverse')
    const sum=new Float64Array(tx*ty), count=new Uint32Array(tx*ty), image=new ImageData(w,h)
    let total=0
    for (let y=0;y<h;y++) {
      const row=(y/tile|0)*tx
      for (let x=0;x<w;x++) {
        const i=(y*w+x)*4, dr=Math.abs(A.data[i]-B.data[i]), dg=Math.abs(A.data[i+1]-B.data[i+1]), db=Math.abs(A.data[i+2]-B.data[i+2])
        const d=(dr+dg+db)/3, k=row+(x/tile|0)
        sum[k]+=d; count[k]++; total+=d
        image.data[i]=Math.min(255,dr*GAIN); image.data[i+1]=Math.min(255,dg*GAIN); image.data[i+2]=Math.min(255,db*GAIN); image.data[i+3]=255
      }
    }
    return {tx,ty,means:Array.from(sum,(s,k)=>s/count[k]),mean:total/(w*h),image}
  }
  const draw=image=>{ const c=new OffscreenCanvas(image.width,image.height); c.getContext('2d').putImageData(image,0,0); return c }
  window.compare=async ({a,b,tile,threshold,cellWidth,quality})=>{
    const [A,B]=await Promise.all([decode(a,'image/png'),decode(b,'image/png')])
    const {tx,means,mean,image}=difference(A,B,tile)
    const order=[...means.keys()].sort((p,q)=>means[q]-means[p])
    const top=order.slice(0,Math.max(1,Math.ceil(order.length/100))).reduce((s,k)=>s+means[k],0)/Math.max(1,Math.ceil(order.length/100))
    const tiles=[]
    for (const k of order) {
      const x=k%tx, y=k/tx|0
      if (tiles.length>=5 || means[k]<=0) break
      if (tiles.every(t=>Math.max(Math.abs(t.x/tile-x),Math.abs(t.y/tile-y))>=4)) tiles.push({x:x*tile,y:y*tile,d:+means[k].toFixed(2)})
    }
    const scale=cellWidth/A.w, cell=new OffscreenCanvas(cellWidth,Math.round(A.h*scale)), g=cell.getContext('2d')
    g.fillStyle='#000'; g.fillRect(0,0,cell.width,cell.height)
    g.globalAlpha=.4; g.drawImage(B.canvas,0,0,cell.width,cell.height)
    g.globalAlpha=1; g.globalCompositeOperation='lighter'; g.drawImage(draw(image),0,0,cell.width,cell.height)
    return {size:[A.w,A.h],worst:+means[order[0]].toFixed(2),top:+top.toFixed(2),share:+(100*means.filter(m=>m>threshold).length/means.length).toFixed(2),
      mean:+mean.toFixed(3),tiles,a:await jpeg(A.canvas,quality),b:await jpeg(B.canvas,quality),cell:await jpeg(cell,.8)}
  }
  window.pair=async ({a,b,label,tiles,width,tile,quality})=>{
    const [A,B]=await Promise.all([decode(a,'image/png'),decode(b,'image/png')])
    const {image}=difference(A,B,tile), s=width/A.w, pw=width, ph=Math.round(A.h*s), bar=26
    const canvas=new OffscreenCanvas(3*pw+8,ph+bar), g=canvas.getContext('2d')
    g.fillStyle='#111'; g.fillRect(0,0,canvas.width,canvas.height)
    ;[A.canvas,B.canvas,draw(image)].forEach((c,i)=>{
      g.drawImage(c,i*(pw+4),bar,pw,ph)
      g.strokeStyle=i===2?'#ff0':'#f33'; g.lineWidth=2
      for (const t of tiles) g.strokeRect(i*(pw+4)+t.x*s-3,bar+t.y*s-3,tile*s+6,tile*s+6)
    })
    g.font='bold 15px monospace'; g.textBaseline='middle'; g.fillStyle='#fff'
    g.fillText(label,6,bar/2)
    return jpeg(canvas,quality)
  }
  window.sheet=async ({cells,columns,cellWidth,quality})=>{
    const images=await Promise.all(cells.map(c=>decode(c.jpg,'image/jpeg')))
    const ch=images[0].h, rows=Math.ceil(cells.length/columns)
    const canvas=new OffscreenCanvas(columns*(cellWidth+4),rows*(ch+4)), g=canvas.getContext('2d')
    g.fillStyle='#111'; g.fillRect(0,0,canvas.width,canvas.height)
    g.font='bold 12px monospace'; g.textBaseline='top'
    cells.forEach((c,i)=>{
      const x=(i%columns)*(cellWidth+4), y=(i/columns|0)*(ch+4)
      g.drawImage(images[i].canvas,x,y)
      g.lineWidth=3; g.strokeStyle='#000'; g.strokeText(c.label,x+4,y+4)
      g.fillStyle='#fff'; g.fillText(c.label,x+4,y+4)
    })
    return jpeg(canvas,quality)
  }
}

const median=list=>list.length?list.slice().sort((p,q)=>p-q)[list.length>>1]:0
const pad=(value,width)=>String(value).padStart(width)

async function captureBuild(browser,{url,key},specs,{phoneMode,jobs,dir,errors}) {
  await mkdir(dir,{recursive:true})
  const results=new Array(specs.length)
  await Promise.all(Array.from({length:Math.min(jobs,specs.length)},async (_,k)=>{
    const {page,context}=await openGame(browser,url,{phoneMode,deviceScaleFactor:phoneMode?1.35:undefined,errors:errors[key]})
    try {
      await warm(page)
      for (let i=k;i<specs.length;i+=jobs) {
        const [name,spec]=specs[i]
        try {
          const {pose,calls,triangles,walking,frozen}=await go(page,spec)
          await page.screenshot({path:join(dir,name+'.png'),type:'png'})
          results[i]={pose,calls,triangles,walking,frozen}
        } catch (error) {
          results[i]={error:String(error.message??error)}
        }
      }
    } finally {
      await context.close()
    }
  }))
  return results
}

async function main() {
  const [out,distA,distB,...list]=process.argv.slice(2)
  if (!out || !distA || !distB) throw new Error('Uso: node scripts/confronta.mjs <cartella> <build A> <build B> [nome=posa ...]')
  const phoneMode=!!process.env.PHONE, jobs=Number(process.env.JOBS||2), keep=Number(process.env.WORST||12)
  const tile=16, threshold=Number(process.env.THRESHOLD||6), only=process.env.ONLY&&new RegExp(process.env.ONLY)
  const specs=(list.length?list.map(v=>{
    const at=v.indexOf('=')
    if (at<=0 || at===v.length-1) throw new Error('Vista non valida: '+v)
    return [v.slice(0,at),parsePose(v.slice(at+1))]
  }):standardPoses()).filter(([name])=>!only || only.test(name))
  if (!specs.length) throw new Error('Nessuna posa')
  const same=resolve(distA)===resolve(distB)
  const builds=[{key:'a',dist:distA},{key:'b',dist:distB},...process.env.FLOOR&&!same?[{key:'a2',dist:distA}]:[]]
  await mkdir(out,{recursive:true})
  const hosts=new Map(), errors={a:[],b:[],a2:[]}
  const browser=await launch()
  let results
  try {
    for (const dist of new Set(builds.map(b=>resolve(b.dist)))) hosts.set(dist,await serve(dist))
    const started=Date.now()
    results=Object.fromEntries(await Promise.all(builds.map(async ({key,dist})=>
      [key,await captureBuild(browser,{url:hosts.get(resolve(dist)).url,key},specs,{phoneMode,jobs,dir:join(out,'.png',key),errors})])))
    console.log(`${specs.length} pose in ${builds.length} catture, ${Math.round((Date.now()-started)/1000)} s`)
    const tools=await browser.newPage()
    await tools.addInitScript(imageTools)
    await tools.goto('about:blank')
    const read=(key,name)=>readFile(join(out,'.png',key,name+'.png')).then(buffer=>buffer.toString('base64'))
    const save=(path,b64)=>writeFile(path,Buffer.from(b64,'base64'))
    await Promise.all(['a','b','worst'].map(d=>mkdir(join(out,d),{recursive:true})))
    const rows=[]
    for (const [i,[name,spec]] of specs.entries()) {
      const [ra,rb]=['a','b'].map(key=>results[key][i])
      const row={name,spec:describe(spec),pose:ra.pose,a:ra.error?{error:ra.error}:{calls:ra.calls,triangles:ra.triangles},b:rb.error?{error:rb.error}:{calls:rb.calls,triangles:rb.triangles}}
      if (ra.error || rb.error) { rows.push(row); continue }
      const [a,b]=await Promise.all([read('a',name),read('b',name)])
      const {a:jpgA,b:jpgB,cell,...metrics}=await tools.evaluate(args=>window.compare(args),{a,b,tile,threshold,cellWidth:320,quality:.88})
      await save(join(out,'a',name+'.jpg'),jpgA)
      await save(join(out,'b',name+'.jpg'),jpgB)
      Object.assign(row,metrics,{cell})
      if (results.a2) {
        const {a:_a,b:_b,cell:_c,tiles:_t,size:_s,...floor}=await tools.evaluate(args=>window.compare(args),{a,b:await read('a2',name),tile,threshold,cellWidth:8,quality:.5})
        row.floor=floor
      }
      rows.push(row)
    }
    const done=rows.filter(r=>r.worst!==undefined).sort((p,q)=>q.worst-p.worst)
    const failed=rows.filter(r=>r.worst===undefined)
    for (const r of done.slice(0,keep)) {
      const [a,b]=await Promise.all([read('a',r.name),read('b',r.name)])
      const label=`${r.name}  worst ${r.worst}  top ${r.top}  share ${r.share}%  mean ${r.mean}   (A | B | difference x5)`
      await save(join(out,'worst',`${String(done.indexOf(r)+1).padStart(2,'0')}-${r.name}.jpg`),
        await tools.evaluate(args=>window.pair(args),{a,b,label,tiles:r.tiles.slice(0,3),width:phoneMode?760:960,tile,quality:.85}))
    }
    if (done.length) await save(join(out,'contact.jpg'),await tools.evaluate(args=>window.sheet(args),
      {cells:done.map(r=>({jpg:r.cell,label:`${r.name} ${r.worst}`})),columns:6,cellWidth:320,quality:.85}))
    const summary={views:specs.length,compared:done.length,failed:failed.length,
      worst:{max:Math.max(0,...done.map(r=>r.worst)),median:median(done.map(r=>r.worst))},
      share:{max:Math.max(0,...done.map(r=>r.share)),median:median(done.map(r=>r.share))},
      mean:{max:Math.max(0,...done.map(r=>r.mean)),median:median(done.map(r=>r.mean))},
      above:done.filter(r=>r.share>0).length,
      ...results.a2&&{floor:{worst:Math.max(0,...done.map(r=>r.floor.worst)),share:Math.max(0,...done.map(r=>r.floor.share)),mean:Math.max(0,...done.map(r=>r.floor.mean))}}}
    await writeFile(join(out,'index.json'),JSON.stringify({a:resolve(distA),b:resolve(distB),sameBuild:same,phone:phoneMode,tile,threshold,jobs,
      date:new Date().toISOString(),summary,errors,views:[...done,...failed].map(({cell:_,...r})=>r)},null,2)+'\n')
    console.log(`${pad('worst',6)} ${pad('top',6)} ${pad('share%',7)} ${pad('mean',6)}  ${'pose'.padEnd(28)} calls A>B        triangles A>B`)
    for (const r of done) {
      console.log(`${pad(r.worst,6)} ${pad(r.top,6)} ${pad(r.share,7)} ${pad(r.mean,6)}  ${r.name.padEnd(28)} ${pad(r.a.calls,4)}>${String(r.b.calls).padEnd(5)} ${pad(r.a.triangles,8)}>${r.b.triangles}`)
    }
    for (const r of failed) console.log('ERRORE',r.name,r.a.error??'',r.b.error??'')
    const {worst,share,mean}=summary
    console.log(`${same?'Rumore di fondo':'Differenza'} su ${done.length} viste: worst max ${worst.max} (mediana ${worst.median}), share max ${share.max}% (mediana ${share.median}%), mean max ${mean.max} (mediana ${mean.median}); viste con share>0: ${summary.above}`)
    if (summary.floor) console.log(`Rumore di fondo (A due volte): worst max ${summary.floor.worst}, share max ${summary.floor.share}%, mean max ${summary.floor.mean}`)
    for (const [key,list] of Object.entries(errors)) if (list.length) console.log('Errori della pagina '+key.toUpperCase()+':',[...new Set(list)].slice(0,5))
    await tools.close()
    await rm(join(out,'.png'),{recursive:true,force:true})
  } finally {
    await browser.close()
    for (const host of hosts.values()) await host.close()
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await main()
