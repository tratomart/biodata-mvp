import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

export default defineEventHandler((event) => {
  requireAdmin(event)
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing plan ID' })

  const db = getDb()
  const total = (db.prepare('SELECT COUNT(*) as count FROM plans').get() as { count: number }).count
  if (total <= 1) {
    throw createError({ statusCode: 400, statusMessage: 'Keep at least one plan configured.' })
  }

  db.prepare('DELETE FROM plans WHERE id = ?').run(id)
  return { ok: true }
})
