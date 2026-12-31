import { z } from 'zod'
import { requireAuthUser } from '../../utils/auth'
import { getDb } from '../../utils/db'

const schema = z.object({
  status: z.enum(['approved', 'declined'])
})

export default defineEventHandler(async (event) => {
  const user = requireAuthUser(event)
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Missing request ID' })
  }

  const body = await readBody(event)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid status' })
  }

  const db = getDb()
  const myBiodata = db.prepare('SELECT id FROM biodatas WHERE user_id = ?').get(user.id) as
    | { id: string }
    | undefined

  if (!myBiodata) {
    throw createError({ statusCode: 403, statusMessage: 'Not authorized' })
  }

  const req = db
    .prepare('SELECT id FROM contact_requests WHERE id = ? AND target_biodata_id = ?')
    .get(id, myBiodata.id)

  if (!req) {
    throw createError({ statusCode: 404, statusMessage: 'Contact request not found' })
  }

  db.prepare('UPDATE contact_requests SET status = ?, updated_at = ? WHERE id = ?').run(
    parsed.data.status,
    new Date().toISOString(),
    id
  )

  return { ok: true, status: parsed.data.status }
})
