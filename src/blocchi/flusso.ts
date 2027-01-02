import * as THREE from 'three'
import { gateKey, ONLY_SHADOW, SHARP_ONLY, WIDE_ONLY, type BlockHeader, type Index, type Reach, type Unpacked } from './formato.ts'
import { build, type Common, type Read } from './leggi.ts'
import type { Pages } from './pagine.ts'
import { Fades } from './sfuma.ts'

/**
 * What decides which meshes are in the scene: those that cast a shadow in the light, `sharp` for the map around the camera, and those that
 * show from a point. `touched` says whether something that casts only in the sharp map has arrived in its light since it was asked last.
 */
export type Levels={cast:(light:THREE.Frustum,sharp?:boolean)=>THREE.Mesh[], touched:(light:THREE.Frustum)=>boolean, seen:(eye:THREE.Vector3,now:number,view:THREE.Frustum)=>void}
type Present={mesh:THREE.Mesh|THREE.LineSegments, material:THREE.Material, gates:number[], hidden:boolean, box?:THREE.Box3, only:number}
type State='absent'|'coming'|'here'

const around=25
const box=(n:number[])=>new THREE.Box3(new THREE.Vector3(n[0],n[1],n[2]),new THREE.Vector3(n[3],n[4],n[5]))

/**
 * Keeps in the scene the blocks around the player: asks for them a little before they show, nearest first, and drops those left behind.
 * An object passes to its near version when all of it is here. Shadows: the blocks whose shadows count in the whole lit area stay as
 * long as the light is on them.
 */
export class Blocks implements Levels {
  /** How many requests have failed since the last that did not. Errors do not stop the game: the far version stays. */
  failures=0
  bytes=0
  pages?:Pages
  private present:Present[][]
  private state:State[]
  /** When to ask again for a block that did not arrive, and how many times it has not. */
  private retry:number[]
  private missed:number[]
  /** For each block, metres from what it holds, and metres left before it shows. */
  private away:Float32Array
  private slack:Float32Array
  private zones:(THREE.Box3|THREE.Sphere)[]
  private near:Float32Array
  private width:number[]
  private since:Float64Array
  private fades=new Fades()
  private common:Common=[]
  private boxes:THREE.Box3[]
  private view?:THREE.Frustum
  private opening?:{views:THREE.Frustum[],metres:number,blocks:Set<number>}
  private lit=new Set<number>()
  private arrivals=0
  private small:THREE.Box3[]=[]
  /** The shadow map was drawn before all that the light needs was here. */
  private partial=false
  private drawn=-Infinity
  private coming=0
  private eye=new THREE.Vector3(Infinity,0,0)
  /** The gates that may open before the eye has moved by `around` metres from `from`: thousands are far away. */
  private close:number[]=[]
  private from=new THREE.Vector3(Infinity,0,0)

  private scene:THREE.Scene
  private index:Index
  private materials:Map<string,THREE.Material>
  private gates:Map<string,number>
  private read:Read
  private reach:Reach

  constructor(scene:THREE.Scene,index:Index,materials:THREE.Material[],read:Read,reach:Reach) {
    this.scene=scene; this.index=index; this.read=read; this.reach=reach
    const {blocks,gates}=index
    this.materials=new Map(index.materials.map(({id},i)=>[id,materials[i]]))
    this.gates=new Map(gates.map((gate,g)=>[gateKey(gate),g]))
    this.present=blocks.map(()=>[])
    this.state=blocks.map(()=>'absent')
    this.retry=blocks.map(()=>0)
    this.missed=blocks.map(()=>0)
    this.away=new Float32Array(blocks.length)
    this.slack=new Float32Array(blocks.length)
    this.near=new Float32Array(gates.length)
    // Broader bands for distant models, all inside the existing drawing ranges.
    this.width=gates.map(({at})=>Math.min(at/2,2*Math.sqrt(at)))
    this.since=new Float64Array(gates.length).fill(-Infinity)
    this.zones=gates.map(({zone})=>zone.length===4?new THREE.Sphere(new THREE.Vector3(...zone),zone[3]):box(zone))
    this.boxes=blocks.map(b=>b.box.length?box(b.box):new THREE.Box3())
  }

  /** Places the first block, which the others need: without it there is no city. */
  async open(first:Promise<Unpacked<BlockHeader>>) {
    this.state[0]='coming'
    this.place(0,await first)
  }

