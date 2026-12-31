import { randomUUID } from 'node:crypto'
import { requireAuthUser } from '../../../utils/auth'
import { getDb } from '../../../utils/db'

export default defineEventHandler(async (event) => {
  const user = requireAuthUser(event)
  if (!user.paid) {
    throw createError({
      statusCode: 402,
      statusMessage: 'Complete your one-time biodata listing payment to view contacts.'
    })
  }

  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Missing biodata ID' })
  }

  const db = getDb()
  const config = useRuntimeConfig()
  const dailyLimit = Number(config.dailyContactLimit || 15)

  const target = db
    .prepare('SELECT * FROM biodatas WHERE id = ? AND is_active = 1')
    .get(id) as Record<string, any> | undefined

  if (!target) {
    throw createError({ statusCode: 404, statusMessage: 'Biodata not found' })
  }

  // Own biodata: always reveal without counting against daily limit
  if (target.user_id === user.id) {
    return {
      status: 'revealed' as const,
      contact: {
        fullName: `${target.first_name} ${target.surname}`,
        managedBy: target.managed_by,
        phoneCode: target.phone_code,
        phone: target.phone,
        email: target.contact_email
      }
    }
  }

  // Check if profile requires approval first
  if (target.contact_privacy === 'request') {
    const existingReq = db
      .prepare('SELECT * FROM contact_requests WHERE requester_user_id = ? AND target_biodata_id = ?')
      .get(user.id, target.id) as { id: string; status: string } | undefined

    if (!existingReq) {
      const body = await readBody(event).catch(() => ({}))
      const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 280) : ''
      const now = new Date().toISOString()

      db.prepare(
        `INSERT INTO contact_requests (id, requester_user_id, target_biodata_id, status, note, created_at, updated_at)
         VALUES (?, ?, ?, 'pending', ?, ?, ?)`
      ).run(randomUUID(), user.id, target.id, note, now, now)

      return {
        status: 'requested' as const,
        message: 'Contact request sent. You will see their details once they approve.'
      }
    }

    if (existingReq.status === 'pending') {
      return {
        status: 'requested' as const,
        message: 'Your contact request is pending approval.'
      }
    }

    if (existingReq.status === 'declined') {
      return {
        status: 'declined' as const,
        message: 'This member has chosen not to share their contact details.'
      }
    }
  }

  // Enforce daily contact reveal limit (anti-scraping)
  const today = new Date().toISOString().slice(0, 10)
  const alreadyViewedToday = db
    .prepare(
      'SELECT id FROM contact_views WHERE viewer_user_id = ? AND biodata_id = ? AND viewed_date = ?'
    )
    .get(user.id, target.id, today)

  if (!alreadyViewedToday) {
    const usedToday = (
      db
        .prepare('SELECT COUNT(*) as count FROM contact_views WHERE viewer_user_id = ? AND viewed_date = ?')
        .get(user.id, today) as { count: number }
    ).count

    if (usedToday >= dailyLimit) {
      throw createError({
        statusCode: 429,
        statusMessage: `Daily limit of ${dailyLimit} contact views reached to protect member privacy. Please try again tomorrow.`
      })
    }

    db.prepare(
      'INSERT INTO contact_views (id, viewer_user_id, biodata_id, viewed_date, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(randomUUID(), user.id, target.id, today, new Date().toISOString())
  }

  const remaining = Math.max(
    0,
    dailyLimit -
      (
        db
          .prepare('SELECT COUNT(*) as count FROM contact_views WHERE viewer_user_id = ? AND viewed_date = ?')
          .get(user.id, today) as { count: number }
      ).count
  )

  return {
    status: 'revealed' as const,
    remainingToday: remaining,
    contact: {
      fullName: `${target.first_name} ${target.surname}`,
      managedBy: target.managed_by,
      phoneCode: target.phone_code,
      phone: target.phone,
      email: target.contact_email
    }
  }
})
