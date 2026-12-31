import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

export default defineEventHandler((event) => {
  requireAdmin(event)
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing religion ID' })

  const db = getDb()
  db.prepare('DELETE FROM religions WHERE id = ?').run(id)
  return { ok: true }
})
