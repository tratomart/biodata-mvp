<script setup lang="ts">
useHead({ title: 'Pay to Add Your Biodata — ShaadiPaper' })

const { t } = useI18n()
const { me, fetchMe } = useAuth()
const { data: pubConfig } = await usePublicConfig()
const config = useRuntimeConfig()
const router = useRouter()

await fetchMe(true)

if (!me.value?.authenticated) {
  await navigateTo('/verify')
} else if (me.value.user?.paid) {
  await navigateTo('/browse')
}

const activePlans = computed(() => pubConfig.value?.plans || [])
const defaultPlan = computed(
  () => activePlans.value.find((p) => p.isDefault) || activePlans.value[0] || null
)

const selectedPlanId = ref(defaultPlan.value?.id || '')
watch(defaultPlan, (val) => {
  if (!selectedPlanId.value && val) selectedPlanId.value = val.id
})

const selectedPlan = computed(
  () => activePlans.value.find((p) => p.id === selectedPlanId.value) || defaultPlan.value
)

const price = computed(() => selectedPlan.value?.priceInr ?? config.public.listingPriceInr ?? 499)
const method = ref<'upi' | 'card' | 'netbanking'>('upi')
const processing = ref(false)
const errorMsg = ref('')

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false)
    if ((window as any).Razorpay) return resolve(true)
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

async function handlePay() {
  errorMsg.value = ''
  processing.value = true

  try {
    const order = await $fetch<{
      mode: 'razorpay' | 'demo'
      keyId?: string
      orderId: string
      planId: string | null
      planName: string
      amountInr: number
      amountPaise: number
      currency: string
      method: 'upi' | 'card' | 'netbanking'
    }>('/api/payment/create-order', {
      method: 'POST',
      body: {
        method: method.value,
        planId: selectedPlan.value?.id || undefined
      }
    })

    if (order.mode === 'razorpay' && order.keyId) {
      const loaded = await loadRazorpayScript()
      if (!loaded) {
        throw new Error('Could not load Razorpay checkout. Please check your connection.')
      }

      const RazorpayCtor = (window as any).Razorpay
      const rzp = new RazorpayCtor({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: pubConfig.value?.settings.appName || 'ShaadiPaper',
        description: order.planName || 'Biodata Listing',
        order_id: order.orderId,
        prefill: {
          name: me.value?.biodata ? `${me.value.biodata.firstName} ${me.value.biodata.surname}` : '',
          email: me.value?.user?.email || '',
          contact: me.value?.biodata ? `${me.value.biodata.phoneCode}${me.value.biodata.phone}` : ''
        },
        theme: { color: '#0F5C5C' },
        handler: async (response: {
          razorpay_payment_id: string
          razorpay_order_id: string
          razorpay_signature: string
        }) => {
          await $fetch('/api/payment/verify', {
            method: 'POST',
            body: {
              mode: 'razorpay',
              orderId: response.razorpay_order_id,
              planId: order.planId,
              method: method.value,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature
            }
          })
          await fetchMe(true)
          router.push('/browse?welcome=1')
        },
        modal: {
          ondismiss: () => {
            processing.value = false
          }
        }
      })
      rzp.open()
      return
    }

    await $fetch('/api/payment/verify', {
      method: 'POST',
      body: {
        mode: 'demo',
        orderId: order.orderId,
        planId: order.planId,
        method: method.value
      }
    })
    await fetchMe(true)
    router.push('/browse?welcome=1')
  } catch (err: any) {
    errorMsg.value = err?.data?.statusMessage || err?.message || 'Payment could not be completed.'
    processing.value = false
  }
}
</script>

