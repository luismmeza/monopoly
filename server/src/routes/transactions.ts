import { zValidator } from '@hono/zod-validator'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../db'
import { transactions } from '../db/schema'

export const transactionsRouter = new Hono()

// GET /api/transactions
transactionsRouter.get('/', (c) => {
  const all = db.select().from(transactions).all()
  return c.json(all)
})

// GET /api/transactions/:id
transactionsRouter.get('/:id', (c) => {
  const id = Number(c.req.param('id'))
  const tx = db.select().from(transactions).where(eq(transactions.id, id)).get()
  if (!tx) return c.json({ error: 'Transaction not found' }, 404)
  return c.json(tx)
})

// POST /api/transactions
transactionsRouter.post(
  '/',
  zValidator(
    'json',
    z.object({
      gameId: z.number().int(),
      egressAccountId: z.number().int(),
      ingressAccountId: z.number().int(),
      transactionName: z.string().min(1),
      transactionAmount: z.number().int().positive(),
      validFromTurn: z.number().int(),
    }),
  ),
  (c) => {
    const body = c.req.valid('json')
    const tx = db.insert(transactions).values(body).returning().get()
    return c.json(tx, 201)
  },
)

// DELETE /api/transactions/:id
transactionsRouter.delete('/:id', (c) => {
  const id = Number(c.req.param('id'))
  db.delete(transactions).where(eq(transactions.id, id)).run()
  return c.body(null, 204)
})
