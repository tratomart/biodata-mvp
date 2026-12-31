import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

const schema = z.object({
  name: z.string().trim().min(2, 'Country name is required').max(60),
  dialCode: z.string().trim().min(1).max(10).default('+91'),
  currency: z.string().trim().min(2).max(10).default('INR'),
  currencySymbol: z.string().trim().min(1).max(10).default('₹')
})

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body = await readBody(event)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid country details'
    })
  }

  const db = getDb()
  const maxOrder = (
    db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM countries').get() as { m: number }
  ).m
  const id = randomUUID()

  try {
    db.prepare(
      'INSERT INTO countries (id, name, dial_code, currency, currency_symbol, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)'
    ).run(
      id,
      parsed.data.name,
      parsed.data.dialCode,
      parsed.data.currency.toUpperCase(),
      parsed.data.currencySymbol,
      maxOrder + 1
    )
  } catch {
    throw createError({ statusCode: 409, statusMessage: 'Country already exists.' })
  }

  return { ok: true, id }
})
