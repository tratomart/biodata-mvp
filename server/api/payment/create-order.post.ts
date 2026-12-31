import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { requireAuthUser } from '../../utils/auth'

const schema = z.object({
  method: z.enum(['upi', 'card', 'netbanking']).default('upi')
})

export default defineEventHandler(async (event) => {
  const user = requireAuthUser(event)
  const body = await readBody(event)
  const parsed = schema.safeParse(body || {})
  const method = parsed.success ? parsed.data.method : 'upi'

  const config = useRuntimeConfig()
  const amountInr = Number(config.listingPriceInr || 499)
  const amountPaise = amountInr * 100

  const keyId = String(config.razorpayKeyId || '').trim()
  const keySecret = String(config.razorpayKeySecret || '').trim()

  if (keyId && keySecret) {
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
            preferredMethod: method
          }
        }
      }
    )

    return {
      mode: 'razorpay' as const,
      keyId,
      orderId: order.id,
      amountInr,
      amountPaise: order.amount,
      currency: order.currency,
      method
    }
  }

  // Demo checkout mode when Razorpay env keys are not yet configured
  return {
    mode: 'demo' as const,
    orderId: `demo_order_${randomUUID().slice(0, 10)}`,
    amountInr,
    amountPaise,
    currency: 'INR',
    method
  }
})
