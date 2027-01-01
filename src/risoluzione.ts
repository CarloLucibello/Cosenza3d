// Dynamic resolution for phones. It sees only the intervals between frames, in ms, and answers with a render scale.
// Pure: no DOM and no clock, so Node can test it with made-up frame times.

/** Even the lowest keeps about one pixel for each point of the screen: under that the outlines of the houses crumble. */
export const steps=[1,.85,.72,.64]

export type Settings={
  steps:number[]
  /** The interval that makes the goal, 30 fps: a median above `slow` times it is too slow. */
  target:number
  slow:number
  /** Played time ignored at the start, after a change of step, and after an interruption. */
  warmup:number
  settle:number
  pause:number
  /** One verdict per window: this many frames, or `window` ms if they are slow. */
  frames:number
  window:number
  /** A lower step must improve the median by this fraction, or the pixels were not the limit. */
  gain:number
  /** Calm time before a step up, then probation in which a bad window takes it back; each failure multiplies the wait. */
  raiseAfter:number
  probation:number
  backoff:number
  /** After a lowering that did not help, no lowering for this long, doubling each time. */
  lock:number
  longest:number
}

export const defaults:Settings={
  steps,target:1000/30,slow:1000/30*1.2,warmup:6000,settle:700,pause:1500,frames:40,window:1500,
  gain:.08,raiseAfter:12000,probation:20000,backoff:3,lock:60000,longest:600000
}

const quantile=(sorted:number[],p:number)=>sorted[Math.min(sorted.length-1,Math.floor(p*sorted.length))]

export function resolution(custom:Partial<Settings>={}) {
  const s={...defaults,...custom}, last=s.steps.length-1
  let level=0, clock=0, quietUntil=s.warmup, frames:number[]=[], spent=0
  let calmSince:number|null=null, failures=0, locks=0, lockedUntil=0
  let trial:{kind:'lower'|'raise',from:number,before:number,until:number}|null=null

  function move(to:number) {
    level=to
    frames=[]
    spent=0
    quietUntil=clock+s.settle
    calmSince=null
  }
  const hold=()=>Math.min(s.longest,s.raiseAfter*s.backoff**failures)

  function judge(window:number[]) {
    const sorted=window.slice().sort((a,b)=>a-b), median=quantile(sorted,.5)
    // Most frames close to the median: a rhythm the phone keeps, where there may be room for more pixels.
    const calm=median<=s.slow && quantile(sorted,.75)<=1.3*median
    if (trial?.kind==='lower') {
      const {from,before}=trial
      trial=null
      if (median>before*(1-s.gain)) {
        locks++
        lockedUntil=clock+Math.min(s.longest,s.lock*2**(locks-1))
        return move(from)
      }
    }
    if (median>s.slow) {
      if (trial?.kind==='raise') {
        failures++
        const {from}=trial
        trial=null
        return move(from)
      }
      if (clock>=lockedUntil && level<last) {
        // This step was too heavy a moment ago: do not rush back to it.
        failures++
        trial={kind:'lower',from:level,before:median,until:0}
        return move(Math.min(last,level+(median>2*s.target?2:1)))
      }
      calmSince=null
      return
    }
    if (trial?.kind==='raise') {
      if (median>1.25*trial.before) {
        failures++
        const {from}=trial
        trial=null
        return move(from)
      }
      if (clock>=trial.until) {
        trial=null
        failures=Math.max(0,failures-1)
      }
      return
    }
    if (!calm) { calmSince=null; return }
    calmSince??=clock
    if (level>0 && clock-calmSince>=hold()) {
      trial={kind:'raise',from:level,before:median,until:clock+s.probation}
      move(level-1)
    }
  }

  function interrupt() {
    frames=[]
    spent=0
    quietUntil=Math.max(quietUntil,clock+s.pause)
  }

  return {
    /** One frame took `ms`. Returns the scale to render at from now on. */
    frame(ms:number) {
      if (!(ms>0) || ms>250) { interrupt(); return s.steps[level] }
      clock+=ms
      if (clock<quietUntil) return s.steps[level]
      frames.push(ms)
      spent+=ms
      if (frames.length>=s.frames || (spent>=s.window && frames.length>=10)) {
        const window=frames
        frames=[]
        spent=0
        judge(window)
      }
      return s.steps[level]
    },
    /** The page was hidden, paused, covered, or the view jumped: what comes next is not a measure. */
    interrupt,
    get scale() { return s.steps[level] },
    get level() { return level }
  }
}
