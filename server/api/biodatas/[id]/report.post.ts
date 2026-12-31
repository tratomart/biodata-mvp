import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { requireAuthUser } from '../../../utils/auth'
import { getDb } from '../../../utils/db'

const schema = z.object({
  reason: z.string().trim().min(3, 'Please provide a brief reason').max(500)
})

export default defineEventHandler(async (event) => {
  const user = requireAuthUser(event)
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Missing biodata ID' })
  }

  const body = await readBody(event)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Please enter a reason'
    })
  }

  const db = getDb()
  db.prepare(
    'INSERT INTO reports (id, reporter_user_id, biodata_id, reason, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(randomUUID(), user.id, id, parsed.data.reason, new Date().toISOString())

  return { ok: true }
})
