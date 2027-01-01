import assert from 'node:assert/strict'
import test from 'node:test'
import { cityTile } from '../src/areas.ts'
import { openSky, packSky, skyGrid, skyPages, skyTexels, tall, wide } from '../src/cielo.ts'
import { paged, skyFile, wholeSky } from '../src/blocchi/volta.ts'

const {columns,rows,step,coarse,west,north,levels,base}=skyGrid, {page,slot,deep,width}=skyPages
const at=(plane,x,z)=>plane[Math.floor((z-north)/step)*columns+Math.floor((x-west)/step)]/levels
const box=(x0,z0,x1,z1,top)=>({ring:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],top})

const noise=()=>({
  shares:[0,1].map(c=>Uint8Array.from({length:columns*rows},(_,i)=>(i*7+c*3+(i>>9))%(levels+1))),
  heights:Uint16Array.from({length:wide*tall},(_,i)=>(i*13)%900),
})

test('Il file del cielo si rilegge senza perdite', () => {
  const {shares,heights}=noise(), planes=paged(shares,heights)
  assert.deepEqual(openSky(packSky(planes)),planes)
})

// The values of a square and of a height, where the shader looks for them.
function reader({seen,floor}) {
  const held=(x,z)=>{
    const entry=2*(Math.floor(z/page)*width+Math.floor(x/page)), power=seen[entry]>>6, side=2**power
    return {side,x:(seen[entry]&63)*slot+1+x%(page*side)/side,z:seen[entry+1]*slot+1+z%(page*side)/side}
  }
  return {
    share(i,j,c) { const {x,z}=held(i,j); return seen[2*(Math.floor(z)*width+Math.floor(x))+c] },
    height(i,j) { const {x,z}=held(i*coarse,j*coarse); return floor[Math.floor(z/2)*width/2+Math.floor(x/2)] },
    side:(i,j)=>held(i,j).side,
  }
}

test('Dentro i fogli del terreno le pagine danno gli stessi valori della griglia intera, fuori la media', () => {
  const {shares,heights}=noise(), texels=skyTexels(packSky(paged(shares,heights))), read=reader(texels)
  let inside=0, outside=0
  for (let j=0;j<rows;j+=5) for (let i=0;i<columns;i+=7) {
    const x=west+(i+.5)*step, z=north+(j+.5)*step, side=read.side(i,j)
    if (cityTile.parts.some(t=>Math.abs(x-t.x)<=t.width/2 && Math.abs(z-t.z)<=t.depth/2)) {
      assert.equal(side,1,`${i},${j}`)
      for (const c of [0,1]) assert.equal(read.share(i,j,c),Math.floor(shares[c][j*columns+i]*255/levels),`${i},${j}`)
      inside++
    } else if (side>1 && i+side<columns && j+side<rows) {
      const [a,b]=[i,j].map(v=>v-v%side)
      let sum=0
      for (let v=0;v<side;v++) for (let u=0;u<side;u++) sum+=shares[0][(b+v)*columns+a+u]
      assert.equal(read.share(i,j,0),Math.floor(Math.round(sum/side**2)*255/levels),`${i},${j}`)
      outside++
    }
  }
  assert.ok(inside>1e5 && outside>1e5,`${inside} ${outside}`)
  const metres=v=>v<1024?v/2**24:2**((v>>10)-15)*(1+(v&1023)/1024)
  for (const [x,z] of [[0,0],[-1200,-5400],[2960,4300]]) {
    const i=Math.round((x-west)/step/coarse), j=Math.round((z-north)/step/coarse)
    assert.equal(metres(read.height(i,j)),heights[j*wide+i]/2)
  }
  // Two whole maps would take 27 MB.
  const bytes=texels.seen.length+2*texels.floor.length
  assert.ok(bytes<16e6,`${(bytes/1e6).toFixed(1)} MB`)
})

// Flat in the west, a slope beyond x = 600, houses along the street, on the slope and against the edges of the grid: what stands
// past an edge, on the other side of the city, must not count.
const soil=x=>base+50+.12*Math.max(0,x-600), east=west+columns*step
const street=[box(-60,-60,-4,60,base+70),box(4,-60,60,60,base+70),box(700,0,732,18,soil(700)+14),box(736,4,760,40,soil(736)+9),box(east-90,north+20,east-30,north+62,base+190),
  box(west,north,west+40,north+200,base+400)]
