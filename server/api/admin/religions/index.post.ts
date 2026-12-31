import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

const schema = z.object({
  name: z.string().trim().min(2, 'Religion name is required').max(60)
})

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body = await readBody(event)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid religion name'
    })
  }

  const db = getDb()
  const maxOrder = (
    db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM religions').get() as { m: number }
  ).m
  const id = randomUUID()

  try {
    db.prepare('INSERT INTO religions (id, name, sort_order, is_active) VALUES (?, ?, ?, 1)').run(
      id,
      parsed.data.name,
      maxOrder + 1
    )
  } catch {
    throw createError({ statusCode: 409, statusMessage: 'This religion already exists.' })
  }

  return { ok: true, id }
})
