import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

const schema = z.object({
  stateId: z.string().min(1),
  names: z.string().trim().min(1, 'Enter one or more city names (comma-separated)')
})

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body = await readBody(event)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid city input'
    })
  }

  const db = getDb()
  const exists = db.prepare('SELECT id FROM states WHERE id = ?').get(parsed.data.stateId)
  if (!exists) throw createError({ statusCode: 404, statusMessage: 'State not found' })

  const items = parsed.data.names
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 60)

  const insert = db.prepare(
    'INSERT OR IGNORE INTO cities (id, state_id, name, is_active) VALUES (?, ?, ?, 1)'
  )
  let added = 0
  for (const name of items) {
    const res = insert.run(randomUUID(), parsed.data.stateId, name)
    if (res.changes > 0) added++
  }

  return { ok: true, added }
})
