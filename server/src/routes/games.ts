import { zValidator } from '@hono/zod-validator'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { db } from '../db'
import { games, gamesPlayers, players } from '../db/schema'
import { generateRoomCode } from '../lib/room-code'

export const gamesRouter = new Hono()

// GET /api/games
gamesRouter.get('/', (c) => {
  const all = db.select().from(games).all()
  return c.json(all)
})

// GET /api/games/by-code/:roomCode
gamesRouter.get('/by-code/:roomCode', (c) => {
  const roomCode = c.req.param('roomCode').toUpperCase()
  const game = db.select().from(games).where(eq(games.roomCode, roomCode)).get()
  if (!game) return c.json({ error: 'Room not found' }, 404)
  return c.json(game)
})

// POST /api/games/create — creates game + admin player atomically
gamesRouter.post(
  '/create',
  zValidator('json', z.object({ name: z.string().min(1).max(24) })),
  (c) => {
    const { name } = c.req.valid('json')
    const roomCode = generateRoomCode()
    const connectionToken = randomUUID()

    const game = db
      .insert(games)
      .values({ roomCode, adminPlayerToken: connectionToken, status: 'accepting' })
      .returning()
      .get()

    const player = db
      .insert(players)
      .values({ gameId: game.id, name: name.trim(), connectionToken })
      .returning()
      .get()

    db.insert(gamesPlayers).values({ gameId: game.id, playerId: player.id }).run()

    return c.json(
      {
        game: { id: game.id, status: game.status },
        room: { code: game.roomCode, members: [{ id: player.id, name: player.name }] },
        connectionToken,
      },
      201,
    )
  },
)

// GET /api/games/:id
gamesRouter.get('/:id', (c) => {
  const id = Number(c.req.param('id'))
  const game = db.select().from(games).where(eq(games.id, id)).get()
  if (!game) return c.json({ error: 'Game not found' }, 404)
  return c.json(game)
})

// PATCH /api/games/:id
gamesRouter.patch(
  '/:id',
  zValidator('json', z.object({ isActive: z.boolean() })),
  (c) => {
    const id = Number(c.req.param('id'))
    const { isActive } = c.req.valid('json')
    const game = db.update(games).set({ isActive }).where(eq(games.id, id)).returning().get()
    if (!game) return c.json({ error: 'Game not found' }, 404)
    return c.json(game)
  },
)

// DELETE /api/games/:id
gamesRouter.delete('/:id', (c) => {
  const id = Number(c.req.param('id'))
  db.delete(games).where(eq(games.id, id)).run()
  return c.body(null, 204)
})
