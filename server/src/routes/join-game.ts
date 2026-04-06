import { zValidator } from '@hono/zod-validator'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { db } from '../db'
import { games, gamesPlayers, players } from '../db/schema'

export const joinGameRouter = new Hono()

// POST /api/join-game?roomCode=<code>  — join an existing accepting game
joinGameRouter.post(
  '/',
  zValidator('json', z.object({ roomCode: z.string().min(1), name: z.string().min(1).max(24) })),
  (c) => {
    const { roomCode, name } = c.req.valid('json')

    const game = db
      .select()
      .from(games)
      .where(eq(games.roomCode, roomCode.toUpperCase()))
      .get()

    if (!game) {
      return c.json({ message: 'Room not found' }, 401)
    }

    if (game.status !== 'accepting') {
      return c.json({ message: 'Room is not accepting players' }, 409)
    }

    const connectionToken = randomUUID()

    const player = db
      .insert(players)
      .values({ gameId: game.id, name: name.trim(), connectionToken })
      .returning()
      .get()

    db.insert(gamesPlayers).values({ gameId: game.id, playerId: player.id }).run()

    const members = db
      .select({ id: players.id, name: players.name })
      .from(players)
      .where(eq(players.gameId, game.id))
      .all()

    return c.json(
      {
        connectionToken,
        room_members: members.map((m) => m.name),
      },
      200,
    )
  },
)