const sky=wholeSky(soil,street)

// The same shares one square at a time, straight from the definition: no tables, no steps skipped away from the edge.
test('Il cielo calcolato in blocco coincide con quello di un calcolo ingenuo, casella per casella', () => {
  const fine=step/2, reach=[2,4,6,8,11,15,20,28,40,60,90]
  const floor=u=>Math.fround(soil(west+Math.ceil(u/2)*step))
  const top=(u,v)=>{
    const x=west+(u+.5)*fine, z=north+(v+.5)*fine
    return Math.max(floor(u),...street.filter(({ring:[[x0,z0],,[x1,z1]]})=>x>=x0 && x<=x1 && z>=z0 && z<=z1).map(b=>Math.fround(b.top)))
  }
  const share=(i,j,rise)=>{
    const y=floor(2*i)+rise
    if (![0,1].some(a=>[0,1].some(b=>top(2*i+a,2*j+b)<y))) return null
    let sum=0
    for (let k=0;k<16;k++) {
      const a=2*Math.PI*(k+.5)/16
      let slope=0
      for (const d of reach) {
        const di=Math.round(d*Math.cos(a)/fine), dj=Math.round(d*Math.sin(a)/fine), u=2*i+di, v=2*j+dj
        if (u<0 || v<0 || u>=2*columns || v>=2*rows) break
        slope=Math.max(slope,(top(u,v)-y)/(fine*Math.hypot(di,dj)))
      }
      sum+=1/(1+slope*slope)
    }
    return Math.round(Math.fround(sum/16)*levels)
  }
  const square=(x,z)=>[Math.floor((x-west)/step),Math.floor((z-north)/step)]
  let covered=0, open=0
  for (const [x0,z0,x1,z1,pace] of [[-80,-80,80,80,3],[690,-20,790,60,2],[east-120,north,east-1,north+90,2],[east-50,north+100,east-1,north+190,2],[west,north+190,west+60,north+230,1]]) {
    const [i0,j0]=square(x0,z0), [i1,j1]=square(x1,z1)
    for (let j=j0;j<=j1;j+=pace) for (let i=i0;i<=i1;i+=pace) [1.5,10].forEach((rise,c)=>{
      const got=sky.shares[c][j*columns+i], own=share(i,j,rise), where=`${i},${j} a ${rise} m`
      if (own!==null) { open++; assert.equal(got,own,where); return }
      // Inside a house: the share of one of the closest open squares.
      covered++
      const near=[]
      for (let r=1;near.length===0 || r<=Math.ceil(near[0].away)+1;r++)
        for (let b=-r;b<=r;b++) for (let a=-r;a<=r;a++) if (Math.max(Math.abs(a),Math.abs(b))===r && i+a>=0 && j+b>=0 && i+a<columns && j+b<rows) {
          const value=share(i+a,j+b,rise)
          if (value!==null) near.push({value,away:Math.hypot(a,b)})
        }
      const least=Math.min(...near.map(n=>n.away))
      assert.ok(near.some(n=>n.value===got && n.away<=least+.5),where)
    })
  }
  assert.ok(open>500 && covered>200,`${open} ${covered}`)
})

test('In una strada stretta si vede meno cielo che in piazza, e più in alto se ne vede di più', () => {
  const {shares:[low,high],heights}=sky
  assert.ok(at(low,300,300)>.97)
  assert.ok(at(low,0,0)>.05 && at(low,0,0)<.35,String(at(low,0,0)))
  assert.ok(at(high,0,0)>at(low,0,0)+.1)
  // A wall takes the light of the street in front of it.
  assert.ok(Math.abs(at(low,-6,0)-at(low,0,0))<.12)
  assert.equal(heights[0]/2,50)
})

test('Il file della build contiene le pagine della griglia intera', () => {
  assert.deepEqual(openSky(skyFile(soil,street)),paged(sky.shares,sky.heights))
})
