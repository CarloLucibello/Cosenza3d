import { random } from './geo.ts'

// One row per family of façades, cells of one bay by one storey.
export function paintPalazzi(size:number) {
  const rand=random(19734), canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const g=canvas.getContext('2d')!
  const pick=(list:string[])=>list[Math.floor(rand()*list.length)]
  const rect=(color:string,x:number,y:number,w:number,h:number)=>{
    g.fillStyle=color
    g.fillRect(x,y,w,h)
  }
  const glazing=(x:number,y:number,w:number,h:number,frame:string,leaves=2)=>{
    rect('#776e6277',x-5,y-5,w+10,h+10)
    rect('#493f37ad',x-3,y-3,w+6,h+6)
    rect(frame,x-2,y-2,w+4,h+4)
    const pane=g.createLinearGradient(x,y,x+w*.6,y+h)
    pane.addColorStop(0,rand()<.5?'#6f8793':'#4b5a63')
    pane.addColorStop(.6,'#2c3338')
    pane.addColorStop(1,'#3d4245')
    g.fillStyle=pane
    g.fillRect(x,y,w,h)
    rect('#1a16164d',x,y,w,5)
    rect('#1a161636',x,y,4,h)
    if (rand()<.3) rect('#d9d3c4bb',x+2,y+2,w*.32,h-4) // curtain
    for (let i=1;i<leaves;i++) rect(frame,x+w*i/leaves-1.5,y,3,h)
  }
  // A roller shutter lowered by a random amount over its box.
  const roller=(x:number,y:number,w:number,h:number,color:string)=>{
    const r=rand(), drop=h*(r<.3?0:r<.92?.12+rand()*.45:.9)
    rect(color,x-1,y,w+2,drop)
    for (let i=5;i<drop;i+=6) rect('#00000030',x,y+i,w,1.5)
    rect(color,x-3,y-9,w+6,9)
    rect('#00000040',x-3,y,w+6,2)
  }
  const sill=(x:number,y:number,w:number)=>{
    const runoff=g.createLinearGradient(0,y,0,y+26)
    runoff.addColorStop(0,'#53463850')
    runoff.addColorStop(1,'#53463800')
    g.fillStyle=runoff
    for (const edge of [x-3,x+w-2]) g.fillRect(edge,y,5,26)
    rect('#f4f1ea',x-5,y,w+10,5)
    rect('#00000033',x-4,y+5,w+8,3)
  }
  const cell=(col:number,row:number,draw:(kind:number)=>void)=>{
    g.save()
    g.setTransform(size/1024,0,0,size/1024,col*size/8,row*size/8)
    g.beginPath()
    g.rect(0,0,128,128)
    g.clip()
    draw(col%4)
    g.restore()
  }
  for (let col=0;col<8;col++) {
    // Brown brick between white floor slabs.
    cell(col,0,kind=>{
      rect('#a86a54',0,0,128,128)
      for (let y=6;y<128;y+=8) rect('#00000018',0,y,128,1.5)
      for (let i=0;i<60;i++) rect(pick(['#8e5544','#bb7c62','#9d6350']),rand()*120,Math.floor(rand()*16)*8,9,6)
      rect('#eae5da',0,0,128,10)
      rect('#00000045',0,10,128,3)
      const wide=kind%2===0, w=wide?58:36, x=64-w/2, h=wide?96:64
      glazing(x,26,w,h,'#f1ede4',wide?2:1)
      roller(x,26,w,h,pick(['#cf9b55','#c58d4c','#d8ae70','#e6e0d2']))
      if (!wide) sill(x,26+h,w)
    })
    // Pastel plaster.
    cell(col,1,kind=>{
      rect('#fbfaf7',0,0,128,128)
      rect('#00000012',0,0,128,4)
      const tall=kind%2===0, w=kind===3?30:tall?54:48, x=64-w/2, y=24, h=tall?98:66
      glazing(x,y,w,h,'#fdfcf8',kind===3?1:2)
      roller(x,y,w,h,pick(['#e9e7e0','#c9c5bb','#8d7660','#6e8577','#d8cdb4']))
      if (!tall) sill(x,y+h,w)
    })
    // Cream with terracotta bands and white cornices.
    cell(col,2,kind=>{
      const band=kind===1
      rect(band?'#c07a5c':'#efe9dc',0,0,128,128)
      const w=band?34:46, x=64-w/2, h=band?66:92
      glazing(x,30,w,h,'#f6f2e8',band?1:2)
      roller(x,30,w,h,pick(['#8a5c43','#a5704f','#e8e1d2','#6f5443']))
      if (band) sill(x,96,w)
      rect('#ffffff',0,0,128,9)
      rect('#00000040',0,9,128,4)
    })
    // Strip windows over ochre spandrels.
    cell(col,3,kind=>{
      rect('#fafaf8',0,0,128,128)
      if (kind===3) {
        rect('#00000018',0,0,3,128)
        rect('#00000018',125,0,3,128)
        return
      }
      rect('#cfa152',0,82,128,38)
      rect('#00000025',0,82,128,3)
      glazing(-2,24,132,56,'#e8e6e0',1)
      for (const x of [0,42,85]) rect('#efede7',x,24,4,56)
      for (const x of [2,45,88]) if (rand()<.4) roller(x+2,24,36,56,pick(['#dcd8cc','#bfbab0']))
      rect('#00000030',0,18,128,4)
    })
    // Grey-white with tapparelle.
    cell(col,4,kind=>{
      rect('#f1f1ee',0,0,128,128)
      rect('#00000010',0,0,128,3)
      const w=kind===2?42:46, x=64-w/2, h=kind%2===0?92:62
      glazing(x,30,w,h,'#fbfbf8',kind===2?1:2)
      roller(x,30,w,h,pick(['#b9b6ae','#8c8a84','#a89c8a','#7b6a58','#d6d3ca']))
      if (kind%2) sill(x,30+h,w)
    })
    // Houses: smaller windows with persiane.
    cell(col,5,kind=>{
      rect('#fbfaf6',0,0,128,128)
      if (kind===3 && col>3) return
      const w=34, x=47, y=34, h=kind%2?54:87
      glazing(x,y,w,h,'#f8f5ec')
      const color=pick(['#56705a','#6e503c','#8b6a4c','#5d6b70'])
      if (kind%2===0) for (const s of [x-20,x+w+4]) {
        rect(color,s,y-2,16,h+4)
        for (let i=4;i<h;i+=5) rect('#00000050',s+2,y+i,12,1.5)
      }
      else roller(x,y,w,h,color)
      if (kind%2) sill(x,y+h,w)
    })
    // Sheds: plain panels, high strip windows and large doors.
    cell(col,6,kind=>{
      rect('#f6f5f2',0,0,128,128)
      rect('#00000016',0,0,2,128)
      if (kind===1) {
        glazing(6,28,116,24,'#d9d8d3',4)
      }
      if (kind===3) {
        rect('#7d8082',18,44,92,84)
        for (let y=50;y<128;y+=7) rect('#00000038',18,y,92,2)
      }
    })
    // Ground floors: shopfronts, garages, entrances.
    cell(col,7,()=>{
      rect('#f3f1ec',0,0,128,128)
      rect('#00000030',0,0,128,4)
      if (col===0 || col===2) {
        rect(col===0?'#725544':'#45565c',6,18,116,20)
        rect('#f1ece6aa',12,34,104,1)
        glazing(10,42,108,86,'#8f9193',3)
        if (col===2) {
          rect('#99958c',10,40,108,68)
          for (let y=42;y<108;y+=5) rect('#40393055',10,y,108,1.5)
        } else for (const x of [15,87]) {
          for (let y=56;y<110;y+=18) {
            rect('#777066',x,y+11,26,2)
            for (let j=0;j<4;j++) rect(pick(['#d5a35f99','#c9d8d066','#e8dcc077']),x+6*j,y+rand()*5,5,8)
          }
        }
      } else if (col===1) {
        rect('#aaa395',24,24,80,104)
        glazing(29,30,70,98,'#544a41')
        rect('#94846d',28,52,72,5)
        rect('#6e634f',16,64,5,13)
      } else if (col===3) {
        rect('#8b8d8c',10,28,108,100)
        for (let y=34;y<128;y+=7) rect('#00000040',10,y,108,2)
      } else if (col<6) {
        rect('#6b655d',5,18,118,110)
        rect('#4a4641',5,18,118,18)
        rect(col===4?'#a39d92':'#8b8378',20,44,88,84)
        for (let y=50;y<128;y+=8) rect('#00000022',20,y,88,1.5)
        rect('#00000050',62,44,3,84)
      } else if (col===6) {
        rect('#d9d2c4',30,22,68,106)
        glazing(40,34,48,94,'#6b5a48',2)
      } else {
        glazing(38,44,52,40,'#ddd8cc')
        for (let x=42;x<90;x+=8) rect('#2b2a28',x,42,2,44)
        sill(38,84,52)
      }
      rect('#0000002a',0,118,128,10)
    })
  }
  const pixels=g.getImageData(0,0,size,size), data=pixels.data
  for (let i=0;i<data.length;i+=4) {
    const offset=(rand()-.5)*12
    for (let j=0;j<3;j++) data[i+j]+=offset
  }
  g.putImageData(pixels,0,0)
  return canvas
}

