import { Readable } from 'node:stream'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Локально /api/* обслуживает тот же обработчик, что и на Vercel (api/[...path].ts).
function devApi(): Plugin {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res) => {
        const { handle } = (await server.ssrLoadModule('/server/handler.ts')) as typeof import('./server/handler')
        const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
        const request = new Request(new URL(`/api${req.url}`, 'http://localhost'), {
          method: req.method,
          headers: req.headers as Record<string, string>,
          body: hasBody ? (Readable.toWeb(req) as ReadableStream) : undefined,
          // @ts-expect-error нужно для потокового тела в Node
          duplex: 'half',
        })
        const response = await handle(request)
        res.statusCode = response.status
        response.headers.forEach((value, key) => key !== 'set-cookie' && res.setHeader(key, value))
        const cookies = response.headers.getSetCookie()
        if (cookies.length) res.setHeader('set-cookie', cookies)
        res.end(await response.text())
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), devApi()],
})
