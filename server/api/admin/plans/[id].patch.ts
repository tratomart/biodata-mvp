import { z } from 'zod'
import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(240).optional(),
  priceInr: z.coerce.number().int().min(0).max(1000000).optional(),
  durationDays: z.coerce.number().int().min(0).max(3650).optional(),
  dailyContactLimit: z.coerce.number().int().min(1).max(500).optional(),
  features: z.array(z.string().trim().min(1)).optional(),
  isActive: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional()
})

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing plan ID' })

  const body = await readBody(event)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid plan update'
    })
  }

  const db = getDb()
  const existing = db.prepare('SELECT * FROM plans WHERE id = ?').get(id) as
    | Record<string, any>
    | undefined
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Plan not found' })

  const d = parsed.data
  if (d.isDefault) {
    db.prepare('UPDATE plans SET is_default = 0').run()
  }

  db.prepare(
    `UPDATE plans SET
      name = ?, description = ?, price_inr = ?, duration_days = ?, daily_contact_limit = ?,
      features_json = ?, is_active = ?, is_default = ?, sort_order = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    d.name ?? existing.name,
    d.description ?? existing.description,
    d.priceInr ?? existing.price_inr,
    d.durationDays ?? existing.duration_days,
    d.dailyContactLimit ?? existing.daily_contact_limit,
    d.features ? JSON.stringify(d.features) : existing.features_json,
    typeof d.isActive === 'boolean' ? (d.isActive ? 1 : 0) : existing.is_active,
    typeof d.isDefault === 'boolean' ? (d.isDefault ? 1 : 0) : existing.is_default,
    d.sortOrder ?? existing.sort_order,
    new Date().toISOString(),
    id
  )

  return { ok: true }
})
