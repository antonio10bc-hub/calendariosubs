import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { WIDGET_SOURCE } from './src/utils/scriptableGenerator'

interface DevIncomingMessage {
  url?: string
  method?: string
  on?: (event: string, listener: (chunk?: unknown) => void) => void
}

interface DevServerResponse {
  statusCode: number
  setHeader: (name: string, value: string) => void
  end: (chunk?: string) => void
}

/**
 * Local dev-only mock for /api/sync so cloud sync flows can be tested seamlessly
 * on localhost before deploying to Vercel (where api/sync.ts + Private Blob runs).
 */
function localSyncMockPlugin(): Plugin {
  const store = new Map<string, string>()

  return {
    name: 'calendariosubs-local-sync-mock',
    configureServer(server) {
      server.middlewares.use('/api/sync', (rawReq, rawRes, next) => {
        const req = rawReq as unknown as DevIncomingMessage
        const res = rawRes as unknown as DevServerResponse
        const url = new URL(req.url || '/', 'http://localhost')
        const id = (url.searchParams.get('id') || '').trim()
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')

        if (!/^[a-zA-Z0-9_-]{16,64}$/.test(id)) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Invalid sync id' }))
          return
        }

        if (req.method === 'GET') {
          const saved = store.get(id)
          if (!saved) {
            res.statusCode = 404
            res.end(JSON.stringify({ exists: false }))
            return
          }
          res.statusCode = 200
          res.end(JSON.stringify({ exists: true, ...JSON.parse(saved) }))
          return
        }

        if (req.method === 'PUT' && req.on) {
          let body = ''
          req.on('data', (chunk) => {
            body += String(chunk ?? '')
          })
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body)
              const updatedAt = Date.now()
              const payload = {
                version: 1,
                updatedAt,
                subscriptions: parsed.subscriptions || [],
                settings: parsed.settings ?? null,
              }
              store.set(id, JSON.stringify(payload))
              res.statusCode = 200
              res.end(JSON.stringify({ ok: true, updatedAt, count: payload.subscriptions.length }))
            } catch {
              res.statusCode = 400
              res.end(JSON.stringify({ error: 'Invalid JSON' }))
            }
          })
          return
        }

        next()
      })
    },
  }
}

/** Publishes the Scriptable widget at /widget.js, in dev and in the build. */
function widgetScriptPlugin(): Plugin {
  return {
    name: 'calendariosubs-widget-script',
    configureServer(server) {
      server.middlewares.use('/widget.js', (_req, rawRes) => {
        const res = rawRes as unknown as DevServerResponse
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
        res.end(WIDGET_SOURCE)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'widget.js', source: WIDGET_SOURCE })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localSyncMockPlugin(), widgetScriptPlugin()],
  server: {
    host: true,
    port: 5173,
  },
})