<template>
  <StepHeader :step="3" :total-steps="3" back-to="/biodata" />

  <main class="page-content">
    <h1 class="page-title">{{ t('payTitle') }}</h1>
    <p class="page-subtitle">{{ selectedPlan?.description || t('paySub') }}</p>

    <div v-if="errorMsg" class="banner banner--error" role="alert">
      {{ errorMsg }}
    </div>

    <div v-if="!config.public.razorpayEnabled" class="banner banner--info">
      <strong>Demo Checkout active:</strong> No Razorpay keys are configured yet. Clicking Pay completes an instant test activation.
    </div>

    <!-- Multi-plan selector when admin enables 2+ plans -->
    <div v-if="activePlans.length > 1" class="field">
      <div class="field__label">Choose a plan</div>
      <div class="option-list">
        <button
          v-for="plan in activePlans"
          :key="plan.id"
          type="button"
          class="option-card"
          :class="{ 'option-card--selected': selectedPlan?.id === plan.id }"
          @click="selectedPlanId = plan.id"
        >
          <span class="radio-dot"><span class="radio-dot__inner" /></span>
          <span class="option-card__body">
            <div class="option-card__title">{{ plan.name }}</div>
            <div class="option-card__sub">
              {{ plan.durationDays === 0 ? 'One-time' : `${plan.durationDays} days` }} · {{ plan.dailyContactLimit }} contact views/day
            </div>
          </span>
          <span class="option-card__right" style="color: var(--brand-primary); font-weight: 800; font-size: 1rem;">
            ₹ {{ plan.priceInr }}
          </span>
        </button>
      </div>
    </div>

    <section class="pricing-box">
      <div class="pricing-box__header">
        <span class="pricing-box__title">{{ selectedPlan?.name || t('biodataListing') }}</span>
        <span class="pricing-box__price">₹ {{ price }}</span>
      </div>

      <ul class="checklist">
        <li v-for="feat in (selectedPlan?.features?.length ? selectedPlan.features : [t('benefitVisible'), t('benefitBrowse'), t('benefitEdit')])" :key="feat">
          <svg class="checklist__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>{{ feat }}</span>
        </li>
      </ul>
    </section>

    <div class="field">
      <div class="field__label">{{ t('payWith') }}</div>
      <div class="option-list" role="radiogroup" aria-label="Payment method">
        <button
          id="pay-method-upi"
          type="button"
          class="option-card"
          :class="{ 'option-card--selected': method === 'upi' }"
          @click="method = 'upi'"
        >
          <span class="radio-dot"><span class="radio-dot__inner" /></span>
          <span class="option-card__body">
            <div class="option-card__title">{{ t('upi') }}</div>
          </span>
          <span class="option-card__right">{{ t('upiSub') }}</span>
        </button>

        <button
          id="pay-method-card"
          type="button"
          class="option-card"
          :class="{ 'option-card--selected': method === 'card' }"
          @click="method = 'card'"
        >
          <span class="radio-dot"><span class="radio-dot__inner" /></span>
          <span class="option-card__body">
            <div class="option-card__title">{{ t('card') }}</div>
          </span>
        </button>

        <button
          id="pay-method-netbanking"
          type="button"
          class="option-card"
          :class="{ 'option-card--selected': method === 'netbanking' }"
          @click="method = 'netbanking'"
        >
          <span class="radio-dot"><span class="radio-dot__inner" /></span>
          <span class="option-card__body">
            <div class="option-card__title">{{ t('netbanking') }}</div>
          </span>
        </button>
      </div>
    </div>

    <div class="total-row">
      <span>{{ t('total') }}</span>
      <strong>₹ {{ price }}</strong>
    </div>

    <div class="footer-actions">
      <button
        id="btn-complete-payment"
        type="button"
        class="btn btn--primary"
        :disabled="processing"
        @click="handlePay"
      >
        {{ processing ? t('processing') : t('payNow', { price }) }}
      </button>

      <div class="preview-link-wrap">
        <NuxtLink to="/browse" class="preview-link">
          {{ t('previewBeforePaying') }} →
        </NuxtLink>
      </div>
    </div>
  </main>
</template>

<style scoped>
.total-row {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 1.05rem;
}

.total-row span {
  font-weight: 600;
  color: var(--text-secondary);
}

.total-row strong {
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--text-primary);
}

.preview-link-wrap {
  text-align: center;
  margin-top: 14px;
}

.preview-link {
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--brand-primary);
}
</style>
