import { requireAdmin } from '../../utils/adminAuth'
import { getDb } from '../../utils/db'
import { calculateAge } from '../../../shared/data/catalogs'

export default defineEventHandler((event) => {
  requireAdmin(event)
  const db = getDb()

  const countOf = (sql: string, ...args: any[]) =>
    (db.prepare(sql).get(...args) as { count: number }).count

  const today = new Date().toISOString().slice(0, 10)
  const defaultPlan = db
    .prepare('SELECT price_inr FROM plans WHERE is_default = 1 LIMIT 1')
    .get() as { price_inr: number } | undefined
  const fallbackPrice = defaultPlan?.price_inr ?? Number(useRuntimeConfig().listingPriceInr || 499)

  // Estimated revenue from real (non-demo) paid users using their plan price or fallback
  const paidNonDemoRows = db
    .prepare(
      `SELECT u.id, COALESCE(p.price_inr, ?) as price
       FROM users u
       LEFT JOIN biodatas b ON b.user_id = u.id
       LEFT JOIN plans p ON p.id = u.plan_id
       WHERE u.paid = 1 AND COALESCE(b.is_demo, 0) = 0`
    )
    .all(fallbackPrice) as Array<{ id: string; price: number }>

  const estimatedRevenueInr = paidNonDemoRows.reduce((sum, r) => sum + Number(r.price || 0), 0)

  const byReligion = db
    .prepare(
      `SELECT religion as label, COUNT(*) as count
       FROM biodatas
       GROUP BY religion
       ORDER BY count DESC
       LIMIT 8`
    )
    .all() as Array<{ label: string; count: number }>

  const byGender = db
    .prepare(
      `SELECT gender as label, COUNT(*) as count
       FROM biodatas
       GROUP BY gender
       ORDER BY count DESC`
    )
    .all() as Array<{ label: string; count: number }>

  const byState = db
    .prepare(
      `SELECT state as label, country, COUNT(*) as count
       FROM biodatas
       GROUP BY state, country
       ORDER BY count DESC
       LIMIT 6`
    )
    .all() as Array<{ label: string; country: string; count: number }>

  const recentBiodatas = (
    db
      .prepare(
        `SELECT b.id, b.first_name, b.surname, b.gender, b.dob, b.religion, b.caste,
                b.city, b.state, b.country, b.is_active, b.is_demo, b.created_at,
                u.email, u.paid
         FROM biodatas b
         JOIN users u ON u.id = b.user_id
         ORDER BY b.created_at DESC
         LIMIT 8`
      )
      .all() as Array<Record<string, any>>
  ).map((b) => ({
    id: b.id,
    fullName: `${b.first_name} ${b.surname}`,
    gender: b.gender,
    age: calculateAge(b.dob),
    religion: b.religion,
    caste: b.caste,
    location: `${b.city}, ${b.state}`,
    email: b.email,
    paid: Boolean(b.paid),
    isActive: Boolean(b.is_active),
    isDemo: Boolean(b.is_demo),
    createdAt: b.created_at
  }))

  const recentReports = db
    .prepare(
      `SELECT r.id, r.reason, r.created_at,
              b.id as biodata_id, b.first_name, b.surname, b.city
       FROM reports r
       LEFT JOIN biodatas b ON b.id = r.biodata_id
       ORDER BY r.created_at DESC
       LIMIT 5`
    )
    .all() as Array<Record<string, any>>

  return {
    counts: {
      totalUsers: countOf('SELECT COUNT(*) as count FROM users'),
      paidUsers: countOf('SELECT COUNT(*) as count FROM users WHERE paid = 1'),
      realPaidUsers: paidNonDemoRows.length,
      estimatedRevenueInr,
      activeBiodatas: countOf('SELECT COUNT(*) as count FROM biodatas WHERE is_active = 1'),
      pausedBiodatas: countOf('SELECT COUNT(*) as count FROM biodatas WHERE is_active = 0'),
      totalBiodatas: countOf('SELECT COUNT(*) as count FROM biodatas'),
      contactViewsToday: countOf('SELECT COUNT(*) as count FROM contact_views WHERE viewed_date = ?', today),
      pendingRequests: countOf("SELECT COUNT(*) as count FROM contact_requests WHERE status = 'pending'"),
      reports: countOf('SELECT COUNT(*) as count FROM reports'),
      activePlans: countOf('SELECT COUNT(*) as count FROM plans WHERE is_active = 1'),
      religions: countOf('SELECT COUNT(*) as count FROM religions WHERE is_active = 1'),
      castes: countOf('SELECT COUNT(*) as count FROM castes WHERE is_active = 1'),
      countries: countOf('SELECT COUNT(*) as count FROM countries WHERE is_active = 1'),
      states: countOf('SELECT COUNT(*) as count FROM states WHERE is_active = 1'),
      cities: countOf('SELECT COUNT(*) as count FROM cities WHERE is_active = 1')
    },
    charts: {
      byReligion,
      byGender,
      byState
    },
    recentBiodatas,
    recentReports: recentReports.map((r) => ({
      id: r.id,
      biodataId: r.biodata_id,
      targetName: r.first_name ? `${r.first_name} ${r.surname}` : 'Deleted profile',
      city: r.city || '',
      reason: r.reason,
      createdAt: r.created_at
    }))
  }
})
