import { zValidator } from '@hono/zod-validator'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../db'
import { loanBalances } from '../db/schema'

export const loanBalancesRouter = new Hono()

// GET /api/loan-balances
loanBalancesRouter.get('/', (c) => {
  const all = db.select().from(loanBalances).all()
  return c.json(all)
})

// GET /api/loan-balances/:id
loanBalancesRouter.get('/:id', (c) => {
  const id = Number(c.req.param('id'))
  const lb = db.select().from(loanBalances).where(eq(loanBalances.id, id)).get()
  if (!lb) return c.json({ error: 'Loan balance not found' }, 404)
  return c.json(lb)
})

// POST /api/loan-balances
loanBalancesRouter.post(
  '/',
  zValidator(
    'json',
    z.object({
      gameId: z.number().int(),
      loanId: z.number().int(),
      loanToPlayerName: z.string().min(1),
      onTurn: z.number().int(),
      remainingPrincipal: z.number().int(),
      interestFromPreviousBalance: z.number(),
      totalBalance: z.number(),
      amountPaid: z.number().int().default(0),
    }),
  ),
  (c) => {
    const body = c.req.valid('json')
    const lb = db.insert(loanBalances).values(body).returning().get()
    return c.json(lb, 201)
  },
)

// DELETE /api/loan-balances/:id
loanBalancesRouter.delete('/:id', (c) => {
  const id = Number(c.req.param('id'))
  db.delete(loanBalances).where(eq(loanBalances.id, id)).run()
  return c.body(null, 204)
})
