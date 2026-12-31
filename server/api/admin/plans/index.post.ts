import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

const schema = z.object({
  name: z.string().trim().min(2, 'Plan name is required').max(80),
  code: z.string().trim().min(2).max(50).optional(),
  description: z.string().trim().max(240).default(''),
  priceInr: z.coerce.number().int().min(0).max(1000000),
  durationDays: z.coerce.number().int().min(0).max(3650).default(0),
  dailyContactLimit: z.coerce.number().int().min(1).max(500).default(15),
  features: z.array(z.string().trim().min(1)).default([]),
  isActive: z.boolean().default(true),
  isDefault: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(999).default(10)
})

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body = await readBody(event)
  const parsed = schema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid plan details'
    })
  }

  const data = parsed.data
  const db = getDb()
  const id = randomUUID()
  const slug =
    (data.code || data.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `plan-${id.slice(0, 6)}`
  const now = new Date().toISOString()

  if (data.isDefault) {
    db.prepare('UPDATE plans SET is_default = 0').run()
  }

  try {
    db.prepare(
      `INSERT INTO plans (
        id, code, name, description, price_inr, duration_days, daily_contact_limit,
        features_json, is_active, is_default, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      slug,
      data.name,
      data.description,
      data.priceInr,
      data.durationDays,
      data.dailyContactLimit,
      JSON.stringify(data.features),
      data.isActive ? 1 : 0,
      data.isDefault ? 1 : 0,
      data.sortOrder,
      now,
      now
    )
  } catch (err: any) {
    throw createError({
      statusCode: 409,
      statusMessage: err?.message?.includes('UNIQUE') ? 'A plan with that code already exists.' : 'Could not create plan.'
    })
  }

  return { ok: true, id }
})
