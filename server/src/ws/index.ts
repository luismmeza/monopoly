import { eq } from 'drizzle-orm'
import type { IncomingMessage } from 'node:http'
import { randomUUID } from 'node:crypto'
import { WebSocket, WebSocketServer } from 'ws'
import { db } from '../db'
import { games, gamesPlayers, players } from '../db/schema'
import { broadcast, joinRoom, leaveRoom, reRegisterWs, registerToken, removeToken, sendTo } from './rooms'

type IncomingEvent =
  | { event: 'ping' }
  | { event: 'start-game'; data: { adminToken: string } }
  | { event: 'joined'; data: { name: string } }
  | { event: 'rejoin'; data: { token: string } }
  | { event: 'leave'; data: { token: string } }

function resolveGameId(req: IncomingMessage): number | null {
  const url = req.url ?? ''

  // /ws/game/:gameId
  const byId = url.match(/^\/ws\/game\/(\d+)/)
  if (byId) return Number(byId[1])

  // /ws/room/:roomCode
  const byCode = url.match(/^\/ws\/room\/([A-Z0-9]+)/i)
  if (byCode) {
    const roomCode = byCode[1].toUpperCase()
    const game = db.select({ id: games.id }).from(games).where(eq(games.roomCode, roomCode)).get()
    return game?.id ?? null
  }

  return null
}

export function attachWebSocketServer(server: ReturnType<typeof import('@hono/node-server').serve>) {
  const wss = new WebSocketServer({ server: server as unknown as import('node:http').Server })

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const gameId = resolveGameId(req)

    if (gameId === null) {
      sendTo(ws, 'error', { message: 'Room not found' })
      ws.close()
      return
    }

    joinRoom(gameId, ws)
    sendTo(ws, 'connected', { gameId })

    ws.on('close', () => leaveRoom(gameId, ws))

    ws.on('message', (raw) => {
      let parsed: IncomingEvent
      try {
        parsed = JSON.parse(raw.toString())
      } catch {
        sendTo(ws, 'error', { message: 'Invalid JSON' })
        return
      }

      switch (parsed.event) {
        // ── Keepalive ───────────────────────────────────────────────────
        case 'ping': {
          ws.send('pong')
          break
        }

        // ── Admin starts the game (accepting → active) ─────────────────
        case 'start-game': {
          const game = db.select().from(games).where(eq(games.id, gameId)).get()
          if (!game) { sendTo(ws, 'error', { message: 'Game not found' }); break }
          if (game.status === 'active') { sendTo(ws, 'error', { message: 'Game has already started' }); break }
          if (game.status !== 'accepting') { sendTo(ws, 'error', { message: `Cannot start a game with status '${game.status}'` }); break }
          const adminToken = parsed.data?.adminToken
          if (!adminToken) { sendTo(ws, 'error', { message: 'adminToken is required to start a game' }); break }
          if (adminToken !== game.adminPlayerToken) { sendTo(ws, 'error', { message: 'Invalid adminToken' }); break }
          db.update(games).set({ status: 'active' }).where(eq(games.id, gameId)).run()
          broadcast(gameId, 'game:started', { gameId })
          break
        }

        // ── First-time join for non-creator players ──────────────────────
        case 'joined': {
          const game = db.select().from(games).where(eq(games.id, gameId)).get()
          if (!game) { sendTo(ws, 'error', { message: 'Game not found' }); break }
          if (game.status !== 'accepting') { sendTo(ws, 'error', { message: 'Game is not accepting players' }); break }

          const token = randomUUID()
          const player = db
            .insert(players)
            .values({ gameId, name: parsed.data.name, connectionToken: token })
            .returning()
            .get()

          registerToken(token, player.id, ws)

          const members = db
            .select({ id: players.id, name: players.name })
            .from(players)
            .where(eq(players.gameId, gameId))
            .all()

          sendTo(ws, 'joined', { token, player, isAdmin: false, members })
          broadcast(gameId, 'room:members', { members })
          break
        }

        // ── Reconnect with existing token ───────────────────────────────
        case 'rejoin': {
          const { token } = parsed.data
          const player = db.select().from(players).where(eq(players.connectionToken, token)).get()
          if (!player || player.gameId !== gameId) { sendTo(ws, 'error', { message: 'Invalid or expired token' }); break }
          reRegisterWs(token, ws)
          const roomMembers = db
            .select({ id: players.id, name: players.name })
            .from(players)
            .where(eq(players.gameId, gameId))
            .all()
          sendTo(ws, 'rejoined', { player: { id: player.id, name: player.name }, members: roomMembers })
          broadcast(gameId, 'room:members', { members: roomMembers })
          break
        }

        // ── Player voluntarily leaves the room ─────────────────────────
        case 'leave': {
          const { token } = parsed.data
          const player = db.select().from(players).where(eq(players.connectionToken, token)).get()
          if (!player || player.gameId !== gameId) { sendTo(ws, 'error', { message: 'Invalid token' }); break }

          db.delete(gamesPlayers).where(eq(gamesPlayers.playerId, player.id)).run()
          db.delete(players).where(eq(players.id, player.id)).run()
          removeToken(token)

          sendTo(ws, 'left', {})
          ws.close()

          // Broadcast updated member list to remaining players
          const remaining = db
            .select({ id: players.id, name: players.name })
            .from(players)
            .where(eq(players.gameId, gameId))
            .all()
          broadcast(gameId, 'room:members', { members: remaining })
          break
        }

        default:
          sendTo(ws, 'error', { message: 'Unknown event' })
      }
    })
  })

  return wss
}
