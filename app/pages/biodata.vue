<script setup lang="ts">
import {
  CASTES_BY_RELIGION,
  COUNTRIES,
  HEIGHTS,
  MANAGED_BY_OPTIONS,
  MARITAL_STATUSES,
  RELIGIONS,
  getCountryInfo
} from '../../shared/data/catalogs'

useHead({ title: 'Your Biodata — ShaadiPaper' })

const { t } = useI18n()
const { me, fetchMe } = useAuth()
const { data: pubConfig } = await usePublicConfig()
const router = useRouter()
const route = useRoute()

await fetchMe(true)

if (!me.value?.authenticated) {
  await navigateTo('/verify')
}

const isEditingExisting = computed(() => Boolean(me.value?.biodata) && route.query.edit === '1')
const existing = me.value?.biodata

const liveCountries = computed(() =>
  pubConfig.value?.countries?.length ? pubConfig.value.countries : COUNTRIES
)
const liveReligions = computed(() =>
  pubConfig.value?.religions?.length
    ? pubConfig.value.religions
    : RELIGIONS.map((r) => ({ id: r, name: r, castes: CASTES_BY_RELIGION[r] || [] }))
)

const form = reactive({
  firstName: existing?.firstName || '',
  surname: existing?.surname || '',
  gender: (existing?.gender || 'Female') as 'Female' | 'Male',
  dob: existing?.dob || '',
  maritalStatus: existing?.maritalStatus || 'Never married',
  height: existing?.height || `5'5" (165 cm)`,
  managedBy: existing?.managedBy || 'Parents',
  religion: existing?.religion || '',
  caste: existing?.caste || '',
  country: existing?.country || liveCountries.value[0]?.name || 'India',
  state: existing?.state || '',
  city: existing?.city || '',
  education: existing?.education || '',
  occupation: existing?.occupation || '',
  incomeAmount: existing?.incomeAmount ? String(existing.incomeAmount) : '',
  preference: existing?.preference || '',
  phoneCode: existing?.phoneCode || liveCountries.value[0]?.dialCode || '+91',
  phone: existing?.phone || '',
  contactEmail: existing?.contactEmail || me.value?.user?.email || '',
  contactPrivacy: (existing?.contactPrivacy || 'direct') as 'direct' | 'request'
})

const selectedCountryInfo = computed(
  () => liveCountries.value.find((c) => c.name === form.country) ?? liveCountries.value[0] ?? getCountryInfo('India')
)
const availableStates = computed(() => Object.keys(selectedCountryInfo.value.states || {}))
const availableCities = computed(() => selectedCountryInfo.value.states?.[form.state] || [])
const suggestedCastes = computed(() => {
  const found = liveReligions.value.find((r) => r.name === form.religion)
  return found?.castes || CASTES_BY_RELIGION[form.religion] || []
})

watch(
  () => form.country,
  (newCountry) => {
    const info = liveCountries.value.find((c) => c.name === newCountry) ?? getCountryInfo(newCountry)
    form.phoneCode = info.dialCode
    if (!Object.keys(info.states || {}).includes(form.state)) {
      form.state = ''
      form.city = ''
    }
  }
)

watch(
  () => form.state,
  (newState) => {
    const cities = selectedCountryInfo.value.states?.[newState] || []
    if (cities.length && !cities.includes(form.city)) {
      form.city = ''
    }
  }
)

const saving = ref(false)
const errorMsg = ref('')

