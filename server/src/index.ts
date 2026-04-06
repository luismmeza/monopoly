import 'dotenv/config'
import path from 'node:path'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { db } from './db'
import { routes } from './routes'
import { attachWebSocketServer } from './ws'

// Run migrations on startup — applies any pending SQL from ./drizzle automatically
migrate(db, { migrationsFolder: path.join(__dirname, '../drizzle') })

const app = new Hono()

app.use('*', logger())
app.use('*', cors())

// Log request body + response for mutating endpoints
app.use('*', async (c, next) => {
  const isMutating = ['POST', 'PUT', 'PATCH'].includes(c.req.method)
  let reqBody: unknown
  if (isMutating) {
    try { reqBody = await c.req.raw.clone().json() } catch { /* not JSON */ }
  }
  await next()
  if (isMutating) {
    let resBody: unknown
    try { resBody = await c.res.clone().json() } catch { /* not JSON */ }
    console.log(JSON.stringify({
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      request: reqBody,
      response: resBody,
    }, null, 2))
  }
})

app.get('/health', (c) => c.json({ status: 'ok' }))

app.route('/api', routes)

const server = serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 3000) }, (info) => {
  console.log(`Server running at http://localhost:${info.port}`)
  console.log(`WebSocket: ws://localhost:${info.port}/ws/room/:roomCode`)
})

attachWebSocketServer(server)
