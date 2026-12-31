import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

export default defineEventHandler((event) => {
  requireAdmin(event)
  const db = getDb()

  const rows = db
    .prepare('SELECT * FROM plans ORDER BY sort_order ASC, price_inr ASC')
    .all() as Array<Record<string, any>>

  return {
    items: rows.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      description: p.description,
      priceInr: Number(p.price_inr),
      durationDays: Number(p.duration_days),
      dailyContactLimit: Number(p.daily_contact_limit),
      features: (() => {
        try {
          const parsed = JSON.parse(p.features_json || '[]')
          return Array.isArray(parsed) ? parsed.map(String) : []
        } catch {
          return []
        }
      })(),
      isActive: Boolean(p.is_active),
      isDefault: Boolean(p.is_default),
      sortOrder: Number(p.sort_order),
      updatedAt: p.updated_at
    }))
  }
})
