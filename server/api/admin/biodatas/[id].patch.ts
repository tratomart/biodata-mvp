import { z } from 'zod'
import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

const schema = z.object({
  isActive: z.boolean()
})

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing biodata ID' })

  const body = await readBody(event)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid status' })
  }

  const db = getDb()
  db.prepare('UPDATE biodatas SET is_active = ?, updated_at = ? WHERE id = ?').run(
    parsed.data.isActive ? 1 : 0,
    new Date().toISOString(),
    id
  )
  return { ok: true }
})
