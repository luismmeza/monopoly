import { Hono } from 'hono'
import { accountsRouter } from './accounts'
import { adminRouter } from './admin'
import { gameRouter } from './game'
import { joinGameRouter } from './join-game'
import { loanBalancesRouter } from './loan-balances'
import { loansRouter } from './loans'
import { playersRouter } from './players'
import { transactionsRouter } from './transactions'
import { gamesRouter } from './games'

export const routes = new Hono()

routes.route('/players', playersRouter)
routes.route('/accounts', accountsRouter)
routes.route('/loans', loansRouter)
routes.route('/loan-balances', loanBalancesRouter)
routes.route('/transactions', transactionsRouter)
routes.route('/game', gameRouter)
routes.route('/games', gamesRouter)
routes.route('/admin', adminRouter)
routes.route('/join-game', joinGameRouter)
