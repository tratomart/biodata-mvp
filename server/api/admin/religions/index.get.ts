import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

export default defineEventHandler((event) => {
  requireAdmin(event)
  const db = getDb()

  const religions = db
    .prepare('SELECT id, name, sort_order, is_active FROM religions ORDER BY sort_order ASC, name ASC')
    .all() as Array<{ id: string; name: string; sort_order: number; is_active: number }>

  const castes = db
    .prepare('SELECT id, religion_id, name, is_active FROM castes ORDER BY name ASC')
    .all() as Array<{ id: string; religion_id: string; name: string; is_active: number }>

  const castesMap = new Map<string, Array<{ id: string; name: string; isActive: boolean }>>()
  for (const c of castes) {
    const arr = castesMap.get(c.religion_id) || []
    arr.push({ id: c.id, name: c.name, isActive: Boolean(c.is_active) })
    castesMap.set(c.religion_id, arr)
  }

  return {
    items: religions.map((r) => ({
      id: r.id,
      name: r.name,
      sortOrder: r.sort_order,
      isActive: Boolean(r.is_active),
      castes: castesMap.get(r.id) || []
    }))
  }
})
