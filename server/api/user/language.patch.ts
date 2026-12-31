import { z } from 'zod'
import { requireAuthUser } from '../../utils/auth'
import { getDb } from '../../utils/db'

const schema = z.object({
  language: z.string().trim().min(2).max(10)
})

export default defineEventHandler(async (event) => {
  const user = requireAuthUser(event)
  const body = await readBody(event)
  const parsed = schema.safeParse(body)

  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid language code' })
  }

  const db = getDb()
  db.prepare('UPDATE users SET language = ? WHERE id = ?').run(parsed.data.language, user.id)

  return { ok: true, language: parsed.data.language }
})
