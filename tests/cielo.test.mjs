import assert from 'node:assert/strict'
import test from 'node:test'
import { openSky, packSky, skyGrid, tall, wide } from '../src/cielo.ts'
import { skyFile } from '../src/blocchi/volta.ts'

const {columns,rows,step,west,north,levels,base}=skyGrid
const at=(plane,x,z)=>plane[Math.floor((z-north)/step)*columns+Math.floor((x-west)/step)]/levels
const box=(x0,z0,x1,z1,top)=>({ring:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],top})

test('Il file del cielo si rilegge senza perdite', () => {
  const shares=[0,1].map(c=>Uint8Array.from({length:columns*rows},(_,i)=>(i*7+c*3+(i>>9))%(levels+1)))
  const ground=Uint16Array.from({length:wide*tall},(_,i)=>(i*13)%900)
  const read=openSky(packSky(shares,ground))
  assert.deepEqual(read.shares,shares)
  assert.deepEqual(read.ground,ground)
})

// Flat in the west, a slope beyond x = 600, houses along the street, on the slope and against the edges of the grid: what stands
// past an edge, on the other side of the city, must not count.
const soil=x=>base+50+.12*Math.max(0,x-600), east=west+columns*step
const street=[box(-60,-60,-4,60,base+70),box(4,-60,60,60,base+70),box(700,0,732,18,soil(700)+14),box(736,4,760,40,soil(736)+9),box(east-90,north+20,east-30,north+62,base+190),
  box(west,north,west+40,north+200,base+400)]
const sky=openSky(skyFile(soil,street))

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
  const {shares:[low,high],ground}=sky
  assert.ok(at(low,300,300)>.97)
  assert.ok(at(low,0,0)>.05 && at(low,0,0)<.35,String(at(low,0,0)))
  assert.ok(at(high,0,0)>at(low,0,0)+.1)
  // A wall takes the light of the street in front of it.
  assert.ok(Math.abs(at(low,-6,0)-at(low,0,0))<.12)
  assert.equal(ground[0]/2,50)
})
