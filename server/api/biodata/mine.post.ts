import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { requireAuthUser } from '../../utils/auth'
import { getDb } from '../../utils/db'
import { calculateAge, formatIncomeDisplay, getCountryInfo } from '../../../shared/data/catalogs'

const schema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  surname: z.string().trim().min(1, 'Surname is required').max(60),
  gender: z.enum(['Female', 'Male']),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date of birth'),
  maritalStatus: z.string().trim().min(1).max(40),
  height: z.string().trim().max(40).default(''),
  managedBy: z.string().trim().min(1).max(40).default('Parents'),
  religion: z.string().trim().min(1, 'Religion is required').max(60),
  caste: z.string().trim().max(60).default(''),
  country: z.string().trim().min(1, 'Country is required').max(60),
  state: z.string().trim().min(1, 'State is required').max(60),
  city: z.string().trim().min(1, 'City is required').max(60),
  education: z.string().trim().min(1, 'Education is required').max(100),
  occupation: z.string().trim().min(1, 'Occupation is required').max(100),
  incomeAmount: z.coerce.number().int().min(0).max(1000000000).default(0),
  preference: z.string().trim().max(1000).default(''),
  phoneCode: z.string().trim().min(1).max(10).default('+91'),
  phone: z
    .string()
    .trim()
    .regex(/^[\d\s\-()]{7,18}$/, 'Enter a valid mobile number'),
  contactEmail: z.string().trim().email('Enter a valid contact email'),
  contactPrivacy: z.enum(['direct', 'request']).default('direct')
})

export default defineEventHandler(async (event) => {
  const user = requireAuthUser(event)
  const body = await readBody(event)
  const parsed = schema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Please check all required biodata fields'
    })
  }

  const data = parsed.data
  const age = calculateAge(data.dob)
  if (age < 18 || age > 85) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Age must be between 18 and 85 years.'
    })
  }

  const countryInfo = getCountryInfo(data.country)
  const incomeDisplay = formatIncomeDisplay(data.incomeAmount, data.country)
  const cleanedPhone = data.phone.replace(/[^\d]/g, '')
  const now = new Date().toISOString()

  const db = getDb()
  const existing = db.prepare('SELECT id FROM biodatas WHERE user_id = ?').get(user.id) as
    | { id: string }
    | undefined

  if (existing) {
    db.prepare(
      `UPDATE biodatas SET
        first_name = ?, surname = ?, gender = ?, dob = ?, marital_status = ?, height = ?, managed_by = ?,
        religion = ?, caste = ?, country = ?, state = ?, city = ?, education = ?, occupation = ?,
        income_amount = ?, income_currency = ?, income_display = ?, preference = ?,
        phone_code = ?, phone = ?, contact_email = ?, contact_privacy = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      data.firstName,
      data.surname,
      data.gender,
      data.dob,
      data.maritalStatus,
      data.height,
      data.managedBy,
      data.religion,
      data.caste || 'No Caste Bar',
      data.country,
      data.state,
      data.city,
      data.education,
      data.occupation,
      data.incomeAmount,
      countryInfo.currency,
      incomeDisplay,
      data.preference,
      data.phoneCode,
      cleanedPhone,
      data.contactEmail.toLowerCase(),
      data.contactPrivacy,
      now,
      existing.id
    )

    return {
      ok: true,
      id: existing.id,
      nextStep: user.paid ? '/browse' : '/payment'
    }
  }

  const id = randomUUID()
  db.prepare(
    `INSERT INTO biodatas (
      id, user_id, first_name, surname, gender, dob, marital_status, height, managed_by,
      religion, caste, country, state, city, education, occupation,
      income_amount, income_currency, income_display, preference,
      phone_code, phone, contact_email, contact_privacy, is_active, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?)`
  ).run(
    id,
    user.id,
    data.firstName,
    data.surname,
    data.gender,
    data.dob,
    data.maritalStatus,
    data.height,
    data.managedBy,
    data.religion,
    data.caste || 'No Caste Bar',
    data.country,
    data.state,
    data.city,
    data.education,
    data.occupation,
    data.incomeAmount,
    countryInfo.currency,
    incomeDisplay,
    data.preference,
    data.phoneCode,
    cleanedPhone,
    data.contactEmail.toLowerCase(),
    data.contactPrivacy,
    now,
    now
  )

  return {
    ok: true,
    id,
    nextStep: user.paid ? '/browse' : '/payment'
  }
})