  get loaded() { return this.state.filter(s=>s==='here').length }
  get pending() { return this.missing(Infinity)+(this.pages?.pending??0) }

  /** How many blocks within some metres are still to come, of those that show already. Without a limit, all those asked for. */
  private missing(metres:number) {
    return this.wanted().filter(b=>this.state[b]!=='here' && !this.retry[b] && (metres===Infinity || this.slack[b]<0 && this.away[b]<metres)).length
  }

  private wanted() {
    if (this.opening) return [...this.opening.blocks]
    const list:number[]=[]
    for (let b=1;b<this.state.length;b++) if (this.lit.has(b) || this.slack[b]<this.range(b).ask) list.push(b)
    return list
  }

  private range(b:number) { return this.index.blocks[b].reach??this.reach }

  /** While the loading screen is up, reserve the connection for the opening view. */
  startAt(eye:THREE.Vector3,views:THREE.Frustum[],metres:number) {
    this.opening={views,metres,blocks:new Set()}
    this.update(eye)
  }

  finishStart() { this.opening=undefined }

  /** Asks for the blocks around a point and drops the others. */
  update(eye:THREE.Vector3) {
    this.eye.copy(eye)
    this.slack.fill(Infinity)
    this.away.fill(Infinity)
    const {gates}=this.index
    for (let g=0;g<gates.length;g++) {
      const distance=this.zones[g].distanceToPoint(eye), {at,blocks}=gates[g]
      for (const b of blocks) {
        this.away[b]=Math.min(this.away[b],distance)
        this.slack[b]=Math.min(this.slack[b],distance-at)
      }
    }
    if (this.opening) {
      const {views,metres,blocks}=this.opening
      blocks.clear()
      for (let b=1;b<this.state.length;b++) {
        if (this.slack[b]>=0) continue
        const near=this.away[b]<metres
        // Small foreground details such as bridge railings can stand out against the river beyond the nearest buildings.
        const small=this.index.blocks[b].bytes<=64*1024 && this.away[b]<metres+60
        if (near && this.lit.has(b) || (near || small) && views.some(view=>view.intersectsBox(this.boxes[b]))) blocks.add(b)
      }
      const visible=new Set(blocks)
      for (const gate of gates) {
        if (gate.blocks.some(b=>visible.has(b))) for (const b of gate.blocks) if (b) blocks.add(b)
      }
    }
    this.fetch()
    for (let b=1;b<this.state.length;b++) if (this.state[b]==='here' && this.slack[b]>this.range(b).drop && !this.lit.has(b)) this.drop(b)
    this.pages?.update(eye,b=>this.state[b]==='here')
  }

  private fetch() {
    const now=performance.now(), missing=this.wanted().filter(b=>this.state[b]==='absent' && this.retry[b]<=now)
    // First what shows already, from the nearest, then what is about to, then what only casts shadows.
    const urgency=(b:number)=>this.slack[b]<0?this.away[b]:this.slack[b]<this.range(b).ask?1e4+this.slack[b]:1e5
    const ordered=missing.map(b=>({
      b,score:urgency(b)+(this.view && !this.view.intersectsBox(this.boxes[b])?160:0),
    })).sort((a,b)=>a.score-b.score)
    for (const {b} of ordered) {
      if (this.coming>=10) break
      void this.ask(b)
    }
  }

  private async ask(b:number) {
    this.state[b]='coming'
    this.coming++
    try {
      const block=await this.read<BlockHeader>(this.index.blocks[b].file)
      this.place(b,block)
      this.retry[b]=this.missed[b]=this.failures=0
    } catch (error) {
      console.warn(error instanceof Error?error.message:error)
      this.failures++
      this.state[b]='absent'
      // From 15 seconds to four minutes.
      this.retry[b]=performance.now()+15000*2**Math.min(this.missed[b]++,4)
    } finally { this.coming-- }
    this.fetch()
  }

  private place(b:number,block:Unpacked<BlockHeader>) {
    const meshes=build(block,this.materials,this.common), numbers=block.header.gates.map(key=>this.gates.get(key)!+1)
    this.present[b]=meshes.map((mesh,i)=>{
      const {gates,flags,box:bounds}=block.header.meshes[i]
      this.scene.add(mesh)
      return {mesh,material:mesh.material as THREE.Material,gates:gates.map(s=>Math.sign(s)*numbers[Math.abs(s)-1]),hidden:!!(flags&ONLY_SHADOW),box:bounds?box(bounds):undefined,only:flags&(SHARP_ONLY|WIDE_ONLY)}
    })
    this.state[b]='here'
    this.bytes+=this.index.blocks[b].bytes
    if (this.present[b].some(p=>p.mesh.castShadow && p.only!==SHARP_ONLY)) this.arrivals++
    for (const {box,only} of this.present[b]) if (box && only===SHARP_ONLY) this.small.push(box)
  }

