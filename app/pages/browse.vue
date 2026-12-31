<script setup lang="ts">
useHead({ title: 'Browse biodata — BioData' })

const { t } = useI18n()
const { me, fetchMe } = useAuth()
const route = useRoute()
const router = useRouter()

await fetchMe(true)

interface BiodataCard {
  id: string
  firstName: string
  displayName: string
  initials: string
  gender: 'Female' | 'Male'
  age: number
  maritalStatus: string
  height: string
  managedBy: string
  religion: string
  caste: string
  country: string
  state: string
  city: string
  education: string
  occupation: string
  incomeDisplay: string
  preference: string
  contactPrivacy: 'direct' | 'request'
  isSaved: boolean
  requestStatus: string | null
  isOwn: boolean
}

interface BrowseResponse {
  items: BiodataCard[]
  total: number
  totalDirectoryCount: number
  canViewContacts: boolean
  facets: {
    religions: string[]
    castes: string[]
    countries: string[]
    states: string[]
    cities: string[]
  }
}

const filters = reactive({
  gender: String(route.query.gender || ''),
  ageRange: String(route.query.ageRange || ''),
  religion: String(route.query.religion || ''),
  caste: String(route.query.caste || ''),
  country: String(route.query.country || ''),
  state: String(route.query.state || ''),
  city: String(route.query.city || ''),
  search: String(route.query.search || '')
})

const ageRanges = [
  { label: '21–25 yrs', min: 21, max: 25 },
  { label: '25–28 yrs', min: 25, max: 28 },
  { label: '28–32 yrs', min: 28, max: 32 },
  { label: '32–38 yrs', min: 32, max: 38 },
  { label: '38+ yrs', min: 38, max: 85 }
]

const hasActiveFilters = computed(() =>
  Boolean(
    filters.gender ||
      filters.ageRange ||
      filters.religion ||
      filters.caste ||
      filters.country ||
      filters.state ||
      filters.city ||
      filters.search.trim()
  )
)

const queryParams = computed(() => {
  const selectedRange = ageRanges.find((r) => r.label === filters.ageRange)
  return {
    gender: filters.gender || undefined,
    religion: filters.religion || undefined,
    caste: filters.caste || undefined,
    country: filters.country || undefined,
    state: filters.state || undefined,
    city: filters.city || undefined,
    search: filters.search.trim() || undefined,
    minAge: selectedRange?.min || undefined,
    maxAge: selectedRange?.max || undefined
  }
})

const { data, pending, refresh } = await useFetch<BrowseResponse>('/api/biodatas', {
  query: queryParams,
  watch: [queryParams]
})

watch(
  () => filters.religion,
  () => {
    filters.caste = ''
  }
)

watch(
  () => filters.country,
  () => {
    filters.state = ''
    filters.city = ''
  }
)

watch(
  () => filters.state,
  () => {
    filters.city = ''
  }
)

function clearFilters() {
  filters.gender = ''
  filters.ageRange = ''
  filters.religion = ''
  filters.caste = ''
  filters.country = ''
  filters.state = ''
  filters.city = ''
  filters.search = ''
}

// Modals state
const detailProfile = ref<BiodataCard | null>(null)
const contactModal = ref<{
  open: boolean
  loading: boolean
  profile: BiodataCard | null
  status: 'revealed' | 'requested' | 'declined' | 'error' | null
  message: string
  remainingToday?: number
  contact?: {
    fullName: string
    managedBy: string
    phoneCode: string
    phone: string
    email: string
  }
}>({
  open: false,
  loading: false,
  profile: null,
  status: null,
  message: ''
})

const reportOpen = ref(false)
const reportReason = ref('')
const reportFeedback = ref('')
const copyFeedback = ref('')
const welcomeBanner = ref(route.query.welcome === '1')

async function toggleShortlist(profile: BiodataCard) {
  if (!me.value?.authenticated) {
    return router.push('/verify')
  }
  try {
    const res = await $fetch<{ isSaved: boolean }>(`/api/biodatas/${profile.id}/shortlist`, {
      method: 'POST'
    })
    profile.isSaved = res.isSaved
  } catch {
    // ignore
  }
}

