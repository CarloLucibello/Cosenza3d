import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { mappaFoto } from './scripts/mappa-foto.mjs'
import { city, sources } from './scripts/citta.mjs'
import { publicSite } from './src/site/indirizzo.ts'
import { apiLocale, informativa } from './src/site/impostazioni-raccolta.ts'
import type { Index } from './src/blocchi/formato.ts'
import { digest } from './src/blocchi/impronta.ts'
import { cityFiles, cityFormat, phoneManifest, type CityManifest } from './src/blocchi/manifesto.ts'

function atlas(atlasFile: string, generate: () => unknown): Plugin {
  const data = () => JSON.stringify(generate())
  return {
    name: atlasFile,
    configureServer(server) {
      server.middlewares.use('/' + atlasFile, (_request, response, next) => {
        try {
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          response.setHeader('Cache-Control', 'no-store')
          response.end(data())
        } catch (error) {
          next(error)
        }
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: atlasFile, source: data() })
    },
  }
}

// WhatsApp and Facebook read these tags instead of the page: title and description are the page's own.
const preview = { image: 'anteprima.jpg', width: 1200, height: 630, alt: 'La confluenza del Crati e del Busento e il centro storico ricostruiti nel gioco' }
function linkPreview(): Plugin {
  return {
    name: 'anteprima-link',
    transformIndexHtml(html, { path }) {
      const title = html.match(/<title>([^<]+)<\/title>/)?.[1]
      const description = html.match(/<meta\s+name="description"\s+content="([^"]+)"/)?.[1]
      if (!title || !description) throw new Error(`${path}: servono <title> e meta description per l’anteprima dei link`)
      const page = path.slice(1) === 'index.html' ? '' : path.slice(1)
      const tags = {
        'og:site_name': 'Cosenza3d', 'og:type': 'website', 'og:locale': 'it_IT', 'og:title': title, 'og:description': description,
        'og:url': publicSite + page, 'og:image': publicSite + preview.image, 'og:image:width': preview.width,
        'og:image:height': preview.height, 'og:image:alt': preview.alt,
      }
      const meta = Object.entries(tags).map(([property, content]) => `  <meta property="${property}" content="${content}">\n`).join('')
      return html.replace('</head>', () => meta + '  <meta name="twitter:card" content="summary_large_image">\n</head>')
    },
  }
}

// The game reads it to know whether a newer version is online.
const versionFile = (versione: string): Plugin => ({
  name: 'versione',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'versione.json', source: JSON.stringify({ versione }) }) },
})

// The KTX2 loader's WASM transcoder for phone orthophotos and local details on desktop.
const transcoder = { 'basis_transcoder.js': 'text/javascript', 'basis_transcoder.wasm': 'application/wasm' }
const transcoderSource = (name: string) => readFileSync(new URL(`./node_modules/three/examples/jsm/libs/basis/${name}`, import.meta.url))
function basis(): Plugin {
  return {
    name: 'trascodificatore-basis',
    configureServer(server) {
      server.middlewares.use('/basis', (request, response, next) => {
        const name = request.url?.split('?')[0].slice(1) ?? ''
        if (!(name in transcoder)) return next()
        response.setHeader('Content-Type', transcoder[name as keyof typeof transcoder])
        response.end(transcoderSource(name))
      })
    },
    generateBundle() {
      for (const name of Object.keys(transcoder)) this.emitFile({ type: 'asset', fileName: 'basis/' + name, source: transcoderSource(name) })
    },
  }
}

function phoneData() {
  const images=readdirSync('public/data').filter(file=>file.endsWith('.webp'))
  const compressed=readdirSync('public/data/telefono').filter(file=>file.endsWith('.ktx2'))
  return [...images,'orizzonte.bin','vie.json','civici.json'].map(file=>'data/'+file)
    .concat(compressed.map(file=>'data/telefono/'+file))
}

