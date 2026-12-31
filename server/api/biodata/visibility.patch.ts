import { z } from 'zod'
import { requireAuthUser } from '../../utils/auth'
import { getDb } from '../../utils/db'

const schema = z.object({
  isActive: z.boolean()
})

export default defineEventHandler(async (event) => {
  const user = requireAuthUser(event)
  const body = await readBody(event)
  const parsed = schema.safeParse(body)

  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid visibility value' })
  }

  const db = getDb()
  db.prepare('UPDATE biodatas SET is_active = ?, updated_at = ? WHERE user_id = ?').run(
    parsed.data.isActive ? 1 : 0,
    new Date().toISOString(),
    user.id
  )

  return { ok: true, isActive: parsed.data.isActive }
})