async function openContact(profile: BiodataCard) {
  if (!me.value?.authenticated) {
    return router.push('/verify')
  }
  if (!me.value.user?.paid) {
    return router.push(me.value.biodata ? '/payment' : '/biodata')
  }

  contactModal.value = {
    open: true,
    loading: true,
    profile,
    status: null,
    message: ''
  }

  try {
    const res = await $fetch<any>(`/api/biodatas/${profile.id}/contact`, {
      method: 'POST',
      body: {}
    })

    contactModal.value.status = res.status
    contactModal.value.message = res.message || ''
    contactModal.value.contact = res.contact
    contactModal.value.remainingToday = res.remainingToday

    if (res.status === 'requested') {
      profile.requestStatus = 'pending'
    }
    await fetchMe(true)
  } catch (err: any) {
    contactModal.value.status = 'error'
    contactModal.value.message =
      err?.data?.statusMessage || err?.statusMessage || 'Unable to fetch contact right now.'
  } finally {
    contactModal.value.loading = false
  }
}

function getContactButtonLabel(profile: BiodataCard) {
  if (profile.isOwn) return 'Your biodata'
  if (profile.contactPrivacy === 'request') {
    if (profile.requestStatus === 'approved') return t('viewContact')
    if (profile.requestStatus === 'pending') return t('requestPending')
    return t('requestContact')
  }
  return t('viewContact')
}

async function shareBiodata(profile: BiodataCard) {
  const summary = [
    `BioData Profile: ${profile.displayName}`,
    `${profile.age} yrs · ${profile.gender} · ${profile.religion}${profile.caste ? ` · ${profile.caste}` : ''}`,
    `${profile.city}, ${profile.state}, ${profile.country}`,
    `${profile.education} · ${profile.occupation} · ${profile.incomeDisplay}`,
    profile.preference ? `Preference: ${profile.preference}` : ''
  ]
    .filter(Boolean)
    .join('\n')

  if (import.meta.client && navigator.clipboard) {
    await navigator.clipboard.writeText(summary)
    copyFeedback.value = 'Summary copied — ready to paste on WhatsApp!'
    setTimeout(() => {
      copyFeedback.value = ''
    }, 2600)
  }
}

async function submitReport() {
  if (!detailProfile.value || reportReason.value.trim().length < 3) return
  if (!me.value?.authenticated) {
    return router.push('/verify')
  }

  try {
    await $fetch(`/api/biodatas/${detailProfile.value.id}/report`, {
      method: 'POST',
      body: { reason: reportReason.value.trim() }
    })
    reportFeedback.value = 'Thank you. This profile has been flagged for review.'
    reportReason.value = ''
    setTimeout(() => {
      reportOpen.value = false
      reportFeedback.value = ''
    }, 1800)
  } catch (err: any) {
    reportFeedback.value = err?.data?.statusMessage || 'Could not submit report.'
  }
}

function whatsappHref(phoneCode: string, phone: string, name: string) {
  const digits = `${phoneCode}${phone}`.replace(/[^\d]/g, '')
  const text = encodeURIComponent(`Namaste, I saw ${name}'s biodata on BioData and would like to connect.`)
  return `https://wa.me/${digits}?text=${text}`
}
</script>

