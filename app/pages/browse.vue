<script setup lang="ts">
useHead({
  title: 'Browse Matrimonial Biodata — ShaadiPaper',
  meta: [
    {
      name: 'description',
      content:
        'Filter verified matrimonial biodatas by gender, age, religion, caste, and location on ShaadiPaper.'
    },
    { property: 'og:url', content: 'https://shaadipaper.com/browse' }
  ],
  link: [{ rel: 'canonical', href: 'https://shaadipaper.com/browse' }]
})

const { t } = useI18n()
const { me, fetchMe } = useAuth()
const { data: pubConfig } = await usePublicConfig()
const route = useRoute()
const router = useRouter()

const brandName = computed(() => pubConfig.value?.settings.appName || 'ShaadiPaper')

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

const filtersOpen = ref(false)

const activeFilterCount = computed(() => {
  let count = 0
  if (filters.gender) count++
  if (filters.ageRange) count++
  if (filters.religion) count++
  if (filters.caste) count++
  if (filters.country) count++
  if (filters.state) count++
  if (filters.city) count++
  return count
})

const hasActiveFilters = computed(() => activeFilterCount.value > 0 || Boolean(filters.search.trim()))

const activeExtraChips = computed(() => {
  const chips: Array<{ key: keyof typeof filters; label: string }> = []
  if (filters.ageRange) chips.push({ key: 'ageRange', label: filters.ageRange })
  if (filters.religion) chips.push({ key: 'religion', label: filters.religion })
  if (filters.caste) chips.push({ key: 'caste', label: filters.caste })
  if (filters.city) chips.push({ key: 'city', label: filters.city })
  else if (filters.state) chips.push({ key: 'state', label: filters.state })
  else if (filters.country) chips.push({ key: 'country', label: filters.country })
  return chips
})

function removeFilterChip(key: keyof typeof filters) {
  filters[key] = ''
}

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
  return t('viewContact')
}

