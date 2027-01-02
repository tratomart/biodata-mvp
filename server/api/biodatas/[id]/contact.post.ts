import { randomUUID } from 'node:crypto'
import { requireAuthUser } from '../../../utils/auth'
import { getDb, getEffectiveDailyContactLimit } from '../../../utils/db'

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
  const dailyLimit = getEffectiveDailyContactLimit(user.id)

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
