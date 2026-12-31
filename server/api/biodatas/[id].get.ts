import { getAuthUser } from '../../utils/auth'
import { getDb } from '../../utils/db'
import { calculateAge, getInitials } from '../../../shared/data/catalogs'

export default defineEventHandler((event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Missing biodata ID' })
  }

  const db = getDb()
  const user = getAuthUser(event)

  const b = db
    .prepare(
      `SELECT b.*
       FROM biodatas b
       JOIN users u ON u.id = b.user_id
       WHERE b.id = ? AND (b.is_active = 1 OR b.user_id = ?)`
    )
    .get(id, user?.id || '') as Record<string, any> | undefined

  if (!b) {
    throw createError({ statusCode: 404, statusMessage: 'Biodata not found' })
  }

  const isOwn = Boolean(user && b.user_id === user.id)
  const canViewContacts = Boolean(user?.paid)

  let isSaved = false
  let requestStatus: string | null = null

  if (user) {
    isSaved = Boolean(
      db
        .prepare('SELECT 1 FROM shortlists WHERE user_id = ? AND biodata_id = ?')
        .get(user.id, b.id)
    )
    const req = db
      .prepare('SELECT status FROM contact_requests WHERE requester_user_id = ? AND target_biodata_id = ?')
      .get(user.id, b.id) as { status: string } | undefined
    requestStatus = req?.status || null
  }

  return {
    id: b.id,
    displayName: canViewContacts || isOwn ? `${b.first_name} ${b.surname}` : `${b.first_name} ${b.surname.charAt(0)}.`,
    initials: getInitials(b.first_name, b.surname),
    gender: b.gender,
    age: calculateAge(b.dob),
    maritalStatus: b.marital_status,
    height: b.height,
    managedBy: b.managed_by,
    religion: b.religion,
    caste: b.caste,
    country: b.country,
    state: b.state,
    city: b.city,
    education: b.education,
    occupation: b.occupation,
    incomeDisplay: b.income_display,
    preference: b.preference,
    contactPrivacy: b.contact_privacy as 'direct' | 'request',
    isSaved,
    requestStatus,
    isOwn,
    canViewContacts
  }
})
