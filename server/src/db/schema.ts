import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const games = sqliteTable('games', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  createdDate: text('created_date')
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  currentTurn: integer('current_turn').notNull().default(0),
  // 'waiting' | 'accepting' | 'active' | 'ended'
  status: text('status').notNull().default('waiting'),
  // Token of the player who created/administers the game
  adminPlayerToken: text('admin_player_token'),
  // Short human-readable room code, e.g. 'ABC123'
  roomCode: text('room_code').notNull().unique(),
})

export const players = sqliteTable('players', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  gameId: integer('game_id')
    .notNull()
    .references(() => games.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  // UUID issued on first join via WS; used to re-identify on reconnect
  connectionToken: text('connection_token'),
})

export const loans = sqliteTable('loans', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  gameId: integer('game_id')
    .notNull()
    .references(() => games.id, { onDelete: 'cascade' }),
  loanToPlayerId: integer('loan_to_player_id')
    .notNull()
    .references(() => players.id, { onDelete: 'cascade' }),
  loanToPlayerName: text('loan_to_player_name').notNull(),
  loanValidFromTurn: integer('loan_valid_from_turn').notNull(),
  loanValidToTurn: integer('loan_valid_to_turn'),
  loanPrinciple: integer('loan_principle').notNull(),
  interestRate: real('interest_rate').notNull(),
})

export const loanBalances = sqliteTable('loan_balances', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  gameId: integer('game_id')
    .notNull()
    .references(() => games.id, { onDelete: 'cascade' }),
  loanId: integer('loan_id')
    .notNull()
    .references(() => loans.id, { onDelete: 'cascade' }),
  loanToPlayerName: text('loan_to_player_name').notNull(),
  onTurn: integer('on_turn').notNull(),
  remainingPrincipal: integer('remaining_principal').notNull(),
  interestFromPreviousBalance: real('interest_from_previous_balance').notNull(),
  totalBalance: real('total_balance').notNull(),
  amountPaid: integer('amount_paid').notNull().default(0),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
})

export const transactions = sqliteTable('transactions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  gameId: integer('game_id')
    .notNull()
    .references(() => games.id, { onDelete: 'cascade' }),
  egressAccountId: integer('egress_account_id')
    .notNull()
    .references(() => players.id, { onDelete: 'cascade' }),
  ingressAccountId: integer('ingress_account_id')
    .notNull()
    .references(() => players.id, { onDelete: 'cascade' }),
  transactionName: text('transaction_name').notNull(),
  transactionAmount: integer('transaction_amount').notNull(),
  validFromTurn: integer('valid_from_turn').notNull(),
  validToTurn: integer('valid_to_turn'),
})

export const gamesPlayers = sqliteTable('games_players', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  gameId: integer('game_id')
    .notNull()
    .references(() => games.id, { onDelete: 'cascade' }),
  playerId: integer('player_id')
    .notNull()
    .references(() => players.id, { onDelete: 'cascade' }),
  effectiveDate: text('effective_date')
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
})

export const accounts = sqliteTable('accounts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  gameId: integer('game_id')
    .notNull()
    .references(() => games.id, { onDelete: 'cascade' }),
  playerId: integer('player_id')
    .notNull()
    .references(() => players.id, { onDelete: 'cascade' }),
  balance: integer('balance').notNull().default(0),
  validFromTurn: integer('valid_from_turn').notNull(),
  validToTurn: integer('valid_to_turn')
})
