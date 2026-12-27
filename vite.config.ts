import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { atlanteWeb } from './scripts/atlante-web.mjs'

const atlasFile = 'data/atlante-web.json'
function atlas(): Plugin {
  const data = () => JSON.stringify(atlanteWeb())
  return {
    name: 'atlante-fotografico',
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

// The KTX2 loader's WASM transcoder, served from the site itself: phones download it, desktops never do.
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

export default defineConfig(({ mode }) => {
  const key = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_').VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (key && !key.startsWith('sb_publishable_')) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY richiede una chiave pubblicabile Supabase.')
  }
  return {
    base: './',
    plugins: [atlas(), basis()],
    server: { watch: { ignored: ['**/.cache/**', '**/.venv/**', '**/docs/**'] } },
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 750,
      rollupOptions: {
        input: ['index.html', 'gioca.html', 'contribuisci.html', 'segnala.html', 'account.html'],
        output: { manualChunks: { three: ['three'] } },
      },
    },
  }
})
