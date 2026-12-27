import assert from 'node:assert/strict'
import test from 'node:test'
import { resolution, steps } from '../src/risoluzione.ts'

// A phone as a model: the cost of a frame in ms for a scale, rounded up to the display period, never faster than `cap`.
function play({cost,seconds,vsync=1000/60,cap=0,spikes=0,pauses=[]}) {
  const r=resolution()
  let t=0, scale=r.scale, seed=7, frames=0
  const rand=()=>(seed=(seed*16807)%2147483647)/2147483647
  const changes=[], below=[]
  let timeBelow=0
  while (t<seconds*1000) {
    for (const [from,to] of pauses) if (t>=from*1000 && t<to*1000) { r.interrupt(); t+=250; continue }
    let ms=cost(scale,t/1000)*(1+.04*(rand()-.5))
    if (spikes && frames%spikes===spikes-1) ms+=120
    const interval=Math.max(cap,Math.ceil(ms/vsync-1e-9)*vsync)
    t+=interval
    frames++
    const next=r.frame(interval)
    if (next!==scale) { changes.push([Math.round(t/1000),next]); scale=next }
    if (scale<1) timeBelow+=interval
    below.push([t,scale])
  }
  return {changes,scale,timeBelow:timeBelow/1000,final:r.level,below,seconds}
}
const scaleAt=(run,second)=>run.below.find(([t])=>t>=second*1000)?.[1]

test('Un telefono che regge 60 fotogrammi resta alla risoluzione piena', () => {
  const run=play({cost:()=>9,seconds:300})
  assert.deepEqual(run.changes,[])
})

test('Un telefono a 25 fps che migliora con meno pixel scende di un passo e lì resta', () => {
  const run=play({cost:scale=>40*scale**2,seconds:300})
  assert.equal(run.scale,steps[1])
  assert.equal(run.changes[0][1],steps[1])
  assert.ok(run.changes[0][0]<12,'dopo i primi secondi deve decidere in fretta: '+run.changes[0])
  assert.ok(run.changes.filter(([,s])=>s<steps[1]).length===0,'non scende oltre quello che serve')
})

test('Un telefono molto lento scende più passi, uno alla volta se serve', () => {
  const run=play({cost:scale=>80*scale**2,seconds:120})
  assert.equal(run.scale,steps.at(-1))
  assert.ok(run.changes.length<=3)
})

test('Un telefono fermo a 30 dal sistema non scende per niente', () => {
  for (const cost of [10,20,31]) assert.deepEqual(play({cost:()=>cost,cap:1000/30,seconds:300}).changes,[])
  assert.deepEqual(play({cost:()=>14,vsync:1000/30,seconds:300}).changes,[])
})

test('Se scendere non aiuta si torna alla risoluzione piena e si aspetta a lungo', () => {
  const run=play({cost:()=>48,seconds:600})
  assert.equal(run.final,0)
  assert.ok(run.timeBelow<30,'tempo sotto la risoluzione piena: '+run.timeBelow)
  const lowerings=run.changes.filter(([,s])=>s<1).map(([t])=>t)
  assert.ok(lowerings.length<=5,'tentativi inutili: '+lowerings)
  const waits=lowerings.slice(1).map((t,i)=>t-lowerings[i])
  for (let i=1;i<waits.length;i++) assert.ok(waits[i]>=1.8*waits[i-1],'le attese devono raddoppiare: '+waits)
})

test('Un singolo fotogramma lento non cambia la risoluzione', () => {
  assert.deepEqual(play({cost:()=>9,spikes:90,seconds:300}).changes,[])
  assert.deepEqual(play({cost:()=>14,spikes:30,seconds:300}).changes,[])
})

test('I primi secondi, le pause e i salti non contano', () => {
  const slowStart=play({cost:(_,t)=>t<5?120:9,seconds:60})
  assert.deepEqual(slowStart.changes,[])
  const paused=play({cost:(_,t)=>t>=20&&t<40?600:9,pauses:[[20,40]],seconds:120})
  assert.deepEqual(paused.changes,[])
  const r=resolution()
  for (let i=0;i<100;i++) r.frame(16.7)
  for (let i=0;i<20;i++) { r.frame(3000); r.frame(0); r.frame(NaN) }
  assert.equal(r.scale,1)
})

test('Se il telefono si riprende la risoluzione risale, piano e senza oscillare', () => {
  const run=play({cost:(scale,t)=>t<60?40*scale**2:9,seconds:420})
  assert.equal(run.scale,1)
  // One try upwards while it is still slow is undone, the next comes after the recovery.
  assert.ok(run.changes.length<=4,'cambi: '+JSON.stringify(run.changes))
  assert.ok(run.changes.at(-1)[0]>70,'non risale prima di avere dato tempo')
  assert.ok(run.changes.at(-1)[0]<250,'risale entro pochi minuti')
})

test('Dopo una salita da disfare si aspetta molto di più prima di riprovare', () => {
  // The full size is too heavy, one step lower is fine: a try upwards fails every time.
  const run=play({cost:scale=>scale===1?48:14,seconds:1500})
  const tries=run.changes.filter(([,s])=>s===1).map(([t])=>t)
  assert.ok(tries.length>=3 && tries.length<=5,'salite: '+tries)
  const waits=tries.slice(1).map((t,i)=>t-tries[i])
  assert.ok(waits[1]>=2*waits[0],'le attese devono almeno raddoppiare: '+waits)
  assert.ok(waits.every((w,i)=>i===0||w>=waits[i-1]),'le attese non devono accorciarsi: '+waits)
  assert.ok(run.timeBelow>run.seconds*.9)
})

test('A 120 Hz si ragiona sulla stessa soglia dei 30 fps', () => {
  assert.deepEqual(play({cost:()=>7,vsync:1000/120,seconds:200}).changes,[])
  const run=play({cost:scale=>36*scale**2,vsync:1000/120,seconds:200})
  assert.equal(run.scale,steps[1])
})
