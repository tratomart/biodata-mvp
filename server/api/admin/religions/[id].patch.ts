import { z } from 'zod'
import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

const schema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  isActive: z.boolean().optional()
})

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing religion ID' })

  const body = await readBody(event)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid update' })
  }

  const db = getDb()
  const existing = db.prepare('SELECT * FROM religions WHERE id = ?').get(id) as
    | { name: string; is_active: number }
    | undefined
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Religion not found' })

  db.prepare('UPDATE religions SET name = ?, is_active = ? WHERE id = ?').run(
    parsed.data.name ?? existing.name,
    typeof parsed.data.isActive === 'boolean' ? (parsed.data.isActive ? 1 : 0) : existing.is_active,
    id
  )

  return { ok: true }
})
