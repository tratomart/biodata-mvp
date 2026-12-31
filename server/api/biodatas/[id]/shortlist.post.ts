import { requireAuthUser } from '../../../utils/auth'
import { getDb } from '../../../utils/db'

export default defineEventHandler((event) => {
  const user = requireAuthUser(event)
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Missing biodata ID' })
  }

  const db = getDb()
  const exists = db.prepare('SELECT 1 FROM biodatas WHERE id = ?').get(id)
  if (!exists) {
    throw createError({ statusCode: 404, statusMessage: 'Biodata not found' })
  }

  const saved = db
    .prepare('SELECT 1 FROM shortlists WHERE user_id = ? AND biodata_id = ?')
    .get(user.id, id)

  if (saved) {
    db.prepare('DELETE FROM shortlists WHERE user_id = ? AND biodata_id = ?').run(user.id, id)
    return { ok: true, isSaved: false }
  }

  db.prepare('INSERT INTO shortlists (user_id, biodata_id, created_at) VALUES (?, ?, ?)').run(
    user.id,
    id,
    new Date().toISOString()
  )
  return { ok: true, isSaved: true }
})
