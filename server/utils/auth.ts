import type { H3Event } from 'h3'
import { getCookie, setCookie, deleteCookie, createError } from 'h3'
import { randomBytes } from 'node:crypto'
import { getDb } from './db'

const SESSION_COOKIE = 'biodata_session'
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days

export interface AuthUser {
  id: string
  email: string
  language: string
  paid: boolean
  payment_id: string | null
  payment_method: string | null
  paid_at: string | null
}

export function createSession(event: H3Event, userId: string): string {
  const db = getDb()
  const token = randomBytes(32).toString('hex')
  const expiresAt = Date.now() + SESSION_TTL_MS
  const now = new Date().toISOString()

  db.prepare('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
    token,
    userId,
    expiresAt,
    now
  )

  setCookie(event, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000)
  })

  return token
}

export function destroySession(event: H3Event) {
  const token = getCookie(event, SESSION_COOKIE)
  if (token) {
    const db = getDb()
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
  }
  deleteCookie(event, SESSION_COOKIE, { path: '/' })
}

export function getAuthUser(event: H3Event): AuthUser | null {
  const token = getCookie(event, SESSION_COOKIE)
  if (!token) return null

  const db = getDb()
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.language, u.paid, u.payment_id, u.payment_method, u.paid_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as
    | {
        id: string
        email: string
        language: string
        paid: number
        payment_id: string | null
        payment_method: string | null
        paid_at: string | null
        expires_at: number
      }
    | undefined

  if (!row) return null
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
    return null
  }

  return {
    id: row.id,
    email: row.email,
    language: row.language,
    paid: Boolean(row.paid),
    payment_id: row.payment_id,
    payment_method: row.payment_method,
    paid_at: row.paid_at
  }
}

export function requireAuthUser(event: H3Event): AuthUser {
  const user = getAuthUser(event)
  if (!user) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Please verify your email to continue.'
    })
  }
  return user
}