// ------------------------------------------------------------------------------------------------------------------------------
// The painted lettering of the shop signs: one cell of 4:1 for each word, stretched over the sign band by the shader.

export const insegne=[
  ['BAR','#b3322c','#ffffff'],['FARMACIA','#1f7a46','#ffffff'],['ALIMENTARI','#e8dcc0','#5a2a1c'],['PARRUCCHIERE','#27394f','#f2ede2'],
  ['TABACCHI','#171717','#f1d34a'],['PIZZERIA','#a8321f','#f6e7c0'],['OTTICA','#f1f1ee','#1d4f8a'],['EDICOLA','#e1a21f','#1e1e1e'],
  ['ABBIGLIAMENTO','#5b2a45','#f1e6ea'],['FERRAMENTA','#d7d3ca','#a1201a'],['PANETTERIA','#c98a3a','#fff7e6'],['FIORI','#d9e8d0','#25663a'],
  ['CALZATURE','#2a5b8a','#ffffff'],['MACELLERIA','#8c1d1d','#f5ead8'],['LAVANDERIA','#d8ecf4','#1d5d86'],['AGENZIA','#3a3a3d','#e8e4da']
] as const

export function paintInsegne(size:number) {
  const canvas=document.createElement('canvas'), rand=random(5521)
  canvas.width=size
  canvas.height=size/4
  const g=canvas.getContext('2d')!, cell=size/4, high=cell/4
  insegne.forEach(([word,back,ink],i)=>{
    g.save()
    g.translate(i%4*cell,Math.floor(i/4)*high)
    g.beginPath()
    g.rect(0,0,cell,high)
    g.clip()
    g.fillStyle=back
    g.fillRect(0,0,cell,high)
    g.fillStyle='#00000026'
    g.fillRect(0,high*.9,cell,high*.1)
    g.fillStyle='#ffffff22'
    g.fillRect(0,0,cell,high*.06)
    g.fillStyle=ink
    g.textAlign='center'
    g.textBaseline='middle'
    // The band is 6 to 1 on the wall and 4 to 1 here: the text is drawn narrow so that the stretch makes it regular.
    g.font='bold '+Math.floor(high*.62)+'px sans-serif'
    g.save()
    g.translate(cell/2,high*.52)
    g.scale(.72,1)
    g.fillText(word,0,0,cell*1.2*.9)
    g.restore()
    if (word==='FARMACIA') {
      g.fillRect(cell*.04,high*.3,cell*.04,high*.4)
      g.fillRect(cell*.02,high*.42,cell*.08,high*.16)
    }
    g.restore()
  })
  const pixels=g.getImageData(0,0,canvas.width,canvas.height), data=pixels.data
  for (let i=0;i<data.length;i+=4) {
    const offset=(rand()-.5)*10
    for (let j=0;j<3;j++) data[i+j]+=offset
  }
  g.putImageData(pixels,0,0)
  return canvas
}
