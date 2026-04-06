import { eq } from 'drizzle-orm'
import { db } from '../db'
import { games } from '../db/schema'

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no ambiguous 0/O/1/I

function generate(length = 6): string {
  let code = ''
  for (let i = 0; i < length; i++) {
    code += CHARS[Math.floor(Math.random() * CHARS.length)]
  }
  return code
}

/** Generates a unique room code, retrying on collision. */
export function generateRoomCode(): string {
  let code = generate()
  let attempts = 0
  while (attempts < 10) {
    const existing = db.select({ id: games.id }).from(games).where(eq(games.roomCode, code)).get()
    if (!existing) return code
    code = generate()
    attempts++
  }
  throw new Error('Failed to generate a unique room code — too many retries')
}
