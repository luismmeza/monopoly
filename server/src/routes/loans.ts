import { zValidator } from '@hono/zod-validator'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../db'
import { loans } from '../db/schema'

export const loansRouter = new Hono()

// GET /api/loans
loansRouter.get('/', (c) => {
  const all = db.select().from(loans).all()
  return c.json(all)
})

// GET /api/loans/:id
loansRouter.get('/:id', (c) => {
  const id = Number(c.req.param('id'))
  const loan = db.select().from(loans).where(eq(loans.id, id)).get()
  if (!loan) return c.json({ error: 'Loan not found' }, 404)
  return c.json(loan)
})

// POST /api/loans
loansRouter.post(
  '/',
  zValidator(
    'json',
    z.object({
      gameId: z.number().int(),
      loanToPlayerId: z.number().int(),
      loanToPlayerName: z.string().min(1),
      loanValidFromTurn: z.number().int(),
      loanPrinciple: z.number().int().positive(),
      interestRate: z.number().min(0),
    }),
  ),
  (c) => {
    const body = c.req.valid('json')
    const loan = db.insert(loans).values(body).returning().get()
    return c.json(loan, 201)
  },
)

// DELETE /api/loans/:id
loansRouter.delete('/:id', (c) => {
  const id = Number(c.req.param('id'))
  db.delete(loans).where(eq(loans.id, id)).run()
  return c.body(null, 204)
})
