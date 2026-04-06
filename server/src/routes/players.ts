import { zValidator } from '@hono/zod-validator'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../db'
import { players } from '../db/schema'

export const playersRouter = new Hono()

// GET /api/players
playersRouter.get('/', (c) => {
  const all = db.select().from(players).all()
  return c.json(all)
})

// GET /api/players/:id
playersRouter.get('/:id', (c) => {
  const id = Number(c.req.param('id'))
  const player = db.select().from(players).where(eq(players.id, id)).get()
  if (!player) return c.json({ error: 'Player not found' }, 404)
  return c.json(player)
})

// DELETE /api/players/:id
playersRouter.delete('/:id', (c) => {
  const id = Number(c.req.param('id'))
  db.delete(players).where(eq(players.id, id)).run()
  return c.body(null, 204)
})
