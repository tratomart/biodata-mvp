import { requireAuthUser } from '../../utils/auth'
import { getDb } from '../../utils/db'
import { calculateAge, getInitials } from '../../../shared/data/catalogs'

export default defineEventHandler((event) => {
  const user = requireAuthUser(event)
  const db = getDb()

  const myBiodata = db.prepare('SELECT id FROM biodatas WHERE user_id = ?').get(user.id) as
    | { id: string }
    | undefined

  const incoming = myBiodata
    ? (db
        .prepare(
          `SELECT r.id, r.status, r.note, r.created_at,
                  b.id as biodata_id, b.first_name, b.surname, b.dob, b.religion, b.caste, b.city, b.state, b.occupation
           FROM contact_requests r
           LEFT JOIN biodatas b ON b.user_id = r.requester_user_id
           WHERE r.target_biodata_id = ?
           ORDER BY r.created_at DESC`
        )
        .all(myBiodata.id) as Record<string, any>[]).map((r) => ({
        id: r.id,
        status: r.status,
        note: r.note,
        createdAt: r.created_at,
        requesterBiodataId: r.biodata_id || null,
        requesterName: r.first_name ? `${r.first_name} ${r.surname}` : 'Verified Member',
        requesterInitials: r.first_name ? getInitials(r.first_name, r.surname) : 'VM',
        requesterSummary: r.first_name
          ? `${calculateAge(r.dob)} yrs · ${r.religion}${r.caste ? ` · ${r.caste}` : ''} · ${r.city}`
          : ''
      }))
    : []

  const outgoing = (
    db
      .prepare(
        `SELECT r.id, r.status, r.created_at,
                b.id as biodata_id, b.first_name, b.surname, b.dob, b.religion, b.caste, b.city, b.state
         FROM contact_requests r
         JOIN biodatas b ON b.id = r.target_biodata_id
         WHERE r.requester_user_id = ?
         ORDER BY r.created_at DESC`
      )
      .all(user.id) as Record<string, any>[]
  ).map((r) => ({
    id: r.id,
    status: r.status,
    createdAt: r.created_at,
    biodataId: r.biodata_id,
    targetName: `${r.first_name} ${r.surname}`,
    targetInitials: getInitials(r.first_name, r.surname),
    targetSummary: `${calculateAge(r.dob)} yrs · ${r.religion}${r.caste ? ` · ${r.caste}` : ''} · ${r.city}`
  }))

  return { incoming, outgoing }
})