// The city, built in Node and written as blocks. During development it is prepared again after every change.
function blocks(app:boolean,revision:number):Plugin {
  const id='virtual:citta'
  let ready:ReturnType<typeof city>|undefined
  return {
    name:'citta-a-blocchi',
    resolveId:source=>source===id?'\0'+id:undefined,
    async load(source) {
      if (source!=='\0'+id) return
      // The pull request checks try the pages of the site, not the game.
      if (!app && process.env.SENZA_CITTA) return 'export const telefono="",computer=""'
      // scripts/tratto.mjs writes the city on its own, while the page is being built.
      if (process.env.CITTA) return ['telefono','computer'].map(name=>`export const ${name}=${JSON.stringify(`${process.env.CITTA}-${name}.json`)}`).join('\n')
      const {names}=await (ready=city())
      return Object.entries(names).map(([version,name])=>`export const ${version}=${JSON.stringify(app && version==='computer'?'':name)}`).join('\n')
    },
    // Not as assets of the build, which would list two thousand files.
    async writeBundle({dir}) {
      if (!ready) return
      const {folder,names}=await ready
      function inputsOf(name:string) {
        const index=JSON.parse(readFileSync(folder+'/'+name,'utf8')) as Index
        const inputs=new Map([...cityFiles(name,index)].map(file=>['citta/'+file,folder+'/'+file]))
        for (const file of phoneData()) inputs.set(file,'public/'+file)
        return inputs
      }
      const inputs=inputsOf(names.telefono)
      if (!app) cpSync(folder,dir+'/citta',{recursive:true,filter:path=>!path.endsWith('.nome')})
      else for (const [file,source] of inputs) {
        const destination=dir+'/'+file
        mkdirSync(dirname(destination),{recursive:true})
        cpSync(source,destination)
      }
      function writeManifest(path:string,format:number,name:string,input:Map<string,string>) {
        const files=Object.fromEntries([...input.keys()].sort().map(file=>{
          const bytes=readFileSync(dir+'/'+file)
          return [file,{size:bytes.length,hash:digest(bytes)}]
        }))
        const manifest:CityManifest={format,revision,id:digest(Buffer.from(JSON.stringify(files))),index:'citta/'+name,files}
        writeFileSync(dir+'/'+path,JSON.stringify(manifest))
      }
      writeManifest(phoneManifest,cityFormat,names.telefono,inputs)
      if (!app) {
        const old=readFileSync(folder+'/telefono-v2.nome','utf8')
        writeManifest('citta/telefono-v2.json',2,old,inputsOf(old))
      }
    },
    configureServer(server) {
      // The page does not import the code that builds the city, so Vite would not reload it.
      server.watcher.on('all',(_,path)=>{
        const module=server.moduleGraph.getModuleById('\0'+id)
        if (!module || !path.includes('/src/places/') && !sources().some(source=>path.endsWith('/'+source))) return
        server.moduleGraph.invalidateModule(module)
        server.ws.send({type:'full-reload'})
      })
      server.middlewares.use('/citta',async (request,response,next)=>{
        const name=request.url?.split('?')[0].slice(1) ?? '', {folder}=await (ready??=city())
        if (!/^[\w-]+\.\w+$/.test(name) || !existsSync(folder+'/'+name)) return next()
        response.setHeader('Content-Type',name.endsWith('.json')?'application/json':name.endsWith('.webp')?'image/webp':'application/octet-stream')
        response.end(readFileSync(folder+'/'+name))
      })
    },
  }
}

// The phone apps open the game at once and carry only what a phone reads.
function appPackage(mode:string):Plugin {
  return {
    name:'pacchetto-app',
    transformIndexHtml:{
      order:'pre',
      handler:html=>html.replace(/^.*<link rel="manifest".*\n/m,''),
    },
    writeBundle({dir}) {
      renameSync(dir+'/gioca.html',dir+'/index.html')
      mkdirSync(dir+'/data',{recursive:true})
      cpSync('public/data/README.txt',dir+'/data/README.txt')
      cpSync('public/drone.svg',dir+'/drone.svg')
      cpSync('LICENSE',dir+'/LICENSE')
      if (mode==='android') cpSync('android/aggiorna.html',dir+'/aggiorna.html')
    },
  }
}

export default defineConfig(({ mode }) => {
  const app = mode === 'ios' || mode === 'android'
  const env = loadEnv(mode, process.cwd())
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (key && !key.startsWith('sb_publishable_')) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY richiede una chiave pubblicabile Supabase.')
  }
  const api = env.VITE_SUPABASE_URL?.trim()
  if (key && api) {
    const url = new URL(api)
    if (!apiLocale(url) && (url.protocol !== 'https:' || !informativa(env))) {
      throw new Error('Per attivare la raccolta pubblica servono HTTPS e le informazioni privacy della guida alla raccolta.')
    }
  }
  const [commit, timestamp] = (existsSync('.git') ?
    spawnSync('git', ['show', '-s', '--format=%h %ct', 'HEAD'], { encoding: 'utf8' }).stdout?.trim() || '' : '').split(' ')
  const revision = Number(timestamp) || 0
  // The number comes from .github/workflows/pubblica.yml.
  const version = env.VITE_VERSION?.trim() || 'di sviluppo'
  return {
    base: './',
    define: {
      'import.meta.env.VITE_COMMIT': JSON.stringify(commit || ''),
      'import.meta.env.VITE_VERSION': JSON.stringify(version),
    },
    plugins: app ? [basis(), blocks(true,revision), appPackage(mode)] :
      [atlas('data/mappa-foto.json', mappaFoto), basis(), blocks(false,revision), linkPreview(), versionFile(version)],
    server: { watch: { ignored: ['**/.cache/**', '**/.venv/**', '**/docs/**', '**/android/**', '**/ios/**'] } },
    worker: { format: 'es' },
    build: {
      target: 'es2022',
      outDir: app ? `.cache/${mode}-web` : 'dist',
      copyPublicDir: !app,
      chunkSizeWarningLimit: 750,
      rollupOptions: {
        input: app ? ['gioca.html'] : ['index.html', 'gioca.html', 'contribuisci.html', 'fotografa.html', 'segnala.html', 'account.html', 'privacy.html', 'crediti.html'],
        output: { manualChunks: { three: ['three'] } },
      },
    },
  }
})
