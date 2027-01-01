/** The files written by scripts/vie.py and scripts/civici.py. */
export type Street={nome:string, tratti:[number,number][][]}
/** `numeri` are the house numbers and `passi` the metres, east and south, from each to the next. */
export type Doors={via:string, comune?:string, numeri:string, passi:number[]}

/** Metres within which a house number of the nearest street gives the address, then any house number, then a street alone. */
const own=45, any=25, near=150

export function addressBook(streets:Street[],doors:Doors[]) {
  // One row per segment and one per door, scanned whole: fifty thousand numbers take a tenth of a millisecond.
  const names:string[]=[], ends:number[]=[], owner:number[]=[], at:number[]=[], of:number[]=[], labels:string[]=[], towns=new Map<number,string>()
  const known=new Map<string,number>()
  const street=(name:string)=>{
    if (!known.has(name)) known.set(name,names.push(name)-1)
    return known.get(name)!
  }
  for (const {nome,tratti} of streets) {
    const id=street(nome)
    for (const line of tratti) for (let i=1;i<line.length;i++) { ends.push(...line[i-1],...line[i]); owner.push(id) }
  }
  for (const {via,comune,numeri,passi} of doors) {
    // The same name in the two towns is two streets for the numbers, though the lines do not say which is which.
    const id=street(via)
    let x=0, z=0
    numeri.split(' ').forEach((number,i)=>{
      x+=passi[2*i]
      z+=passi[2*i+1]
      at.push(x,z)
      of.push(id)
      if (comune) towns.set(labels.length,comune)
      labels.push(number)
    })
  }
  const lines=Float32Array.from(ends), points=Float32Array.from(at)

  /** The address of a point, or nothing where no street is near. */
  return (x:number,z:number)=>{
    let line=near*near, id=-1
    for (let i=0;i<owner.length;i++) {
      const u=lines[4*i], v=lines[4*i+1], dx=lines[4*i+2]-u, dz=lines[4*i+3]-v
      const t=Math.min(1,Math.max(0,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz || 1)))
      const d=(x-u-t*dx)**2+(z-v-t*dz)**2
      if (d<line) { line=d; id=owner[i] }
    }
    let same=own*own, best=any*any, first=-1, other=-1
    for (let i=0;i<of.length;i++) {
      const d=(x-points[2*i])**2+(z-points[2*i+1])**2
      if (of[i]===id && d<same) { same=d; first=i }
      if (d<best) { best=d; other=i }
    }
    const door=first>=0?first:other
    if (door>=0) return names[of[door]]+' '+labels[door]+(towns.has(door)?', '+towns.get(door):'')
    return id>=0?names[id]:undefined
  }
}
export type AddressBook=ReturnType<typeof addressBook>

let book:Promise<AddressBook>|undefined
/** Two files of the site, about 110 kB together: asked for only when an address is on show. */
export function openAddresses(locate=(path:string)=>import.meta.env.BASE_URL+path) {
  const read=async (name:string)=>{
    const response=await fetch(locate('data/'+name+'.json'))
    if (!response.ok) throw new Error('Indirizzi non disponibili')
    return response.json()
  }
  book??=Promise.all([read('vie'),read('civici')]).then(([streets,doors])=>addressBook(streets,doors))
  book.catch(()=>{ book=undefined })
  return book
}