async function handleSave() {
  errorMsg.value = ''
  saving.value = true
  try {
    const res = await $fetch<{ ok: boolean; nextStep: string }>('/api/biodata/mine', {
      method: 'POST',
      body: {
        ...form,
        incomeAmount: Number(String(form.incomeAmount).replace(/[^\d]/g, '')) || 0
      }
    })
    await fetchMe(true)
    if (isEditingExisting.value) {
      router.push('/me')
    } else {
      router.push(res.nextStep || '/payment')
    }
  } catch (err: any) {
    errorMsg.value = err?.data?.statusMessage || err?.statusMessage || 'Please check all required fields.'
    if (import.meta.client) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <StepHeader
    :step="2"
    :total-steps="3"
    :back-to="isEditingExisting ? '/me' : '/verify'"
  />

  <main class="page-content">
    <h1 class="page-title">{{ t('yourBiodataTitle') }}</h1>
    <p class="page-subtitle">{{ t('yourBiodataSub') }}</p>

    <div v-if="errorMsg" class="banner banner--error" role="alert">
      {{ errorMsg }}
    </div>

    <form @submit.prevent="handleSave">
      <div class="section-kicker">{{ t('basicDetails') }}</div>

      <div class="field-row">
        <div class="field">
          <label class="field__label" for="bd-first-name">{{ t('firstName') }}</label>
          <input
            id="bd-first-name"
            v-model="form.firstName"
            type="text"
            class="input"
            placeholder="First name"
            required
          />
        </div>
        <div class="field">
          <label class="field__label" for="bd-surname">{{ t('surname') }}</label>
          <input
            id="bd-surname"
            v-model="form.surname"
            type="text"
            class="input"
            placeholder="Surname"
            required
          />
        </div>
      </div>

      <div class="field">
        <label class="field__label">{{ t('gender') }}</label>
        <div class="segmented" role="radiogroup" aria-label="Gender">
          <button
            id="bd-gender-female"
            type="button"
            class="segmented__btn"
            :class="{ 'segmented__btn--active': form.gender === 'Female' }"
            @click="form.gender = 'Female'"
          >
            {{ t('female') }}
          </button>
          <button
            id="bd-gender-male"
            type="button"
            class="segmented__btn"
            :class="{ 'segmented__btn--active': form.gender === 'Male' }"
            @click="form.gender = 'Male'"
          >
            {{ t('male') }}
          </button>
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label class="field__label" for="bd-dob">{{ t('dob') }}</label>
          <input
            id="bd-dob"
            v-model="form.dob"
            type="date"
            class="input"
            max="2008-12-31"
            min="1945-01-01"
            required
          />
        </div>
        <div class="field">
          <label class="field__label" for="bd-height">
            {{ t('height') }}
            <span class="field__optional">Optional</span>
          </label>
          <select id="bd-height" v-model="form.height" class="select">
            <option value="">Select</option>
            <option v-for="h in HEIGHTS" :key="h" :value="h">{{ h }}</option>
          </select>
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label class="field__label" for="bd-marital">{{ t('maritalStatus') }}</label>
          <select id="bd-marital" v-model="form.maritalStatus" class="select" required>
            <option v-for="m in MARITAL_STATUSES" :key="m" :value="m">{{ m }}</option>
          </select>
        </div>
        <div class="field">
          <label class="field__label" for="bd-managed">{{ t('managedBy') }}</label>
          <select id="bd-managed" v-model="form.managedBy" class="select" required>
            <option v-for="opt in MANAGED_BY_OPTIONS" :key="opt" :value="opt">{{ opt }}</option>
          </select>
        </div>
      </div>

      <div class="field">
        <label class="field__label" for="bd-religion">{{ t('religion') }}</label>
        <select id="bd-religion" v-model="form.religion" class="select" required>
          <option value="" disabled>{{ t('selectReligion') }}</option>
          <option v-for="r in liveReligions" :key="r.name" :value="r.name">{{ r.name }}</option>
        </select>
      </div>

      <div class="field">
        <label class="field__label" for="bd-caste">
          {{ t('caste') }}
          <span class="field__optional">Optional</span>
        </label>
        <input
          id="bd-caste"
          v-model="form.caste"
          type="text"
          class="input"
          list="caste-suggestions"
          :placeholder="t('castePlaceholder')"
        />
        <datalist id="caste-suggestions">
          <option v-for="c in suggestedCastes" :key="c" :value="c" />
        </datalist>
      </div>

      <div class="section-kicker">{{ t('address') }}</div>

      <div class="field-row--3">
        <div class="field">
          <label class="field__label" for="bd-country">{{ t('country') }}</label>
          <select id="bd-country" v-model="form.country" class="select" required>
            <option v-for="c in liveCountries" :key="c.name" :value="c.name">{{ c.name }}</option>
          </select>
        </div>

        <div class="field">
          <label class="field__label" for="bd-state">{{ t('state') }}</label>
          <select id="bd-state" v-model="form.state" class="select" required>
            <option value="" disabled>Select</option>
            <option v-for="s in availableStates" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>

        <div class="field">
          <label class="field__label" for="bd-city">{{ t('city') }}</label>
          <input
            id="bd-city"
            v-model="form.city"
            type="text"
            class="input"
            list="city-suggestions"
            placeholder="City"
            required
          />
          <datalist id="city-suggestions">
            <option v-for="city in availableCities" :key="city" :value="city" />
          </datalist>
        </div>
      </div>

      <div class="section-kicker">{{ t('educationAndWork') }}</div>

      <div class="field">
        <label class="field__label" for="bd-education">{{ t('education') }}</label>
        <input
          id="bd-education"
          v-model="form.education"
          type="text"
          class="input"
          placeholder="e.g. B.Com, M.Sc, B.Tech"
          required
        />
      </div>

      <div class="field">
        <label class="field__label" for="bd-occupation">{{ t('occupation') }}</label>
        <input
          id="bd-occupation"
          v-model="form.occupation"
          type="text"
          class="input"
          placeholder="e.g. Teacher, Engineer, Business"
          required
        />
      </div>

      <div class="field">
        <label class="field__label" for="bd-income">
          {{ t('incomePerYear') }}
          <span class="field__optional">Optional</span>
        </label>
        <div class="input-prefix">
          <span class="input-prefix__tag">{{ selectedCountryInfo.currencySymbol }}</span>
          <input
            id="bd-income"
            v-model="form.incomeAmount"
            type="text"
            inputmode="numeric"
            class="input"
            :placeholder="selectedCountryInfo.currency === 'INR' ? 'e.g. 600000' : 'e.g. 85000'"
          />
        </div>
      </div>

      <div class="section-kicker">{{ t('preference') }}</div>

      <div class="field">
        <label class="field__label" for="bd-preference">
          {{ t('whatLookingFor') }}
          <span class="field__optional">Optional</span>
        </label>
        <textarea
          id="bd-preference"
          v-model="form.preference"
          class="textarea"
          :placeholder="t('preferencePlaceholder')"
        />
      </div>

      <div class="section-kicker">{{ t('contactDetails') }}</div>

      <div class="field">
        <label class="field__label" for="bd-phone">{{ t('mobileNumber') }}</label>
        <div class="input-prefix">
          <span class="input-prefix__tag">{{ form.phoneCode }}</span>
          <input
            id="bd-phone"
            v-model="form.phone"
            type="tel"
            class="input"
            placeholder="98765 43210"
            required
          />
        </div>
      </div>

      <div class="field">
        <label class="field__label" for="bd-email">{{ t('email') }}</label>
        <input
          id="bd-email"
          v-model="form.contactEmail"
          type="email"
          class="input"
          placeholder="name@example.com"
          required
        />
      </div>

      <div class="field">
        <label class="field__label">{{ t('contactPrivacy') }}</label>
        <div class="option-list">
          <button
            type="button"
            class="option-card"
            :class="{ 'option-card--selected': form.contactPrivacy === 'direct' }"
            @click="form.contactPrivacy = 'direct'"
          >
            <span class="radio-dot"><span class="radio-dot__inner" /></span>
            <span class="option-card__body">
              <div class="option-card__title">{{ t('privacyDirect') }}</div>
              <div class="option-card__sub">Protected with daily view limits against bulk scraping</div>
            </span>
          </button>

          <button
            type="button"
            class="option-card"
            :class="{ 'option-card--selected': form.contactPrivacy === 'request' }"
            @click="form.contactPrivacy = 'request'"
          >
            <span class="radio-dot"><span class="radio-dot__inner" /></span>
            <span class="option-card__body">
              <div class="option-card__title">{{ t('privacyRequest') }}</div>
              <div class="option-card__sub">Others send a request; you approve before phone &amp; email are shared</div>
            </span>
          </button>
        </div>
      </div>

      <div class="footer-actions">
        <button id="btn-save-biodata" type="submit" class="btn btn--primary" :disabled="saving">
          {{ saving ? t('saving') : t('saveAndContinue') }}
        </button>
      </div>
    </form>
  </main>
</template>
