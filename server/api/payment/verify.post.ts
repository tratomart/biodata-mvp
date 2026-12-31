import { z } from 'zod'
import { createHmac } from 'node:crypto'
import { requireAuthUser } from '../../utils/auth'
import { getDb } from '../../utils/db'

const schema = z.object({
  mode: z.enum(['razorpay', 'demo']),
  orderId: z.string().min(1),
  planId: z.string().nullable().optional(),
  method: z.enum(['upi', 'card', 'netbanking']).default('upi'),
  razorpayPaymentId: z.string().optional(),
  razorpaySignature: z.string().optional()
})

export default defineEventHandler(async (event) => {
  const user = requireAuthUser(event)
  const body = await readBody(event)
  const parsed = schema.safeParse(body)

  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid payment payload' })
  }

  const config = useRuntimeConfig()
  const keySecret = String(config.razorpayKeySecret || '').trim()
  let paymentId = `demo_pay_${Date.now()}`

  if (parsed.data.mode === 'razorpay') {
    if (!keySecret || !parsed.data.razorpayPaymentId || !parsed.data.razorpaySignature) {
      throw createError({ statusCode: 400, statusMessage: 'Missing Razorpay verification details' })
    }

    const expected = createHmac('sha256', keySecret)
      .update(`${parsed.data.orderId}|${parsed.data.razorpayPaymentId}`)
      .digest('hex')

    if (expected !== parsed.data.razorpaySignature) {
      throw createError({ statusCode: 400, statusMessage: 'Payment signature verification failed' })
    }

    paymentId = parsed.data.razorpayPaymentId
  } else if (keySecret) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Demo checkout is disabled when live Razorpay keys are configured.'
    })
  }

  const db = getDb()
  const now = new Date().toISOString()

  db.prepare(
    'UPDATE users SET paid = 1, payment_id = ?, payment_method = ?, paid_at = ?, plan_id = ? WHERE id = ?'
  ).run(paymentId, parsed.data.method, now, parsed.data.planId || null, user.id)

  db.prepare('UPDATE biodatas SET is_active = 1, updated_at = ? WHERE user_id = ?').run(now, user.id)

  return {
    ok: true,
    paid: true,
    paymentId,
    planId: parsed.data.planId || null,
    paidAt: now
  }
})