<template>
  <section class="filter-strip" aria-label="Filter biodatas">
    <div class="filter-grid">
      <select
        id="filter-gender"
        v-model="filters.gender"
        class="filter-pill"
        :class="{ 'filter-pill--active': Boolean(filters.gender) }"
        aria-label="Filter by gender"
      >
        <option value="">Gender</option>
        <option value="Female">Female</option>
        <option value="Male">Male</option>
      </select>

      <select
        id="filter-age"
        v-model="filters.ageRange"
        class="filter-pill"
        :class="{ 'filter-pill--active': Boolean(filters.ageRange) }"
        aria-label="Filter by age"
      >
        <option value="">Age</option>
        <option v-for="r in ageRanges" :key="r.label" :value="r.label">{{ r.label }}</option>
      </select>

      <select
        id="filter-religion"
        v-model="filters.religion"
        class="filter-pill"
        :class="{ 'filter-pill--active': Boolean(filters.religion) }"
        aria-label="Filter by religion"
      >
        <option value="">Religion</option>
        <option v-for="r in data?.facets.religions || []" :key="r" :value="r">{{ r }}</option>
      </select>

      <select
        id="filter-caste"
        v-model="filters.caste"
        class="filter-pill"
        :class="{ 'filter-pill--active': Boolean(filters.caste) }"
        aria-label="Filter by caste"
      >
        <option value="">Caste</option>
        <option v-for="c in data?.facets.castes || []" :key="c" :value="c">{{ c }}</option>
      </select>

      <select
        id="filter-country"
        v-model="filters.country"
        class="filter-pill"
        :class="{ 'filter-pill--active': Boolean(filters.country) }"
        aria-label="Filter by country"
      >
        <option value="">Country</option>
        <option v-for="c in data?.facets.countries || []" :key="c" :value="c">{{ c }}</option>
      </select>

      <select
        id="filter-state"
        v-model="filters.state"
        class="filter-pill"
        :class="{ 'filter-pill--active': Boolean(filters.state) }"
        aria-label="Filter by state"
      >
        <option value="">State</option>
        <option v-for="s in data?.facets.states || []" :key="s" :value="s">{{ s }}</option>
      </select>

      <select
        id="filter-city"
        v-model="filters.city"
        class="filter-pill"
        :class="{ 'filter-pill--active': Boolean(filters.city) }"
        aria-label="Filter by city"
      >
        <option value="">City</option>
        <option v-for="c in data?.facets.cities || []" :key="c" :value="c">{{ c }}</option>
      </select>

      <button
        v-if="hasActiveFilters"
        id="btn-clear-filters"
        type="button"
        class="btn-link clear-btn"
        @click="clearFilters"
      >
        {{ t('clearFilters') }}
      </button>
    </div>

    <div class="search-row">
      <input
        id="filter-search"
        v-model="filters.search"
        type="search"
        class="input search-input"
        placeholder="Search city, education, occupation, caste..."
      />
    </div>
  </section>

  <main class="page-content page-content--with-nav">
    <div v-if="welcomeBanner" class="banner banner--success welcome-row">
      <span><strong>Your biodata is live!</strong> You can now browse all profiles and view contacts.</span>
      <button type="button" class="btn-link" @click="welcomeBanner = false">Dismiss</button>
    </div>

    <div v-if="!data?.canViewContacts" class="banner banner--info preview-banner">
      <div>
        <strong>Preview mode:</strong> Browse all {{ data?.total ?? 0 }} biodatas first. Complete your one-time listing to see full names &amp; contact details.
      </div>
      <NuxtLink
        :to="me?.authenticated ? (me.biodata ? '/payment' : '/biodata') : '/verify'"
        class="btn btn--primary btn--sm preview-cta"
      >
        {{ me?.authenticated ? 'Activate listing' : 'Add my biodata' }}
      </NuxtLink>
    </div>

    <div class="browse-heading">
      <h1 class="page-title browse-title">{{ t('browseTitle') }}</h1>
      <span class="result-count">{{ data?.total ?? 0 }} profiles</span>
    </div>

    <div v-if="pending && !data" class="empty-box">Loading biodatas...</div>

    <div v-else-if="!data?.items.length" class="empty-box">
      <p>{{ t('noMatches') }}</p>
      <button type="button" class="btn btn--outline btn--sm empty-btn" @click="clearFilters">
        {{ t('resetAllFilters') }}
      </button>
    </div>

    <div v-else class="biodata-list">
      <article v-for="profile in data.items" :key="profile.id" class="biodata-card">
        <div class="biodata-card__top">
          <button
            type="button"
            class="card-header-hit"
            @click="detailProfile = profile"
          >
            <span class="avatar-circle">{{ profile.initials }}</span>
            <span class="biodata-card__meta">
              <span class="biodata-card__name">
                {{ profile.displayName }}
                <span v-if="profile.isOwn" class="chip chip--teal">You</span>
              </span>
              <span class="biodata-card__sub">
                {{ profile.age }} yrs · {{ profile.religion }}<template v-if="profile.caste"> · {{ profile.caste }}</template>
              </span>
            </span>
          </button>

          <button
            v-if="!profile.isOwn"
            type="button"
            class="icon-btn save-btn"
            :aria-label="profile.isSaved ? 'Remove from saved' : 'Save biodata'"
            @click="toggleShortlist(profile)"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              :fill="profile.isSaved ? '#0F5C5C' : 'none'"
              :stroke="profile.isSaved ? '#0F5C5C' : '#767f7c'"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </button>
        </div>

        <div class="biodata-card__details" @click="detailProfile = profile">
          <div>{{ profile.city }}, {{ profile.state }}, {{ profile.country }}</div>
          <div>
            {{ profile.education }} · {{ profile.occupation }} · <strong>{{ profile.incomeDisplay }}</strong>
          </div>
          <div class="card-badges">
            <span class="chip">{{ profile.gender }}</span>
            <span v-if="profile.height" class="chip">{{ profile.height.split(' ')[0] }}</span>
            <span class="chip">{{ profile.maritalStatus }}</span>
            <span class="chip chip--teal">By {{ profile.managedBy }}</span>
            <span v-if="profile.contactPrivacy === 'request'" class="chip chip--amber">Approval required</span>
          </div>
        </div>

        <div class="biodata-card__actions">
          <button
            type="button"
            class="btn btn--outline btn--sm"
            @click="openContact(profile)"
          >
            {{ getContactButtonLabel(profile) }}
          </button>
          <button
            type="button"
            class="btn btn--subtle btn--sm"
            @click="detailProfile = profile"
          >
            {{ t('viewDetails') }}
          </button>
        </div>
      </article>
    </div>
  </main>

  <BottomNav />

  <!-- Full Biodata Detail Modal -->
  <div v-if="detailProfile" class="modal-backdrop" @click.self="detailProfile = null; reportOpen = false">
    <div class="modal-sheet" role="dialog" aria-modal="true" :aria-label="detailProfile.displayName">
      <div class="modal-header">
        <div style="display: flex; align-items: center; gap: 12px;">
          <span class="avatar-circle">{{ detailProfile.initials }}</span>
          <div>
            <h2 class="modal-title">{{ detailProfile.displayName }}</h2>
            <div class="biodata-card__sub">
              {{ detailProfile.age }} yrs · {{ detailProfile.gender }} · {{ detailProfile.religion }}
              <template v-if="detailProfile.caste"> · {{ detailProfile.caste }}</template>
            </div>
          </div>
        </div>
        <button type="button" class="icon-btn" aria-label="Close" @click="detailProfile = null; reportOpen = false">
          ✕
        </button>
      </div>

      <div class="detail-grid">
        <div class="detail-item">
          <div class="detail-item__label">Location</div>
          <div class="detail-item__val">{{ detailProfile.city }}, {{ detailProfile.state }}, {{ detailProfile.country }}</div>
        </div>
        <div class="detail-item">
          <div class="detail-item__label">Education</div>
          <div class="detail-item__val">{{ detailProfile.education }}</div>
        </div>
        <div class="detail-item">
          <div class="detail-item__label">Occupation</div>
          <div class="detail-item__val">{{ detailProfile.occupation }}</div>
        </div>
        <div class="detail-item">
          <div class="detail-item__label">Annual Income</div>
          <div class="detail-item__val">{{ detailProfile.incomeDisplay }}</div>
        </div>
        <div class="detail-item">
          <div class="detail-item__label">Marital Status</div>
          <div class="detail-item__val">{{ detailProfile.maritalStatus }}</div>
        </div>
        <div class="detail-item">
          <div class="detail-item__label">Height · Managed By</div>
          <div class="detail-item__val">
            {{ detailProfile.height || 'Not listed' }} · {{ detailProfile.managedBy }}
          </div>
        </div>
      </div>

      <div v-if="detailProfile.preference" class="pref-box">
        <div class="detail-item__label">What they are looking for</div>
        <p class="pref-text">{{ detailProfile.preference }}</p>
      </div>

      <div v-if="copyFeedback" class="banner banner--success">{{ copyFeedback }}</div>

      <div class="modal-actions">
        <button type="button" class="btn btn--primary" @click="openContact(detailProfile)">
          {{ getContactButtonLabel(detailProfile) }}
        </button>
        <div class="modal-secondary-row">
          <button type="button" class="btn btn--subtle btn--sm" @click="shareBiodata(detailProfile)">
            Copy for WhatsApp
          </button>
          <button
            v-if="!detailProfile.isOwn"
            type="button"
            class="btn btn--subtle btn--sm"
            @click="reportOpen = !reportOpen"
          >
            Report profile
          </button>
        </div>
      </div>

      <div v-if="reportOpen" class="report-panel">
        <div v-if="reportFeedback" class="banner banner--info">{{ reportFeedback }}</div>
        <label class="field__label" for="report-reason">Why are you reporting this biodata?</label>
        <textarea
          id="report-reason"
          v-model="reportReason"
          class="textarea"
          style="min-height: 76px"
          placeholder="Fake details, broker spam, inappropriate content..."
        />
        <button
          type="button"
          class="btn btn--danger btn--sm"
          style="margin-top: 8px"
          @click="submitReport"
        >
          Submit report
        </button>
      </div>
    </div>
  </div>

  <!-- Contact Reveal / Request Modal -->
  <div v-if="contactModal.open" class="modal-backdrop" @click.self="contactModal.open = false">
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Contact details">
      <div class="modal-header">
        <h2 class="modal-title">Contact details</h2>
        <button type="button" class="icon-btn" aria-label="Close" @click="contactModal.open = false">✕</button>
      </div>

      <div v-if="contactModal.loading" class="empty-box">Loading contact details...</div>

      <div v-else-if="contactModal.status === 'revealed' && contactModal.contact">
        <div class="banner banner--info">
          Profile managed by <strong>{{ contactModal.contact.managedBy }}</strong>. Please introduce yourself respectfully.
        </div>

        <div class="contact-info-box">
          <div class="detail-item">
            <div class="detail-item__label">Name</div>
            <div class="detail-item__val">{{ contactModal.contact.fullName }}</div>
          </div>
          <div class="detail-item">
            <div class="detail-item__label">Mobile Number</div>
            <div class="detail-item__val">
              {{ contactModal.contact.phoneCode }} {{ contactModal.contact.phone }}
            </div>
          </div>
          <div class="detail-item">
            <div class="detail-item__label">Email</div>
            <div class="detail-item__val">{{ contactModal.contact.email }}</div>
          </div>
        </div>

        <div class="modal-secondary-row" style="margin-top: 14px">
          <a
            :href="`tel:${contactModal.contact.phoneCode}${contactModal.contact.phone}`"
            class="btn btn--primary btn--sm"
          >
            Call now
          </a>
          <a
            :href="whatsappHref(contactModal.contact.phoneCode, contactModal.contact.phone, contactModal.contact.fullName)"
            target="_blank"
            rel="noopener"
            class="btn btn--outline btn--sm"
          >
            WhatsApp
          </a>
        </div>

        <p v-if="typeof contactModal.remainingToday === 'number'" class="footnote" style="text-align: center; margin-bottom: 0;">
          Daily privacy quota: {{ contactModal.remainingToday }} contact views remaining today.
        </p>
      </div>

      <div v-else-if="contactModal.status === 'requested'" class="banner banner--success">
        <strong>Request sent!</strong> {{ contactModal.message }} Check status anytime under <em>My biodata → Requests</em>.
      </div>

      <div v-else class="banner banner--error">
        {{ contactModal.message }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.search-row {
  margin-top: 10px;
}

.search-input {
  min-height: 40px;
  padding: 8px 13px;
  font-size: 0.9rem;
}

.clear-btn {
  margin-left: auto;
  font-size: 0.86rem;
}

.browse-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 14px;
}

.browse-title {
  margin: 0;
  font-size: 1.5rem;
}

.result-count {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-muted);
}

.welcome-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.preview-banner {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.preview-cta {
  width: auto;
  align-self: flex-start;
}

.card-header-hit {
  flex: 1;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  background: none;
  border: none;
  padding: 0;
  text-align: left;
  cursor: pointer;
}

.save-btn {
  flex-shrink: 0;
}

.card-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.empty-box {
  text-align: center;
  padding: 36px 18px;
  color: var(--text-secondary);
  background: var(--bg-surface);
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-lg);
}

.empty-btn {
  width: auto;
  margin-top: 8px;
}

.pref-box {
  background: var(--bg-page);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  padding: 12px 14px;
  margin-bottom: 14px;
}

.pref-text {
  margin: 6px 0 0;
  font-size: 0.92rem;
  color: var(--text-primary);
  line-height: 1.5;
}

.modal-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.modal-secondary-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.report-panel {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--border-subtle);
}

.contact-info-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
