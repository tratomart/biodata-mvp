import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { getDb } from '../../utils/db'
import { createSession } from '../../utils/auth'

const schema = z.object({
  email: z.string().trim().email(),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
  language: z.string().trim().min(2).max(10).optional()
})

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = schema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid verification input'
    })
  }

  const email = parsed.data.email.toLowerCase()
  const code = parsed.data.code
  const preferredLang = parsed.data.language || 'en'
  const db = getDb()

  const otp = db
    .prepare('SELECT * FROM otp_codes WHERE email = ? AND used = 0 ORDER BY created_at DESC LIMIT 1')
    .get(email) as
    | { id: string; code: string; expires_at: number; attempts: number }
    | undefined

  if (!otp) {
    throw createError({
      statusCode: 400,
      statusMessage: 'No active code found. Please request a new code.'
    })
  }

  if (otp.expires_at < Date.now()) {
    db.prepare('UPDATE otp_codes SET used = 1 WHERE id = ?').run(otp.id)
    throw createError({
      statusCode: 400,
      statusMessage: 'This code has expired. Please request a new code.'
    })
  }

  if (otp.attempts >= 5) {
    db.prepare('UPDATE otp_codes SET used = 1 WHERE id = ?').run(otp.id)
    throw createError({
      statusCode: 429,
      statusMessage: 'Too many incorrect attempts. Please request a new code.'
    })
  }

  if (otp.code !== code) {
    db.prepare('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?').run(otp.id)
    throw createError({
      statusCode: 400,
      statusMessage: 'Incorrect verification code. Please check and try again.'
    })
  }

  // Mark OTP used
  db.prepare('UPDATE otp_codes SET used = 1 WHERE id = ?').run(otp.id)

  // Find or create user
  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
    | { id: string; email: string; language: string; paid: number }
    | undefined

  if (!user) {
    const userId = randomUUID()
    const now = new Date().toISOString()
    db.prepare('INSERT INTO users (id, email, language, paid, created_at) VALUES (?, ?, ?, 0, ?)').run(
      userId,
      email,
      preferredLang,
      now
    )
    user = { id: userId, email, language: preferredLang, paid: 0 }
  } else if (parsed.data.language) {
    db.prepare('UPDATE users SET language = ? WHERE id = ?').run(preferredLang, user.id)
    user.language = preferredLang
  }

  createSession(event, user.id)

  const existingBiodata = db.prepare('SELECT id FROM biodatas WHERE user_id = ?').get(user.id)

  let nextStep = '/biodata'
  if (existingBiodata && user.paid) {
    nextStep = '/browse'
  } else if (existingBiodata && !user.paid) {
    nextStep = '/payment'
  }

  return {
    ok: true,
    nextStep,
    user: {
      id: user.id,
      email: user.email,
      language: user.language,
      paid: Boolean(user.paid)
    }
  }
})
