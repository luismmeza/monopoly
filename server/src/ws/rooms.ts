import type { WebSocket } from 'ws'

// gameId → set of connected sockets
const rooms = new Map<number, Set<WebSocket>>()

// token → playerId (persists across disconnects; mirrors DB)
const tokenToPlayerId = new Map<string, number>()

// ws → token (cleared on disconnect)
const wsToToken = new Map<WebSocket, string>()

export function joinRoom(gameId: number, ws: WebSocket) {
  if (!rooms.has(gameId)) rooms.set(gameId, new Set())
  rooms.get(gameId)!.add(ws)
}

export function leaveRoom(gameId: number, ws: WebSocket) {
  rooms.get(gameId)?.delete(ws)
  if (rooms.get(gameId)?.size === 0) rooms.delete(gameId)
  wsToToken.delete(ws)
}

export function broadcast(gameId: number, event: string, data: unknown) {
  const room = rooms.get(gameId)
  if (!room) return
  const message = JSON.stringify({ event, data, timestamp: new Date().toISOString() })
  for (const ws of room) {
    if (ws.readyState === ws.OPEN) ws.send(message)
  }
}

export function sendTo(ws: WebSocket, event: string, data: unknown) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify({ event, data, timestamp: new Date().toISOString() }))
  }
}

export function registerToken(token: string, playerId: number, ws: WebSocket) {
  tokenToPlayerId.set(token, playerId)
  wsToToken.set(ws, token)
}

export function reRegisterWs(token: string, newWs: WebSocket): boolean {
  const playerId = tokenToPlayerId.get(token)
  if (playerId == null) return false
  wsToToken.set(newWs, token)
  return true
}

export function removeToken(token: string) {
  tokenToPlayerId.delete(token)
  // wsToToken is keyed by ws; the entry will be cleared on close via leaveRoom
}

export function getPlayerIdByToken(token: string): number | undefined {
  return tokenToPlayerId.get(token)
}
