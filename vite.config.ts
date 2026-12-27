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

export default defineConfig(({ mode }) => {
  const key = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_').VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (key && !key.startsWith('sb_publishable_')) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY richiede una chiave pubblicabile Supabase.')
  }
  return {
    base: './',
    plugins: [atlas()],
    server: { watch: { ignored: ['**/.cache/**', '**/.venv/**', '**/docs/**'] } },
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        input: ['index.html', 'gioca.html', 'contribuisci.html', 'segnala.html', 'account.html'],
        output: { manualChunks: { three: ['three'] } },
      },
    },
  }
})
