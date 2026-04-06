import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { db } from '../db'
import { accounts, games, gamesPlayers, loanBalances, loans, players, transactions } from '../db/schema'

export const adminRouter = new Hono()

// GET /api/admin — rooms summary + full DB table dump
adminRouter.get('/', (c) => {
  const allGames = db.select().from(games).all()
  const allPlayers = db.select().from(players).all()

  const rooms = allGames.map((g) => ({
    gameId: g.id,
    roomCode: g.roomCode,
    status: g.status,
    players: allPlayers.filter((p) => p.gameId === g.id).map((p) => p.name),
  }))

  const tables = [
    { table_name: 'games', rows: allGames },
    { table_name: 'players', rows: allPlayers },
    { table_name: 'games_players', rows: db.select().from(gamesPlayers).all() },
    { table_name: 'accounts', rows: db.select().from(accounts).all() },
    { table_name: 'loans', rows: db.select().from(loans).all() },
    { table_name: 'loan_balances', rows: db.select().from(loanBalances).all() },
    { table_name: 'transactions', rows: db.select().from(transactions).all() },
  ]

  return c.json({ rooms, tables })
})
