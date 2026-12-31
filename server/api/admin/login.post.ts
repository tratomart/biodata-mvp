import { z } from 'zod'
import { createAdminSession, isDefaultAdminPassword, verifyAdminCredentials } from '../../utils/adminAuth'

const schema = z.object({
  email: z.string().trim().email('Enter a valid admin email'),
  password: z.string().min(1, 'Password is required')
})

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid credentials'
    })
  }

  if (!verifyAdminCredentials(parsed.data.email, parsed.data.password)) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Incorrect admin email or password.'
    })
  }

  createAdminSession(event, parsed.data.email)

  return {
    ok: true,
    email: parsed.data.email.toLowerCase(),
    usingDefaultPassword: isDefaultAdminPassword()
  }
})
