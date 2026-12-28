import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, readFileSync } from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { atlanteWeb, mappaFoto } from './scripts/atlante-web.mjs'
import { city, sources } from './scripts/citta.mjs'
import { apiLocale, informativa } from './src/site/impostazioni-raccolta.ts'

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

// The city, built in Node and written as blocks. During development it is prepared again after every change.
function blocks():Plugin {
  const id='virtual:citta'
  let ready:ReturnType<typeof city>|undefined
  return {
    name:'citta-a-blocchi',
    resolveId:source=>source===id?'\0'+id:undefined,
    async load(source) {
      if (source!=='\0'+id) return
      const {names}=await (ready=city())
      return Object.entries(names).map(([version,name])=>`export const ${version}=${JSON.stringify(name)}`).join('\n')
    },
    // Not as assets of the build, which would list two thousand files.
    async writeBundle({dir}) {
      if (ready) cpSync((await ready).folder,dir+'/citta',{recursive:true,filter:path=>!path.endsWith('.nome')})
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

export default defineConfig(({ mode }) => {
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
  const repository = existsSync(new URL('./LICENSE', import.meta.url)) ? env.VITE_REPOSITORY_URL ?? '' : ''
  const commit = existsSync('.git') ? spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout?.trim() : ''
  return {
    base: './',
    define: {
      'import.meta.env.VITE_REPOSITORY_URL': JSON.stringify(repository),
      'import.meta.env.VITE_COMMIT': JSON.stringify(commit || ''),
    },
    plugins: [atlas('data/atlante-web.json', atlanteWeb), atlas('data/mappa-foto.json', mappaFoto), basis(), blocks()],
    server: { watch: { ignored: ['**/.cache/**', '**/.venv/**', '**/docs/**'] } },
    worker: { format: 'es' },
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 750,
      rollupOptions: {
        input: ['index.html', 'gioca.html', 'contribuisci.html', 'fotografa.html', 'segnala.html', 'account.html', 'privacy.html'],
        output: { manualChunks: { three: ['three'] } },
      },
    },
  }
})