async function shareBiodata(profile: BiodataCard) {
  const summary = [
    `ShaadiPaper Profile: ${profile.displayName}`,
    `${profile.age} yrs · ${profile.gender} · ${profile.religion}${profile.caste ? ` · ${profile.caste}` : ''}`,
    `${profile.city}, ${profile.state}, ${profile.country}`,
    `${profile.education} · ${profile.occupation} · ${profile.incomeDisplay}`,
    profile.preference ? `Preference: ${profile.preference}` : '',
    'Browse on https://shaadipaper.com'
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
  const text = encodeURIComponent(
    `Namaste, I saw ${name}'s biodata on ShaadiPaper (shaadipaper.com) and would like to connect.`
  )
  return `https://wa.me/${digits}?text=${text}`
}
</script>

<template>
  <header class="browse-brandbar">
    <NuxtLink to="/" class="brand-lockup browse-brandbar__logo">
      <span class="brand-badge browse-brandbar__badge" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="4" y="3" width="16" height="18" rx="2.5" />
          <line x1="8" y1="8" x2="16" y2="8" />
          <line x1="8" y1="12" x2="16" y2="12" />
          <line x1="8" y1="16" x2="13" y2="16" />
        </svg>
      </span>
      <span>{{ brandName }}</span>
    </NuxtLink>

    <NuxtLink
      :to="me?.authenticated ? '/me' : '/verify'"
      class="browse-brandbar__action"
    >
      {{ me?.authenticated ? t('navMyBiodata') : 'Log in' }}
    </NuxtLink>
  </header>

  <section class="filter-strip filter-strip--compact" aria-label="Filter biodatas">
    <!-- Row 1: Search bar + Interactive Filters button -->
    <div class="search-bar-row">
      <div class="search-box">
        <svg class="search-box__icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          id="filter-search"
          v-model="filters.search"
          type="search"
          class="search-box__input"
          placeholder="Search city, education, caste..."
        />
        <button
          v-if="filters.search"
          type="button"
          class="search-box__clear"
          aria-label="Clear search"
          @click="filters.search = ''"
        >
          ✕
        </button>
      </div>

      <button
        id="btn-open-filters"
        type="button"
        class="filters-trigger"
        :class="{ 'filters-trigger--active': activeFilterCount > 0 }"
        @click="filtersOpen = true"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="7" y1="12" x2="17" y2="12" />
          <line x1="10" y1="18" x2="14" y2="18" />
        </svg>
        <span>Filters</span>
        <span v-if="activeFilterCount > 0" class="filters-trigger__badge">{{ activeFilterCount }}</span>
      </button>
    </div>

    <!-- Row 2: Single-line horizontally scrollable quick pills -->
    <div class="quick-rail" role="group" aria-label="Quick filters">
      <button
        type="button"
        class="quick-pill"
        :class="{ 'quick-pill--active': filters.gender === '' }"
        @click="filters.gender = ''"
      >
        All
      </button>
      <button
        type="button"
        class="quick-pill"
        :class="{ 'quick-pill--active': filters.gender === 'Female' }"
        @click="filters.gender = filters.gender === 'Female' ? '' : 'Female'"
      >
        Brides
      </button>
      <button
        type="button"
        class="quick-pill"
        :class="{ 'quick-pill--active': filters.gender === 'Male' }"
        @click="filters.gender = filters.gender === 'Male' ? '' : 'Male'"
      >
        Grooms
      </button>

      <span class="quick-rail__sep" aria-hidden="true" />

      <!-- Active removable chips -->
      <button
        v-for="chip in activeExtraChips"
        :key="chip.key"
        type="button"
        class="quick-pill quick-pill--selected"
        @click="removeFilterChip(chip.key)"
      >
        <span>{{ chip.label }}</span>
        <span class="quick-pill__x" aria-hidden="true">✕</span>
      </button>

      <!-- Shortcut triggers when not yet selected -->
      <button
        v-if="!filters.religion"
        type="button"
        class="quick-pill quick-pill--ghost"
        @click="filtersOpen = true"
      >
        Religion ▾
      </button>
      <button
        v-if="!filters.ageRange"
        type="button"
        class="quick-pill quick-pill--ghost"
        @click="filtersOpen = true"
      >
        Age ▾
      </button>
      <button
        v-if="!filters.city && !filters.state && !filters.country"
        type="button"
        class="quick-pill quick-pill--ghost"
        @click="filtersOpen = true"
      >
        Location ▾
      </button>

      <button
        v-if="hasActiveFilters"
        id="btn-clear-filters"
        type="button"
        class="quick-clear"
        @click="clearFilters"
      >
        Reset
      </button>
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

  <!-- Interactive Filter Bottom Sheet -->
  <div v-if="filtersOpen" class="modal-backdrop" @click.self="filtersOpen = false">
    <div class="modal-sheet filter-sheet" role="dialog" aria-modal="true" aria-label="Filter biodatas">
      <div class="modal-header" style="margin-bottom: 12px;">
        <div>
          <h2 class="modal-title">Filter biodatas</h2>
          <div class="biodata-card__sub">{{ data?.total ?? 0 }} matching profiles</div>
        </div>
        <button type="button" class="icon-btn" aria-label="Close filters" @click="filtersOpen = false">✕</button>
      </div>

      <div class="filter-sheet__body">
        <!-- Gender -->
        <div class="filter-group">
          <div class="filter-group__label">Looking for</div>
          <div class="sheet-seg">
            <button
              type="button"
              class="sheet-seg__btn"
              :class="{ 'sheet-seg__btn--active': filters.gender === '' }"
              @click="filters.gender = ''"
            >
              All
            </button>
            <button
              type="button"
              class="sheet-seg__btn"
              :class="{ 'sheet-seg__btn--active': filters.gender === 'Female' }"
              @click="filters.gender = 'Female'"
            >
              Brides (Female)
            </button>
            <button
              type="button"
              class="sheet-seg__btn"
              :class="{ 'sheet-seg__btn--active': filters.gender === 'Male' }"
              @click="filters.gender = 'Male'"
            >
              Grooms (Male)
            </button>
          </div>
        </div>

        <!-- Age Range Chips -->
        <div class="filter-group">
          <div class="filter-group__label">Age range</div>
          <div class="sheet-chips">
            <button
              type="button"
              class="sheet-chip"
              :class="{ 'sheet-chip--active': filters.ageRange === '' }"
              @click="filters.ageRange = ''"
            >
              Any age
            </button>
            <button
              v-for="r in ageRanges"
              :key="r.label"
              type="button"
              class="sheet-chip"
              :class="{ 'sheet-chip--active': filters.ageRange === r.label }"
              @click="filters.ageRange = filters.ageRange === r.label ? '' : r.label"
            >
              {{ r.label }}
            </button>
          </div>
        </div>

        <!-- Religion Chips -->
        <div class="filter-group">
          <div class="filter-group__label">Religion</div>
          <div class="sheet-chips">
            <button
              type="button"
              class="sheet-chip"
              :class="{ 'sheet-chip--active': filters.religion === '' }"
              @click="filters.religion = ''"
            >
              All religions
            </button>
            <button
              v-for="r in data?.facets.religions || []"
              :key="r"
              type="button"
              class="sheet-chip"
              :class="{ 'sheet-chip--active': filters.religion === r }"
              @click="filters.religion = filters.religion === r ? '' : r"
            >
              {{ r }}
            </button>
          </div>
        </div>

        <!-- Caste -->
        <div class="filter-group">
          <label class="filter-group__label" for="sheet-caste">Caste / Community</label>
          <select id="sheet-caste" v-model="filters.caste" class="select sheet-select">
            <option value="">All castes</option>
            <option v-for="c in data?.facets.castes || []" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>

        <!-- Location cascading -->
        <div class="filter-group">
          <div class="filter-group__label">Location</div>
          <div class="sheet-location-grid">
            <select id="sheet-country" v-model="filters.country" class="select sheet-select" aria-label="Country">
              <option value="">All countries</option>
              <option v-for="c in data?.facets.countries || []" :key="c" :value="c">{{ c }}</option>
            </select>

            <select id="sheet-state" v-model="filters.state" class="select sheet-select" aria-label="State">
              <option value="">All states</option>
              <option v-for="s in data?.facets.states || []" :key="s" :value="s">{{ s }}</option>
            </select>

            <select id="sheet-city" v-model="filters.city" class="select sheet-select" aria-label="City">
              <option value="">All cities</option>
              <option v-for="c in data?.facets.cities || []" :key="c" :value="c">{{ c }}</option>
            </select>
          </div>
        </div>
      </div>

      <div class="filter-sheet__footer">
        <button
          type="button"
          class="btn btn--subtle btn--sm"
          style="width: auto; padding: 0 16px;"
          :disabled="!hasActiveFilters"
          @click="clearFilters"
        >
          Reset
        </button>
        <button
          id="btn-apply-filters"
          type="button"
          class="btn btn--primary btn--sm"
          @click="filtersOpen = false"
        >
          Show {{ data?.total ?? 0 }} profiles
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.browse-brandbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px 4px;
  background: var(--bg-page);
}

