import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { requireAuthUser } from '../../utils/auth'
import { getDb } from '../../utils/db'

const schema = z.object({
  method: z.enum(['upi', 'card', 'netbanking']).default('upi'),
  planId: z.string().trim().optional()
})

export default defineEventHandler(async (event) => {
  const user = requireAuthUser(event)
  const body = await readBody(event)
  const parsed = schema.safeParse(body || {})
  const method = parsed.success ? parsed.data.method : 'upi'
  const requestedPlanId = parsed.success ? parsed.data.planId : undefined

  const db = getDb()
  const config = useRuntimeConfig()

  let plan = requestedPlanId
    ? (db.prepare('SELECT * FROM plans WHERE id = ? AND is_active = 1').get(requestedPlanId) as
        | Record<string, any>
        | undefined)
    : undefined

  if (!plan) {
    plan = db
      .prepare('SELECT * FROM plans WHERE is_active = 1 ORDER BY is_default DESC, sort_order ASC LIMIT 1')
      .get() as Record<string, any> | undefined
  }

  const amountInr = plan ? Number(plan.price_inr) : Number(config.listingPriceInr || 499)
  const amountPaise = amountInr * 100

  const keyId = String(config.razorpayKeyId || '').trim()
  const keySecret = String(config.razorpayKeySecret || '').trim()

  if (keyId && keySecret && amountPaise > 0) {
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64')
    const order = await $fetch<{ id: string; amount: number; currency: string }>(
      'https://api.razorpay.com/v1/orders',
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json'
        },
        body: {
          amount: amountPaise,
          currency: 'INR',
          receipt: `bd_${user.id.slice(0, 8)}_${Date.now()}`,
          notes: {
            userId: user.id,
            email: user.email,
            planId: plan?.id || '',
            preferredMethod: method
          }
        }
      }
    )

    return {
      mode: 'razorpay' as const,
      keyId,
      orderId: order.id,
      planId: plan?.id || null,
      planName: plan?.name || 'Biodata Listing',
      amountInr,
      amountPaise: order.amount,
      currency: order.currency,
      method
    }
  }

  return {
    mode: 'demo' as const,
    orderId: `demo_order_${randomUUID().slice(0, 10)}`,
    planId: plan?.id || null,
    planName: plan?.name || 'Biodata Listing',
    amountInr,
    amountPaise,
    currency: 'INR',
    method
  }
})
