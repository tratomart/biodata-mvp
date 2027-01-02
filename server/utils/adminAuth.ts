import type { H3Event } from 'h3'
import { createError, deleteCookie, getCookie, setCookie } from 'h3'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { getDb } from './db'

const ADMIN_COOKIE = 'biodata_admin_session'
const ADMIN_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

export function isDefaultAdminPassword(): boolean {
  const config = useRuntimeConfig()
  return String(config.adminPassword || 'admin1234') === 'admin1234'
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  const config = useRuntimeConfig()
  const expectedEmail = String(config.adminEmail || 'admin@shaadipaper.com').trim().toLowerCase()
  const expectedPass = String(config.adminPassword || 'admin1234')

  if (email.trim().toLowerCase() !== expectedEmail) return false

  const a = Buffer.from(password)
  const b = Buffer.from(expectedPass)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export function createAdminSession(event: H3Event, email: string) {
  const db = getDb()
  const token = randomBytes(32).toString('hex')
  const expiresAt = Date.now() + ADMIN_SESSION_TTL_MS
  const now = new Date().toISOString()

  db.prepare(
    'INSERT INTO admin_sessions (token, email, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(token, email.trim().toLowerCase(), expiresAt, now)

  setCookie(event, ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: Math.floor(ADMIN_SESSION_TTL_MS / 1000)
  })
}

export function destroyAdminSession(event: H3Event) {
  const token = getCookie(event, ADMIN_COOKIE)
  if (token) {
    const db = getDb()
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token)
  }
  deleteCookie(event, ADMIN_COOKIE, { path: '/' })
}

export function getAdminSession(event: H3Event): { email: string } | null {
  const token = getCookie(event, ADMIN_COOKIE)
  if (!token) return null

  const db = getDb()
  const row = db
    .prepare('SELECT email, expires_at FROM admin_sessions WHERE token = ?')
    .get(token) as { email: string; expires_at: number } | undefined

  if (!row) return null
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token)
    return null
  }

  return { email: row.email }
}

export function requireAdmin(event: H3Event): { email: string } {
  const session = getAdminSession(event)
  if (!session) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Admin authentication required.'
    })
  }
  return session
}
