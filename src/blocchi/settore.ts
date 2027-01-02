export type Square = [east:number,south:number]
export type Region = { side:number, origin:Square, files:Record<string,string> }

export function square({side,origin:[east,south]}:Region,x:number,z:number):Square {
  return [Math.floor((x-east)/side),Math.floor((z-south)/side)]
}

export function corner({side,origin:[east,south]}:Region,[column,row]:Square):Square {
  return [east+column*side,south+row*side]
}
