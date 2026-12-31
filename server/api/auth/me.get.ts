import { getAuthUser } from '../../utils/auth'
import { getDb, getEffectiveDailyContactLimit } from '../../utils/db'
import { calculateAge, getInitials } from '../../../shared/data/catalogs'

export default defineEventHandler((event) => {
  const db = getDb()
  const totalActive = (
    db.prepare('SELECT COUNT(*) as count FROM biodatas WHERE is_active = 1').get() as { count: number }
  ).count

  const user = getAuthUser(event)
  if (!user) {
    return {
      authenticated: false,
      user: null,
      biodata: null,
      stats: {
        totalActive,
        dailyViewsUsed: 0,
        dailyViewsLimit: getEffectiveDailyContactLimit(),
        pendingIncomingRequests: 0
      }
    }
  }

  const biodata = db
    .prepare('SELECT * FROM biodatas WHERE user_id = ?')
    .get(user.id) as Record<string, any> | undefined

  const today = new Date().toISOString().slice(0, 10)
  const dailyViewsUsed = (
    db
      .prepare('SELECT COUNT(*) as count FROM contact_views WHERE viewer_user_id = ? AND viewed_date = ?')
      .get(user.id, today) as { count: number }
  ).count
  const dailyViewsLimit = getEffectiveDailyContactLimit(user.id)

  let pendingIncomingRequests = 0
  if (biodata) {
    pendingIncomingRequests = (
      db
        .prepare("SELECT COUNT(*) as count FROM contact_requests WHERE target_biodata_id = ? AND status = 'pending'")
        .get(biodata.id) as { count: number }
    ).count
  }

  return {
    authenticated: true,
    user,
    biodata: biodata
      ? {
          id: biodata.id,
          firstName: biodata.first_name,
          surname: biodata.surname,
          initials: getInitials(biodata.first_name, biodata.surname),
          gender: biodata.gender,
          dob: biodata.dob,
          age: calculateAge(biodata.dob),
          maritalStatus: biodata.marital_status,
          height: biodata.height,
          managedBy: biodata.managed_by,
          religion: biodata.religion,
          caste: biodata.caste,
          country: biodata.country,
          state: biodata.state,
          city: biodata.city,
          education: biodata.education,
          occupation: biodata.occupation,
          incomeAmount: biodata.income_amount,
          incomeCurrency: biodata.income_currency,
          incomeDisplay: biodata.income_display,
          preference: biodata.preference,
          phoneCode: biodata.phone_code,
          phone: biodata.phone,
          contactEmail: biodata.contact_email,
          contactPrivacy: biodata.contact_privacy,
          isActive: Boolean(biodata.is_active),
          updatedAt: biodata.updated_at
        }
      : null,
    stats: {
      totalActive,
      dailyViewsUsed,
      dailyViewsLimit,
      pendingIncomingRequests
    }
  }
})