.browse-brandbar__logo {
  font-size: 1.04rem;
  gap: 8px;
  text-decoration: none;
}

.browse-brandbar__badge {
  width: 28px;
  height: 28px;
  border-radius: 8px;
}

.browse-brandbar__action {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--brand-primary);
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  text-decoration: none;
}

.browse-brandbar__action:hover {
  background: var(--bg-tint);
  border-color: var(--brand-primary);
  text-decoration: none;
}

.filter-strip--compact {
  padding: 10px 10px 9px;
  background: rgba(251, 250, 246, 0.96);
  backdrop-filter: blur(10px);
}

.search-bar-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-box {
  flex: 1;
  min-width: 0;
  height: 42px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border-radius: 12px;
  border: 1.5px solid var(--border-subtle);
  background: var(--bg-surface);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.search-box:focus-within {
  border-color: var(--brand-primary);
  box-shadow: 0 0 0 3px rgba(15, 92, 92, 0.1);
}

.search-box__icon {
  color: var(--text-muted);
  flex-shrink: 0;
}

.search-box__input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  outline: none;
  font-size: 0.9rem;
  color: var(--text-primary);
}

.search-box__input::placeholder {
  color: #939b98;
}

.search-box__clear {
  border: none;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-size: 0.72rem;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.filters-trigger {
  height: 42px;
  padding: 0 13px;
  border-radius: 12px;
  border: 1.5px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 0.86rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.filters-trigger--active {
  border-color: var(--brand-primary);
  background: var(--bg-tint);
  color: var(--brand-primary);
}

.filters-trigger__badge {
  min-width: 19px;
  height: 19px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--brand-primary);
  color: #ffffff;
  font-size: 0.72rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* Single-line horizontally scrollable quick pills */
.quick-rail {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 1px;
}

.quick-rail::-webkit-scrollbar {
  display: none;
}

.quick-pill {
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-secondary);
  font-size: 0.8rem;
  font-weight: 700;
  white-space: nowrap;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.quick-pill--active {
  background: var(--brand-primary);
  border-color: var(--brand-primary);
  color: #ffffff;
}

.quick-pill--selected {
  background: var(--bg-tint);
  border-color: var(--brand-primary);
  color: var(--brand-primary);
}

.quick-pill--ghost {
  background: var(--bg-subtle);
  border-color: transparent;
  color: var(--text-secondary);
}

.quick-pill__x {
  font-size: 0.7rem;
  opacity: 0.8;
}

.quick-rail__sep {
  width: 1px;
  height: 18px;
  background: var(--border-subtle);
  flex-shrink: 0;
  margin: 0 2px;
}

.quick-clear {
  border: none;
  background: transparent;
  color: var(--brand-primary);
  font-size: 0.8rem;
  font-weight: 700;
  padding: 4px 6px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
}

/* Filter Bottom Sheet */
.filter-sheet {
  padding-bottom: 16px;
}

.filter-sheet__body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 18px;
}

.filter-group__label {
  display: block;
  font-size: 0.8rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.sheet-seg {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 4px;
  background: var(--bg-subtle);
  border-radius: 12px;
}

.sheet-seg__btn {
  border: none;
  background: transparent;
  padding: 9px 6px;
  border-radius: 9px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s ease;
}

.sheet-seg__btn--active {
  background: var(--bg-surface);
  color: var(--brand-primary);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
}

.sheet-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.sheet-chip {
  padding: 7px 12px;
  border-radius: 999px;
  border: 1.25px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.sheet-chip--active {
  border-color: var(--brand-primary);
  background: var(--bg-tint);
  color: var(--brand-primary);
  font-weight: 700;
}

.sheet-select {
  min-height: 42px;
  padding: 8px 12px;
  font-size: 0.9rem;
}

.sheet-location-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}

@media (min-width: 420px) {
  .sheet-location-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.filter-sheet__footer {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--border-subtle);
}

.browse-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 14px;
}

.browse-title {
  margin: 0;
  font-size: 1.45rem;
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
