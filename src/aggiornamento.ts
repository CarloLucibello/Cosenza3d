// GitHub Pages lets browsers keep every page for ten minutes, so the game asks by itself whether a newer version is online.

const numbers=(version:string)=>version.split('.').map(n=>Number(n) || 0)
export function newer(version:string,than:string) {
  const a=numbers(version), b=numbers(than)
  for (let i=0;i<Math.max(a.length,b.length);i++) if ((a[i] ?? 0)!==(b[i] ?? 0)) return (a[i] ?? 0)>(b[i] ?? 0)
  return false
}

/** The version online, if it is newer than this one and this page is not already the attempt to load it. */
export async function newVersion():Promise<string|undefined> {
  try {
    const response=await fetch(import.meta.env.BASE_URL+'versione.json',{cache:'no-store'})
    const {versione}=await response.json() as {versione:string}
    if (newer(versione,import.meta.env.VITE_VERSION) && new URLSearchParams(location.search).get('v')!==versione) return versione
  } catch {
    // Without a network, or in development, the game goes on as it is.
  }
}

/** The page is about to be replaced: the downloads this interrupts are not failures. */
export let leaving=false

/** An address the browser has not seen yet, so that it does not answer with the page it kept. */
export function updateTo(version:string,address=new URL(location.href)) {
  leaving=true
  window.addEventListener('unhandledrejection',event=>event.preventDefault())
  address.searchParams.set('v',version)
  location.replace(address)
}
