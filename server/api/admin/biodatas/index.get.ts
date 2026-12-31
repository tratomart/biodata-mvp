import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'
import { calculateAge } from '../../../../shared/data/catalogs'

export default defineEventHandler((event) => {
  requireAdmin(event)
  const db = getDb()

  const rows = db
    .prepare(
      `SELECT b.*, u.email, u.paid
       FROM biodatas b
       JOIN users u ON u.id = b.user_id
       ORDER BY b.created_at DESC`
    )
    .all() as Array<Record<string, any>>

  const reports = db
    .prepare(
      `SELECT r.id, r.reason, r.created_at,
              b.id as biodata_id, b.first_name, b.surname, b.city
       FROM reports r
       LEFT JOIN biodatas b ON b.id = r.biodata_id
       ORDER BY r.created_at DESC`
    )
    .all() as Array<Record<string, any>>

  return {
    items: rows.map((b) => ({
      id: b.id,
      fullName: `${b.first_name} ${b.surname}`,
      gender: b.gender,
      age: calculateAge(b.dob),
      religion: b.religion,
      caste: b.caste,
      location: `${b.city}, ${b.state}, ${b.country}`,
      occupation: b.occupation,
      incomeDisplay: b.income_display,
      email: b.email,
      phone: `${b.phone_code} ${b.phone}`,
      paid: Boolean(b.paid),
      isActive: Boolean(b.is_active),
      isDemo: Boolean(b.is_demo),
      createdAt: b.created_at
    })),
    reports: reports.map((r) => ({
      id: r.id,
      biodataId: r.biodata_id,
      targetName: r.first_name ? `${r.first_name} ${r.surname}` : 'Deleted profile',
      city: r.city || '',
      reason: r.reason,
      createdAt: r.created_at
    }))
  }
})
