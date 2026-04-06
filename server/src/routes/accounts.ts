import { zValidator } from '@hono/zod-validator'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../db'
import { accounts } from '../db/schema'

export const accountsRouter = new Hono()

// GET /api/accounts
accountsRouter.get('/', (c) => {
  const all = db.select().from(accounts).all()
  return c.json(all)
})

// GET /api/accounts/:id
accountsRouter.get('/:id', (c) => {
  const id = Number(c.req.param('id'))
  const account = db.select().from(accounts).where(eq(accounts.id, id)).get()
  if (!account) return c.json({ error: 'Account not found' }, 404)
  return c.json(account)
})

// POST /api/accounts
accountsRouter.post(
  '/',
  zValidator(
    'json',
    z.object({
      gameId: z.number().int(),
      playerId: z.number().int(),
      balance: z.number().int().default(0),
      validFromTurn: z.number().int(),
    }),
  ),
  (c) => {
    const body = c.req.valid('json')
    const account = db.insert(accounts).values(body).returning().get()
    return c.json(account, 201)
  },
)

// DELETE /api/accounts/:id
accountsRouter.delete('/:id', (c) => {
  const id = Number(c.req.param('id'))
  db.delete(accounts).where(eq(accounts.id, id)).run()
  return c.body(null, 204)
})