  private drop(b:number) {
    const shared=new Set(this.common)
    for (const {mesh} of this.present[b]) {
      mesh.removeFromParent()
      const {geometry}=mesh
      if (!shared.has(geometry)) geometry.dispose()
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose()
    }
    this.present[b]=[]
    this.state[b]='absent'
    this.bytes-=this.index.blocks[b].bytes
  }

  /** The light covers another area: from now on the blocks it needs are wanted. */
  shine(light:THREE.Frustum) {
    this.lit.clear()
    this.boxes.forEach((area,b)=>{ if (this.index.blocks[b].cast && light.intersectsBox(area)) this.lit.add(b) })
    if (this.eye.x<Infinity) this.update(this.eye)
  }

  private lacking() { return [...this.lit].some(b=>this.state[b]!=='here' && !this.retry[b]) }

  /** Whether the shadow map misses something that has arrived: at once when it completes the lit area, now and then for the small things nearby. */
  stale(now:number,still:boolean) {
    if (!this.arrivals || this.lacking()) return false
    return this.partial || now-this.drawn>(still?500:5000)
  }

  /** Leaves visible what casts into a map, and lists it. The sharp one does not settle what is still to arrive. */
  cast(light:THREE.Frustum,sharp=false) {
    if (!sharp) {
      this.arrivals=0
      this.partial=this.lacking()
      this.drawn=performance.now()
    }
    const casters:THREE.Mesh[]=[], other=sharp?WIDE_ONLY:SHARP_ONLY
    for (const list of this.present) for (const {mesh,box,only} of list) {
      mesh.visible=mesh.castShadow && !!box && only!==other && light.intersectsBox(box)
      if (mesh.visible) casters.push(mesh as THREE.Mesh)
    }
    return casters
  }

  touched(light:THREE.Frustum) {
    const found=this.small.some(box=>light.intersectsBox(box))
    this.small.length=0
    return found
  }

  seen(eye:THREE.Vector3,now=performance.now(),view?:THREE.Frustum) {
    this.view=view
    const {gates}=this.index
    if (!(eye.distanceTo(this.from)<around)) {
      this.from.copy(eye)
      this.close=[]
      this.near.fill(0)
      for (let g=0;g<gates.length;g++) {
        if (this.zones[g].distanceToPoint(eye)<gates[g].at+around) this.close.push(g)
        else this.since[g]=-Infinity
      }
    }
    for (const g of this.close) {
      const {at,blocks}=gates[g], inside=at-this.zones[g].distanceToPoint(eye)
      if (inside<=0) {
        this.near[g]=0
        this.since[g]=-Infinity
      } else if (!blocks.every(b=>this.state[b]==='here')) {
        this.near[g]=0
        this.since[g]=Infinity
      } else {
        // If the player has already seen the fallback here, ease in a late download too.
        if (this.since[g]===Infinity) this.since[g]=now
        this.near[g]=Math.min(THREE.MathUtils.smoothstep(inside,0,this.width[g]),THREE.MathUtils.smoothstep(now-this.since[g],0,320))
      }
    }
    this.fades.begin()
    for (const list of this.present) for (const {mesh,material,gates,hidden,box} of list) {
      let low=0, high=hidden?0:1
      for (const s of gates) {
        if (s>0) high=Math.min(high,this.near[s-1])
        else low=Math.max(low,this.near[-s-1])
      }
      mesh.visible=low<high && (!view || !box || view.intersectsBox(box))
      mesh.material=mesh.visible && (low>0 || high<1)?this.fades.take(material,low,high):material
    }
  }

  /** Waits until what shows within some metres of the last point is here, or has failed. Without a limit, until nothing is left to come. */
  async settled(metres=Infinity,progress?:(share:number)=>void) {
    const total=this.missing(metres)
    for (let left=total;left>0;left=this.missing(metres)) {
      progress?.(1-left/total)
      await new Promise(resolve=>setTimeout(resolve,15))
    }
    this.pages?.update(this.eye,b=>this.state[b]==='here')
    this.since.fill(-Infinity)
  }
}
