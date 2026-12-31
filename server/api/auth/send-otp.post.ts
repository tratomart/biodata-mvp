import { z } from 'zod'
import { randomInt, randomUUID } from 'node:crypto'
import { getDb } from '../../utils/db'
import { sendOtpEmail } from '../../utils/mailer'

const schema = z.object({
  email: z.string().trim().email('Please enter a valid email address')
})

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = schema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid email address'
    })
  }

  const email = parsed.data.email.toLowerCase()
  const db = getDb()

  // Simple 15-second cooldown per email to prevent spam
  const recent = db
    .prepare('SELECT created_at FROM otp_codes WHERE email = ? ORDER BY created_at DESC LIMIT 1')
    .get(email) as { created_at: string } | undefined

  if (recent) {
    const elapsedSec = (Date.now() - new Date(recent.created_at).getTime()) / 1000
    if (elapsedSec < 10) {
      throw createError({
        statusCode: 429,
        statusMessage: `Please wait ${Math.ceil(10 - elapsedSec)} seconds before requesting another code.`
      })
    }
  }

  // Invalidate previous unused OTPs for this email
  db.prepare('UPDATE otp_codes SET used = 1 WHERE email = ? AND used = 0').run(email)

  const code = String(randomInt(100000, 999999))
  const expiresAt = Date.now() + 10 * 60 * 1000 // 10 minutes
  const now = new Date().toISOString()

  db.prepare(
    'INSERT INTO otp_codes (id, email, code, expires_at, attempts, used, created_at) VALUES (?, ?, ?, ?, 0, 0, ?)'
  ).run(randomUUID(), email, code, expiresAt, now)

  const delivery = await sendOtpEmail(email, code)

  return {
    ok: true,
    email,
    resendCooldownSeconds: 30,
    deliveredVia: delivery.deliveredVia,
    demoCode: delivery.demoCode
  }
})
