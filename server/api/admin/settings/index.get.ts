import { requireAdmin } from '../../../utils/adminAuth'
import { getSettingsMap } from '../../../utils/db'

export default defineEventHandler((event) => {
  requireAdmin(event)
  const settings = getSettingsMap()
  return {
    appName: settings.app_name || 'ShaadiPaper',
    supportEmail: settings.support_email || '',
    supportWhatsapp: settings.support_whatsapp || '',
    dailyContactLimit: Number(settings.daily_contact_limit || 15),
    defaultLanguage: settings.default_language || 'en',
    announcementBanner: settings.announcement_banner || '',
    maintenanceMode: settings.maintenance_mode === 'true'
  }
})
