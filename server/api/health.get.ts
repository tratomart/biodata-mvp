import { getDb } from '../utils/db'

export default defineEventHandler(() => {
  const db = getDb()
  const row = db.prepare('SELECT COUNT(*) as count FROM biodatas WHERE is_active = 1').get() as {
    count: number
  }
  return {
    status: 'ok',
    activeBiodatas: row.count,
    timestamp: new Date().toISOString()
  }
})
