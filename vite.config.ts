import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { atlanteWeb } from './scripts/atlante-web.mjs'
import { apiLocale, informativa } from './src/site/impostazioni-raccolta.ts'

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
    plugins: [atlas(), basis()],
    server: { watch: { ignored: ['**/.cache/**', '**/.venv/**', '**/docs/**'] } },
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 750,
      rollupOptions: {
        input: ['index.html', 'gioca.html', 'contribuisci.html', 'segnala.html', 'account.html', 'privacy.html'],
        output: { manualChunks: { three: ['three'] } },
      },
    },
  }
})
