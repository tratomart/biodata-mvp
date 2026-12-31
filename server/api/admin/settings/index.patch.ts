import { z } from 'zod'
import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

const schema = z.object({
  appName: z.string().trim().min(1).max(60),
  supportEmail: z.string().trim().max(120).default(''),
  supportWhatsapp: z.string().trim().max(30).default(''),
  dailyContactLimit: z.coerce.number().int().min(1).max(500),
  defaultLanguage: z.string().trim().min(2).max(10).default('en'),
  announcementBanner: z.string().trim().max(240).default(''),
  maintenanceMode: z.boolean().default(false)
})

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body = await readBody(event)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid settings'
    })
  }

  const db = getDb()
  const now = new Date().toISOString()
  const upsert = db.prepare(
    `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  )

  const entries: Record<string, string> = {
    app_name: parsed.data.appName,
    support_email: parsed.data.supportEmail,
    support_whatsapp: parsed.data.supportWhatsapp,
    daily_contact_limit: String(parsed.data.dailyContactLimit),
    default_language: parsed.data.defaultLanguage,
    announcement_banner: parsed.data.announcementBanner,
    maintenance_mode: parsed.data.maintenanceMode ? 'true' : 'false'
  }

  for (const [k, v] of Object.entries(entries)) {
    upsert.run(k, v, now)
  }

  return { ok: true }
})
