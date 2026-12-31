import { getQuery } from 'h3'
import { getAuthUser } from '../../utils/auth'
import { getDb } from '../../utils/db'
import { calculateAge, getInitials } from '../../../shared/data/catalogs'

export default defineEventHandler((event) => {
  const db = getDb()
  const user = getAuthUser(event)
  const q = getQuery(event)

  const gender = String(q.gender || '').trim()
  const religion = String(q.religion || '').trim()
  const caste = String(q.caste || '').trim()
  const country = String(q.country || '').trim()
  const state = String(q.state || '').trim()
  const city = String(q.city || '').trim()
  const maritalStatus = String(q.maritalStatus || '').trim()
  const search = String(q.search || '').trim().toLowerCase()
  const minAge = Number(q.minAge || 0)
  const maxAge = Number(q.maxAge || 0)
  const savedOnly = String(q.savedOnly || '') === 'true'

  const conditions = ['b.is_active = 1', 'u.paid = 1']
  const params: (string | number)[] = []

  if (gender) {
    conditions.push('b.gender = ?')
    params.push(gender)
  }
  if (religion) {
    conditions.push('b.religion = ?')
    params.push(religion)
  }
  if (caste) {
    conditions.push('LOWER(b.caste) = LOWER(?)')
    params.push(caste)
  }
  if (country) {
    conditions.push('b.country = ?')
    params.push(country)
  }
  if (state) {
    conditions.push('b.state = ?')
    params.push(state)
  }
  if (city) {
    conditions.push('b.city = ?')
    params.push(city)
  }
  if (maritalStatus) {
    conditions.push('b.marital_status = ?')
    params.push(maritalStatus)
  }

  const sql = `
    SELECT b.*
    FROM biodatas b
    JOIN users u ON u.id = b.user_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY b.updated_at DESC
  `

  const rows = db.prepare(sql).all(...params) as Record<string, any>[]

  // Gather shortlist and contact request states if logged in
  const savedSet = new Set<string>()
  const requestMap = new Map<string, string>()

  if (user) {
    const savedRows = db
      .prepare('SELECT biodata_id FROM shortlists WHERE user_id = ?')
      .all(user.id) as { biodata_id: string }[]
    for (const r of savedRows) savedSet.add(r.biodata_id)

    const reqRows = db
      .prepare('SELECT target_biodata_id, status FROM contact_requests WHERE requester_user_id = ?')
      .all(user.id) as { target_biodata_id: string; status: string }[]
    for (const r of reqRows) requestMap.set(r.target_biodata_id, r.status)
  }

  const canViewContacts = Boolean(user?.paid)

  const items = rows
    .map((b) => {
      const age = calculateAge(b.dob)
      const isOwn = Boolean(user && b.user_id === user.id)
      // For unpaid preview visitors, mask surname to preserve privacy until activated
      const displayName = canViewContacts || isOwn
        ? `${b.first_name} ${b.surname}`
        : `${b.first_name} ${b.surname.charAt(0)}.`

      return {
        id: b.id,
        firstName: b.first_name,
        displayName,
        initials: getInitials(b.first_name, b.surname),
        gender: b.gender,
        age,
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
        isSaved: savedSet.has(b.id),
        requestStatus: requestMap.get(b.id) || null,
        isOwn
      }
    })
    .filter((item) => {
      if (minAge > 0 && item.age < minAge) return false
      if (maxAge > 0 && item.age > maxAge) return false
      if (savedOnly && !item.isSaved) return false
      if (search) {
        const hay = `${item.displayName} ${item.city} ${item.state} ${item.education} ${item.occupation} ${item.caste} ${item.religion}`.toLowerCase()
        if (!hay.includes(search)) return false
      }
      return true
    })

  // Build dynamic filter facets from all active paid biodatas
  const allActive = db
    .prepare(
      `SELECT DISTINCT b.religion, b.caste, b.country, b.state, b.city
       FROM biodatas b
       JOIN users u ON u.id = b.user_id
       WHERE b.is_active = 1 AND u.paid = 1`
    )
    .all() as { religion: string; caste: string; country: string; state: string; city: string }[]

  const uniqueSorted = (vals: string[]) =>
    Array.from(new Set(vals.filter(Boolean))).sort((a, b) => a.localeCompare(b))

  const facets = {
    religions: uniqueSorted(allActive.map((r) => r.religion)),
    castes: uniqueSorted(
      allActive.filter((r) => !religion || r.religion === religion).map((r) => r.caste)
    ),
    countries: uniqueSorted(allActive.map((r) => r.country)),
    states: uniqueSorted(
      allActive.filter((r) => !country || r.country === country).map((r) => r.state)
    ),
    cities: uniqueSorted(
      allActive
        .filter((r) => (!country || r.country === country) && (!state || r.state === state))
        .map((r) => r.city)
    )
  }

  return {
    items,
    total: items.length,
    totalDirectoryCount: rows.length,
    canViewContacts,
    facets
  }
})
