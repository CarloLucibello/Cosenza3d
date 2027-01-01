// Usage: node scripts/notte-misura.mjs [build] [folder for the captures]
// Measures how well the night can be read, on the final picture: medians of luminance and colour on roofs, hills, rivers and sky, and how much is black.
// Each kind of surface is where the picture of eleven in the morning changes when its material is hidden. ORA=22:00 picks the hour, PHONE=1 the phone.
import { mkdir, writeFile } from 'node:fs/promises'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { launch } from './browser.mjs'
import { go, openGame, parsePose, serve, warm } from './misure.mjs'

const [dist='dist',out='.cache/notte']=process.argv.slice(2), [h,m=0]=(process.env.ORA||'21:30').split(':').map(Number), phoneMode=!!process.env.PHONE
const views={partenza:'-35,325,-465,155,-13',castello:'-100,470,480,340,-15',ovest:'-900,450,-1100,290,2',bruzi:'-150,300,-380,320,-14'}
const kinds={tetti:'intemperie:tiles',colline:'terreno',fiumi:'acqua',cielo:'cielo'}

await mkdir(out,{recursive:true})
const host=await serve(dist), browser=await launch(), errors=[]
const {page}=await openGame(browser,host.url,{phoneMode,errors})
async function shot(hour,hidden,file) {
  await page.evaluate(async ({hour,hidden})=>{
    const {scene,setTime,renderer}=window.sim
    setTime(hour)
    renderer.shadowMap.needsUpdate=true
    scene.traverse(o=>{
      for (const m of [o.material].flat()) if (m) {
        const name=m.userData.recipe?m.userData.recipe[0].slice(0,2).join(':'):m.isShaderMaterial && m.side===1?'cielo':''
        m.visible=!hidden || !name.startsWith(hidden)
      }
    })
    await window.misure.frames(20)
    await window.misure.settle()
  },{hour,hidden})
  const png=await page.screenshot({type:'png'})
  if (file) await writeFile(file,png)
  const image=await loadImage(png), canvas=createCanvas(image.width,image.height), g=canvas.getContext('2d')
  g.drawImage(image,0,0)
  return g.getImageData(0,0,image.width,image.height)
}
const luma=(d,i)=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]
const middle=list=>list.length?list.sort((a,b)=>a-b)[list.length>>1]:NaN
function median(data,at) {
  const own=at.filter(i=>luma(data,i)<110)
  return own.length<200?'–':Math.round(middle(own.map(i=>luma(data,i))))+' ('+[0,1,2].map(c=>Math.round(middle(own.map(i=>data[i+c])))).join(' ')+')'
}

await warm(page)
const table={}
for (const [name,pose] of Object.entries(views)) {
  await go(page,parsePose(pose))
  const day=await shot(11), night=await shot(h+m/60,'',`${out}/${name}.png`), {width,height,data}=night, masks={}
  for (const [kind,recipe] of Object.entries(kinds)) {
    const without=await shot(11,recipe)
    masks[kind]=[]
    for (let i=0;i<data.length;i+=4) if (Math.abs(without.data[i]-day.data[i])+Math.abs(without.data[i+1]-day.data[i+1])+Math.abs(without.data[i+2]-day.data[i+2])>36) masks[kind].push(i)
  }
  // The highest eighth of the picture, and the strip of sky right over the ground.
  const lowest=new Int32Array(width).fill(-1)
  for (const i of masks.cielo) { const x=i/4%width, y=Math.floor(i/4/width); if (y<height*.6) lowest[x]=Math.max(lowest[x],y) }
  const sky=masks.cielo, high=sky.filter(i=>i/4/width<height/8), low=sky.filter(i=>{ const y=Math.floor(i/4/width), l=lowest[i/4%width]; return y<=l-2 && y>l-height/25 })
  let black=0
  for (let i=0;i<data.length;i+=4) if (luma(data,i)<8) black++
  table[name]={tetti:median(data,masks.tetti),colline:median(data,masks.colline),fiumi:median(data,masks.fiumi),'cielo alto':median(data,high),'cielo basso':median(data,low),'sotto 8':(400*black/data.length).toFixed(1)+'%'}
}
await browser.close()
await host.close()
if (errors.length) throw new Error(errors[0])
console.log(`Luminanza mediana (R G B) alle ${h}:${String(m).padStart(2,'0')}${phoneMode?' · telefono':''}`)
console.table(table)
