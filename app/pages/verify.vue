<script setup lang="ts">
useHead({ title: 'Verify your Email — ShaadiPaper' })

const { locale, t } = useI18n()
const { fetchMe } = useAuth()
const router = useRouter()

const email = ref('')
const codeSent = ref(false)
const digits = ref<string[]>(['', '', '', '', '', ''])
const otpRefs = ref<HTMLInputElement[]>([])
const countdown = ref(0)
const sending = ref(false)
const verifying = ref(false)
const errorMsg = ref('')
const demoCode = ref('')

let timer: ReturnType<typeof setInterval> | null = null

const fullCode = computed(() => digits.value.join(''))
const formattedCountdown = computed(() => String(countdown.value).padStart(2, '0'))

function startCountdown(seconds = 30) {
  if (timer) clearInterval(timer)
  countdown.value = seconds
  timer = setInterval(() => {
    if (countdown.value <= 1) {
      countdown.value = 0
      if (timer) clearInterval(timer)
    } else {
      countdown.value--
    }
  }, 1000)
}

onUnmounted(() => {
  if (timer) clearInterval(timer)
})

async function handleSendOtp() {
  errorMsg.value = ''
  const trimmed = email.value.trim()
  if (!trimmed || !trimmed.includes('@')) {
    errorMsg.value = 'Please enter a valid email address.'
    return
  }

  sending.value = true
  try {
    const res = await $fetch<{
      ok: boolean
      resendCooldownSeconds: number
      deliveredVia: 'smtp' | 'demo'
      demoCode?: string
    }>('/api/auth/send-otp', {
      method: 'POST',
      body: { email: trimmed }
    })

    codeSent.value = true
    demoCode.value = res.demoCode || ''
    digits.value = ['', '', '', '', '', '']
    startCountdown(res.resendCooldownSeconds || 30)

    await nextTick()
    otpRefs.value[0]?.focus()
  } catch (err: any) {
    errorMsg.value = err?.data?.statusMessage || err?.statusMessage || 'Could not send code. Please try again.'
  } finally {
    sending.value = false
  }
}

function handleDigitInput(index: number, event: Event) {
  const input = event.target as HTMLInputElement
  const raw = input.value.replace(/\D/g, '')

  if (!raw) {
    digits.value[index] = ''
    return
  }

  if (raw.length > 1) {
    // Handle paste into a single box
    const chars = raw.slice(0, 6).split('')
    for (let i = 0; i < 6; i++) {
      digits.value[i] = chars[i] || ''
    }
    const nextIdx = Math.min(chars.length, 5)
    otpRefs.value[nextIdx]?.focus()
    return
  }

  digits.value[index] = raw
  if (index < 5) {
    otpRefs.value[index + 1]?.focus()
  }
}

function handleDigitKeydown(index: number, event: KeyboardEvent) {
  if (event.key === 'Backspace' && !digits.value[index] && index > 0) {
    digits.value[index - 1] = ''
    otpRefs.value[index - 1]?.focus()
  }
}

function handlePaste(event: ClipboardEvent) {
  const text = event.clipboardData?.getData('text')?.replace(/\D/g, '') || ''
  if (text.length === 6) {
    event.preventDefault()
    digits.value = text.split('')
    otpRefs.value[5]?.focus()
  }
}

function fillDemoCode() {
  if (demoCode.value.length === 6) {
    digits.value = demoCode.value.split('')
  }
}

async function handleVerify() {
  errorMsg.value = ''
  if (fullCode.value.length !== 6) {
    errorMsg.value = 'Please enter all 6 digits.'
    return
  }

  verifying.value = true
  try {
    const res = await $fetch<{ ok: boolean; nextStep: string }>('/api/auth/verify-otp', {
      method: 'POST',
      body: {
        email: email.value.trim(),
        code: fullCode.value,
        language: locale.value
      }
    })
    await fetchMe(true)
    router.push(res.nextStep || '/biodata')
  } catch (err: any) {
    errorMsg.value = err?.data?.statusMessage || err?.statusMessage || 'Verification failed. Please check your code.'
  } finally {
    verifying.value = false
  }
}
</script>

<template>
  <StepHeader :step="1" :total-steps="3" back-to="/" />

  <main class="page-content">
    <h1 class="page-title">{{ t('verifyEmailTitle') }}</h1>
    <p class="page-subtitle">
      {{ codeSent ? t('verifyCodeSentSub') : t('verifyEmailSub') }}
    </p>

    <div v-if="errorMsg" class="banner banner--error" role="alert">
      {{ errorMsg }}
    </div>

    <div v-if="demoCode" class="banner banner--info demo-otp-banner">
      <div>
        <strong>Demo mode (no SMTP configured):</strong> Your 6-digit code is
        <strong class="mono-code">{{ demoCode }}</strong>
      </div>
      <button type="button" class="btn-link" @click="fillDemoCode">Auto-fill</button>
    </div>

    <form @submit.prevent="codeSent ? handleVerify() : handleSendOtp()">
      <div class="field">
        <div class="field__label">
          <label for="verify-email-input">{{ t('yourEmail') }}</label>
          <button
            v-if="codeSent"
            type="button"
            class="btn-link"
            @click="codeSent = false; demoCode = ''; errorMsg = ''"
          >
            {{ t('changeEmail') }}
          </button>
        </div>
        <input
          id="verify-email-input"
          v-model="email"
          type="email"
          class="input"
          placeholder="name@example.com"
          autocomplete="email"
          :disabled="codeSent"
          required
        />
      </div>

      <div v-if="codeSent" class="field">
        <label class="field__label" for="otp-0">{{ t('enterCode') }}</label>
        <div class="otp-grid" @paste="handlePaste">
          <input
            v-for="(_, idx) in 6"
            :id="`otp-${idx}`"
            :key="idx"
            :ref="(el) => { if (el) otpRefs[idx] = el as HTMLInputElement }"
            :value="digits[idx]"
            type="text"
            inputmode="numeric"
            maxlength="6"
            autocomplete="one-time-code"
            class="otp-box"
            :class="{ 'otp-box--filled': Boolean(digits[idx]) }"
            :aria-label="`Digit ${idx + 1}`"
            @input="handleDigitInput(idx, $event)"
            @keydown="handleDigitKeydown(idx, $event)"
          />
        </div>

        <div class="resend-row">
          <span class="resend-timer">
            {{ countdown > 0 ? t('resendIn', { sec: formattedCountdown }) : 'Didn’t receive the code?' }}
          </span>
          <button
            type="button"
            class="btn-link"
            :disabled="countdown > 0 || sending"
            @click="handleSendOtp"
          >
            {{ t('resend') }}
          </button>
        </div>
      </div>

      <p class="footnote">{{ t('emailPrivacyNote') }}</p>

      <div class="footer-actions">
        <button
          v-if="!codeSent"
          id="btn-send-otp"
          type="submit"
          class="btn btn--primary"
          :disabled="sending"
        >
          {{ sending ? t('sending') : t('sendCode') }}
        </button>

        <button
          v-else
          id="btn-verify-otp"
          type="submit"
          class="btn btn--primary"
          :disabled="verifying || fullCode.length !== 6"
        >
          {{ verifying ? t('verifying') : t('verifyAndContinue') }}
        </button>
      </div>
    </form>
  </main>
</template>

<style scoped>
.resend-row {
  margin-top: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.88rem;
}

.resend-timer {
  color: var(--text-secondary);
}

.demo-otp-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.mono-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.14em;
  font-size: 1rem;
  padding: 2px 6px;
  border-radius: 6px;
  background: #ffffff;
  border: 1px solid #bfd9d6;
}
</style>
