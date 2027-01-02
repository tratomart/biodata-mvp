<script setup lang="ts">
import { LANGUAGES } from '../../shared/data/catalogs'

definePageMeta({
  layout: 'landing'
})

useHead({
  title: 'ShaadiPaper — Simple, Private Matrimonial Biodata Directory',
  meta: [
    {
      name: 'description',
      content:
        'Explore verified matrimonial biodatas with live filters, phone privacy controls, and a single transparent listing fee on ShaadiPaper — no recurring subscriptions.'
    },
    { property: 'og:url', content: 'https://shaadipaper.com/' },
    { property: 'og:title', content: 'ShaadiPaper — Simple, Private Matrimonial Biodata Directory' }
  ],
  link: [{ rel: 'canonical', href: 'https://shaadipaper.com/' }]
})

const { locale, setLocale, t } = useI18n()
const { me, fetchMe } = useAuth()
const { data: pubConfig } = await usePublicConfig()
const config = useRuntimeConfig()
const router = useRouter()

await fetchMe()

const brandName = computed(() => pubConfig.value?.settings.appName || config.public.appName || 'ShaadiPaper')
const price = computed(() => pubConfig.value?.defaultPlanPriceInr ?? config.public.listingPriceInr ?? 499)
const announcement = computed(() => pubConfig.value?.settings.announcementBanner || '')

// Language controls right in the header (no blocking Step 1 wall)
const primaryLangs = LANGUAGES.filter((l) => l.primary)
const otherLangs = LANGUAGES.filter((l) => !l.primary)

async function pickLanguage(code: string) {
  setLocale(code)
  if (me.value?.authenticated) {
    await $fetch('/api/user/language', {
      method: 'PATCH',
      body: { language: code }
    }).catch(() => {})
  }
}

// Interactive live biodata explorer on the homepage
interface PreviewCard {
  id: string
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
}

interface BrowsePreviewResponse {
  items: PreviewCard[]
  total: number
  facets: {
    religions: string[]
    states: string[]
  }
}

const finder = reactive({
  gender: '',
  religion: '',
  state: ''
})

const finderQuery = computed(() => ({
  gender: finder.gender || undefined,
  religion: finder.religion || undefined,
  state: finder.state || undefined
}))

const { data: previewData, pending: previewLoading } = await useFetch<BrowsePreviewResponse>(
  '/api/biodatas',
  {
    query: finderQuery,
    watch: [finderQuery]
  }
)

const visiblePreviewCards = computed(() => (previewData.value?.items || []).slice(0, 3))
const activePreviewCard = ref<PreviewCard | null>(null)

function openFilteredBrowse() {
  const query: Record<string, string> = {}
  if (finder.gender) query.gender = finder.gender
  if (finder.religion) query.religion = finder.religion
  if (finder.state) query.state = finder.state
  router.push({ path: '/browse', query })
}

function startOnboarding() {
  if (me.value?.authenticated) {
    if (me.value.biodata && me.value.user?.paid) return router.push('/browse')
    if (me.value.biodata) return router.push('/payment')
    return router.push('/biodata')
  }
  router.push('/verify')
}

// Interactive Privacy Mode Simulator
const demoPrivacy = ref<'request' | 'direct'>('request')

// Interactive 3-Step Walkthrough
const activeStepTab = ref<1 | 2 | 3>(1)
const stepItems = computed(() => [
  {
    num: 1 as const,
    title: 'Verify Email',
    time: '30 sec',
    headline: 'Quick 6-digit email sign-in',
    desc: 'No long passwords to remember. Verify your email once so every listing belongs to a real person or family.',
    highlights: ['6-digit OTP verification', 'Returning families sign in effortlessly', 'Zero telemarketing calls']
  },
  {
    num: 2 as const,
    title: 'One-Page Biodata',
    time: '2 min',
    headline: 'Everything families need on one calm page',
    desc: 'Fill in age, height, religion, caste, city, education, work, preferences, and choose whether your phone number needs approval first.',
    highlights: ['India & NRI countries supported', 'Choose Self, Parents, or Sibling contact', 'Edit or pause your listing any time']
  },
  {
    num: 3 as const,
    title: 'Pay Once & Connect',
    time: 'Instant',
    headline: `₹ ${price.value} once — no monthly renewal traps`,
    desc: 'Pay once with UPI, card, or net banking. Your biodata goes live immediately and you unlock full filtering and contact access.',
    highlights: ['UPI (GPay, PhonePe, Paytm) ready', 'Daily contact-view cap stops scrapers', 'Save & share matches on WhatsApp']
  }
])

const currentStepDetail = computed(
  () => stepItems.value.find((s) => s.num === activeStepTab.value) ?? stepItems.value[0]!
)
</script>

<template>
  <div v-if="announcement" class="announcement-bar">
    <div class="site-container">{{ announcement }}</div>
  </div>

  <!-- Top Sticky Header with inline Language Switcher -->
  <header class="site-header">
    <div class="site-container site-header__inner">
      <NuxtLink to="/" class="brand-lockup" style="text-decoration: none;">
        <span class="brand-badge" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="3" width="16" height="18" rx="2.5" />
            <line x1="8" y1="8" x2="16" y2="8" />
            <line x1="8" y1="12" x2="16" y2="12" />
            <line x1="8" y1="16" x2="13" y2="16" />
          </svg>
        </span>
        <span>{{ brandName }}</span>
      </NuxtLink>

      <div class="header-right">
        <!-- Compact single-pill language picker on mobile -->
        <select
          id="header-lang-mobile"
          aria-label="Language"
          class="lang-mobile-select"
          :value="locale"
          @change="pickLanguage(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="l in LANGUAGES" :key="l.code" :value="l.code">
            {{ l.code === 'en' ? 'EN' : l.nativeName }}
          </option>
        </select>

        <!-- Expanded inline switcher on desktop -->
        <div class="lang-switcher" role="group" aria-label="Language">
          <button
            v-for="lang in primaryLangs"
            :key="lang.code"
            :id="`header-lang-${lang.code}`"
            type="button"
            class="lang-pill"
            :class="{ 'lang-pill--active': locale === lang.code }"
            @click="pickLanguage(lang.code)"
          >
            {{ lang.code === 'en' ? 'EN' : lang.nativeName }}
          </button>
          <select
            aria-label="More languages"
            class="lang-select"
            :value="otherLangs.some((l) => l.code === locale) ? locale : ''"
            @change="pickLanguage(($event.target as HTMLSelectElement).value)"
          >
            <option value="" disabled>More</option>
            <option v-for="l in otherLangs" :key="l.code" :value="l.code">
              {{ l.nativeName }} ({{ l.englishName }})
            </option>
          </select>
        </div>

        <NuxtLink to="/browse" class="header-nav-link">{{ t('navBrowse') }}</NuxtLink>

        <NuxtLink
          v-if="me?.authenticated"
          to="/me"
          class="btn btn--outline btn--sm header-cta"
        >
          {{ t('navMyBiodata') }}
        </NuxtLink>
        <NuxtLink
          v-else
          to="/verify"
          class="btn btn--outline btn--sm header-cta"
        >
          {{ t('heroLogin') }}
        </NuxtLink>
      </div>
    </div>
  </header>

  <main>
    <!-- HERO + INTERACTIVE LIVE BIODATA EXPLORER -->
    <section class="hero-section">
      <div class="site-container hero-grid">
        <div class="hero-copy">
          <h1 class="hero-title">{{ t('heroTitle') }}</h1>
          <p class="hero-sub">{{ t('heroSub') }}</p>

          <div class="hero-actions">
            <button id="btn-hero-start" type="button" class="btn btn--primary hero-btn" @click="startOnboarding">
              {{ t('heroPrimaryCta') }}
            </button>
            <NuxtLink id="btn-hero-browse" to="/browse" class="btn btn--outline hero-btn">
              {{ t('heroSecondaryCta') }}
            </NuxtLink>
          </div>

          <div class="stats-strip">
            <div class="stat-item">
              <strong>{{ me?.stats.totalActive ?? previewData?.total ?? 12 }}+</strong>
              <span>{{ t('statActiveLabel') }}</span>
            </div>
            <div class="stat-item">
              <strong>₹ {{ price }}</strong>
              <span>{{ t('statOnceLabel') }}</span>
            </div>
            <div class="stat-item">
              <strong>{{ me?.stats.dailyViewsLimit ?? 15 }}/day</strong>
              <span>{{ t('statQuotaLabel') }}</span>
            </div>
          </div>
        </div>

        <!-- Interactive Live Directory Explorer -->
        <div class="finder-card">
          <div class="finder-card__head">
            <div>
              <h2 class="finder-card__title">{{ t('finderTitle') }}</h2>
              <p class="finder-card__hint">Real listings update instantly as you filter</p>
            </div>
            <span class="chip chip--teal finder-count">
              {{ t('finderMatching', { count: previewData?.total ?? 0 }) }}
            </span>
          </div>

          <div class="finder-controls">
            <div class="finder-gender" role="group" aria-label="Looking for">
              <button
                id="finder-gender-all"
                type="button"
                class="finder-seg"
                :class="{ 'finder-seg--active': finder.gender === '' }"
                @click="finder.gender = ''"
              >
                {{ t('finderAll') }}
              </button>
              <button
                id="finder-gender-female"
                type="button"
                class="finder-seg"
                :class="{ 'finder-seg--active': finder.gender === 'Female' }"
                @click="finder.gender = 'Female'"
              >
                {{ t('finderBrides') }}
              </button>
              <button
                id="finder-gender-male"
                type="button"
                class="finder-seg"
                :class="{ 'finder-seg--active': finder.gender === 'Male' }"
                @click="finder.gender = 'Male'"
              >
                {{ t('finderGrooms') }}
              </button>
            </div>

            <div class="finder-selects">
              <select id="finder-religion" v-model="finder.religion" class="select finder-select" aria-label="Religion">
                <option value="">{{ t('finderReligion') }}</option>
                <option v-for="r in previewData?.facets.religions || []" :key="r" :value="r">
                  {{ r }}
                </option>
              </select>

              <select id="finder-state" v-model="finder.state" class="select finder-select" aria-label="State">
                <option value="">{{ t('finderState') }}</option>
                <option v-for="s in previewData?.facets.states || []" :key="s" :value="s">
                  {{ s }}
                </option>
              </select>
            </div>
          </div>

          <div class="finder-results" :class="{ 'finder-results--loading': previewLoading }">
            <div v-if="!visiblePreviewCards.length" class="finder-empty">
              {{ t('finderEmpty') }}
              <button
                type="button"
                class="btn-link"
                @click="finder.gender = ''; finder.religion = ''; finder.state = ''"
              >
                {{ t('clearFilters') }}
              </button>
            </div>

            <button
              v-for="item in visiblePreviewCards"
              :key="item.id"
              type="button"
              class="mini-profile"
              @click="activePreviewCard = item"
            >
              <span class="avatar-circle mini-avatar">{{ item.initials }}</span>
              <span class="mini-profile__body">
                <span class="mini-profile__top">
                  <strong>{{ item.displayName }}</strong>
                  <span class="chip" :class="item.contactPrivacy === 'request' ? 'chip--amber' : 'chip--teal'">
                    {{ item.contactPrivacy === 'request' ? 'Approval' : 'Verified' }}
                  </span>
                </span>
                <span class="mini-profile__meta">
                  {{ item.age }} yrs · {{ item.religion }}<template v-if="item.caste"> · {{ item.caste }}</template>
                </span>
                <span class="mini-profile__sub">
                  {{ item.city }}, {{ item.state }} · {{ item.occupation }} · {{ item.incomeDisplay }}
                </span>
              </span>
              <span class="mini-arrow" aria-hidden="true">›</span>
            </button>
          </div>

          <button
            id="btn-finder-view-all"
            type="button"
            class="btn btn--primary btn--sm"
            style="margin-top: 12px;"
            @click="openFilteredBrowse"
          >
            {{ t('finderOpenAll', { count: previewData?.total ?? 0 }) }} →
          </button>
        </div>
      </div>
    </section>

    <!-- INTERACTIVE PRIVACY MODE SIMULATOR -->
    <section class="content-section content-section--tinted">
      <div class="site-container privacy-grid">
        <div>
          <div class="section-kicker" style="margin-top: 0;">Built for family trust</div>
          <h2 class="section-title">{{ t('privacySectionTitle') }}</h2>
          <p class="section-sub">{{ t('privacySectionSub') }}</p>

          <div class="option-list" style="margin-top: 18px;">
            <button
              id="sim-privacy-request"
              type="button"
              class="option-card"
              :class="{ 'option-card--selected': demoPrivacy === 'request' }"
              @click="demoPrivacy = 'request'"
            >
              <span class="radio-dot"><span class="radio-dot__inner" /></span>
              <span class="option-card__body">
                <div class="option-card__title">{{ t('privacyRequest') }}</div>
                <div class="option-card__sub">
                  Members send a contact request first. Your phone &amp; email stay hidden until you tap Approve.
                </div>
              </span>
            </button>

            <button
              id="sim-privacy-direct"
              type="button"
              class="option-card"
              :class="{ 'option-card--selected': demoPrivacy === 'direct' }"
              @click="demoPrivacy = 'direct'"
            >
              <span class="radio-dot"><span class="radio-dot__inner" /></span>
              <span class="option-card__body">
                <div class="option-card__title">{{ t('privacyDirect') }}</div>
                <div class="option-card__sub">
                  Paid members can view your number directly, protected by a 15/day anti-scraping quota.
                </div>
              </span>
            </button>
          </div>
        </div>

        <!-- Live Interactive Mock Preview Card -->
        <div class="sim-stage">
          <div class="sim-label">Live preview of how others see your card</div>
          <div class="biodata-card sim-card">
            <div class="biodata-card__top">
              <span class="avatar-circle">AV</span>
              <div class="biodata-card__meta">
                <div class="biodata-card__name">
                  Ananya Verma
                  <span class="chip chip--teal">By Parents</span>
                </div>
                <div class="biodata-card__sub">27 yrs · Hindu · Kayastha</div>
              </div>
            </div>

            <div class="biodata-card__details">
              <div>New Delhi, Delhi, India</div>
              <div>MBA (Finance) · Senior Analyst · <strong>₹ 16.5 LPA</strong></div>
              <div class="sim-badges">
                <span class="chip">5'3"</span>
                <span class="chip">Never married</span>
                <span
                  class="chip"
                  :class="demoPrivacy === 'request' ? 'chip--amber' : 'chip--teal'"
                >
                  {{ demoPrivacy === 'request' ? 'Approval required' : 'Direct contact' }}
                </span>
              </div>
            </div>

            <button type="button" class="btn btn--outline btn--sm" @click="startOnboarding">
              {{ demoPrivacy === 'request' ? t('requestContact') : t('viewContact') }}
            </button>

            <p class="sim-caption">
              <template v-if="demoPrivacy === 'request'">
                Phone number stays hidden until your family reviews the requester's biodata and taps <strong>Approve</strong>.
              </template>
              <template v-else>
                Only paid, email-verified members can reveal your number — capped at 15 views/day to stop brokers.
              </template>
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- INTERACTIVE 3-STEP WALKTHROUGH -->
    <section class="content-section">
      <div class="site-container">
        <div class="center-head">
          <div class="section-kicker" style="margin-top: 0;">How {{ brandName }} works</div>
          <h2 class="section-title">{{ t('howItWorksTitle') }}</h2>
          <p class="section-sub">{{ t('howItWorksSub') }}</p>
        </div>

        <div class="step-tabs" role="tablist">
          <button
            v-for="s in stepItems"
            :key="s.num"
            type="button"
            class="step-tab"
            :class="{ 'step-tab--active': activeStepTab === s.num }"
            @click="activeStepTab = s.num"
          >
            <span class="step-tab__num">0{{ s.num }}</span>
            <span class="step-tab__info">
              <strong>{{ s.title }}</strong>
              <span>{{ s.time }}</span>
            </span>
          </button>
        </div>

        <div class="step-detail-panel">
          <div class="step-detail-panel__copy">
            <h3>{{ currentStepDetail.headline }}</h3>
            <p>{{ currentStepDetail.desc }}</p>
            <ul class="checklist" style="margin-top: 14px;">
              <li v-for="point in currentStepDetail.highlights" :key="point">
                <svg class="checklist__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>{{ point }}</span>
              </li>
            </ul>
          </div>
          <div class="step-detail-panel__action">
            <button type="button" class="btn btn--primary" @click="startOnboarding">
              {{ t('heroPrimaryCta') }}
            </button>
            <NuxtLink to="/browse" class="btn btn--subtle" style="margin-top: 10px;">
              {{ t('previewFirst') }}
            </NuxtLink>
          </div>
        </div>
      </div>
    </section>

    <!-- SIMPLE ONE-TIME PRICING COMPARISON -->
    <section class="content-section content-section--tinted">
      <div class="site-container pricing-split">
        <div>
          <div class="section-kicker" style="margin-top: 0;">Honest pricing</div>
          <h2 class="section-title">{{ t('pricingHeadline') }}</h2>
          <p class="section-sub">{{ t('pricingSub') }}</p>
          <div class="compare-rows">
            <div class="compare-row">
              <span>Traditional matrimony apps</span>
              <span class="compare-muted">₹ 4,500+ / 3 months · Auto-renewal calls</span>
            </div>
            <div class="compare-row compare-row--brand">
              <strong>{{ brandName }} directory</strong>
              <strong>₹ {{ price }} one-time · Edit or pause anytime</strong>
            </div>
          </div>
        </div>

        <div class="pricing-box" style="margin-bottom: 0;">
          <div class="pricing-box__header">
            <span class="pricing-box__title">{{ t('biodataListing') }}</span>
            <span class="pricing-box__price">₹ {{ price }}</span>
          </div>
          <ul class="checklist" style="margin-bottom: 18px;">
            <li>
              <svg class="checklist__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>{{ t('benefitVisible') }}</span>
            </li>
            <li>
              <svg class="checklist__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>{{ t('benefitBrowse') }}</span>
            </li>
            <li>
              <svg class="checklist__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>{{ t('benefitEdit') }}</span>
            </li>
          </ul>
          <button type="button" class="btn btn--primary" @click="startOnboarding">
            {{ t('heroPrimaryCta') }}
          </button>
        </div>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="site-container site-footer__inner">
      <div class="brand-lockup" style="font-size: 1rem;">
        <span class="brand-badge" style="width: 30px; height: 30px;" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="3" width="16" height="18" rx="2.5" />
            <line x1="8" y1="8" x2="16" y2="8" />
            <line x1="8" y1="12" x2="16" y2="12" />
            <line x1="8" y1="16" x2="13" y2="16" />
          </svg>
        </span>
        <span>{{ brandName }}</span>
        <span class="compare-muted" style="font-weight: 500;">· shaadipaper.com</span>
      </div>
      <div class="footer-links">
        <NuxtLink to="/browse">{{ t('navBrowse') }}</NuxtLink>
        <NuxtLink to="/verify">{{ t('heroLogin') }}</NuxtLink>
        <NuxtLink to="/me">{{ t('navMyBiodata') }}</NuxtLink>
        <NuxtLink to="/admin">Admin</NuxtLink>
      </div>
    </div>
  </footer>

  <!-- Quick Biodata Preview Modal when clicking a card in the live finder -->
  <div v-if="activePreviewCard" class="modal-backdrop" @click.self="activePreviewCard = null">
    <div class="modal-sheet" role="dialog" aria-modal="true" :aria-label="activePreviewCard.displayName">
      <div class="modal-header">
        <div style="display: flex; align-items: center; gap: 12px;">
          <span class="avatar-circle">{{ activePreviewCard.initials }}</span>
          <div>
            <h2 class="modal-title">{{ activePreviewCard.displayName }}</h2>
            <div class="biodata-card__sub">
              {{ activePreviewCard.age }} yrs · {{ activePreviewCard.gender }} · {{ activePreviewCard.religion }}
              <template v-if="activePreviewCard.caste"> · {{ activePreviewCard.caste }}</template>
            </div>
          </div>
        </div>
        <button type="button" class="icon-btn" aria-label="Close" @click="activePreviewCard = null">✕</button>
      </div>

      <div class="detail-grid">
        <div class="detail-item">
          <div class="detail-item__label">Location</div>
          <div class="detail-item__val">
            {{ activePreviewCard.city }}, {{ activePreviewCard.state }}, {{ activePreviewCard.country }}
          </div>
        </div>
        <div class="detail-item">
          <div class="detail-item__label">Education</div>
          <div class="detail-item__val">{{ activePreviewCard.education }}</div>
        </div>
        <div class="detail-item">
          <div class="detail-item__label">Occupation</div>
          <div class="detail-item__val">{{ activePreviewCard.occupation }}</div>
        </div>
        <div class="detail-item">
          <div class="detail-item__label">Annual Income</div>
          <div class="detail-item__val">{{ activePreviewCard.incomeDisplay }}</div>
        </div>
      </div>

      <div v-if="activePreviewCard.preference" class="banner banner--info" style="margin-top: 4px;">
        <strong>Looking for:</strong> {{ activePreviewCard.preference }}
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px;">
        <button type="button" class="btn btn--primary btn--sm" @click="startOnboarding">
          Unlock contacts
        </button>
        <button type="button" class="btn btn--subtle btn--sm" @click="openFilteredBrowse">
          Browse more
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.announcement-bar {
  background: var(--brand-primary);
  color: #ffffff;
  font-size: 0.84rem;
  font-weight: 600;
  text-align: center;
  padding: 8px 12px;
}

.site-container {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 0 10px;
}

@media (min-width: 640px) {
  .site-container {
    padding: 0 24px;
  }
}

.site-header {
  position: sticky;
  top: 0;
  z-index: 30;
  width: 100%;
  background: rgba(251, 250, 246, 0.95);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border-subtle);
}

.site-header__inner {
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: nowrap;
}

@media (min-width: 780px) {
  .site-header__inner {
    height: 68px;
  }
}

.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
  flex-shrink: 0;
}

.lang-mobile-select {
  height: 36px;
  padding: 0 26px 0 11px;
  border-radius: 999px;
  border: 1.25px solid var(--border-subtle);
  background-color: var(--bg-subtle);
  color: var(--text-primary);
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  outline: none;
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='13' height='13' viewBox='0 0 24 24' fill='none' stroke='%23535c5a' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 9px center;
}

.lang-switcher {
  display: none;
  align-items: center;
  gap: 3px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-subtle);
  border-radius: 999px;
  padding: 3px;
}

@media (min-width: 780px) {
  .lang-mobile-select {
    display: none;
  }

  .lang-switcher {
    display: inline-flex;
  }
}

.lang-pill {
  border: none;
  background: transparent;
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s ease;
}

.lang-pill--active {
  background: var(--brand-primary);
  color: #ffffff;
}

.lang-select {
  border: none;
  background: transparent;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-secondary);
  padding: 4px 6px;
  cursor: pointer;
  outline: none;
}

.header-nav-link {
  display: none;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--text-primary);
  padding: 6px 8px;
}

@media (min-width: 780px) {
  .header-nav-link {
    display: inline-block;
  }
}

.header-cta {
  width: auto;
  min-height: 36px;
  padding: 6px 13px;
  font-size: 0.84rem;
  white-space: nowrap;
}

/* Hero Section */
.hero-section {
  padding: 26px 0 42px;
  background:
    radial-gradient(circle at 12% 18%, rgba(15, 92, 92, 0.06), transparent 46%),
    radial-gradient(circle at 88% 82%, rgba(186, 154, 96, 0.07), transparent 48%),
    var(--bg-page);
}

.hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 28px;
  align-items: start;
}

.hero-grid > * {
  min-width: 0;
}

@media (min-width: 880px) {
  .hero-section {
    padding: 56px 0 68px;
  }

  .hero-grid {
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
    gap: 44px;
    align-items: center;
  }
}

.hero-title {
  margin: 0 0 14px;
  font-size: clamp(1.85rem, 6.2vw, 3rem);
  font-weight: 800;
  line-height: 1.13;
  letter-spacing: -0.032em;
  color: var(--text-primary);
}

.hero-sub {
  margin: 0 0 22px;
  font-size: 0.98rem;
  line-height: 1.56;
  color: var(--text-secondary);
  max-width: 52ch;
}

@media (min-width: 640px) {
  .hero-sub {
    font-size: 1.06rem;
  }
}

.hero-actions {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}

.hero-btn {
  width: 100%;
  min-width: 0;
}

@media (min-width: 540px) {
  .hero-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  .hero-btn {
    width: auto;
    min-width: 185px;
    padding-left: 22px;
    padding-right: 22px;
  }
}

.stats-strip {
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid var(--border-subtle);
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.stat-item strong {
  font-size: 1.16rem;
  font-weight: 800;
  color: var(--brand-primary);
  letter-spacing: -0.02em;
}

.stat-item span {
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--text-muted);
  line-height: 1.25;
}

@media (min-width: 640px) {
  .stat-item strong {
    font-size: 1.28rem;
  }

  .stat-item span {
    font-size: 0.82rem;
  }
}

/* Interactive Finder Card */
.finder-card {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
  background: var(--bg-surface);
  border: 1.5px solid var(--border-subtle);
  border-radius: 20px;
  padding: 16px;
  box-shadow: var(--shadow-elevated);
}

@media (min-width: 640px) {
  .finder-card {
    border-radius: 22px;
    padding: 20px;
  }
}

.finder-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
}

.finder-card__head > div {
  min-width: 0;
}

.finder-card__title {
  margin: 0;
  font-size: 1.08rem;
  font-weight: 800;
}

.finder-card__hint {
  margin: 2px 0 0;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.finder-count {
  font-size: 0.76rem;
  padding: 4px 9px;
  white-space: nowrap;
  flex-shrink: 0;
}

.finder-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 12px;
  min-width: 0;
}

.finder-gender {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
  padding: 4px;
  background: var(--bg-subtle);
  border-radius: 12px;
}

.finder-seg {
  border: none;
  background: transparent;
  padding: 8px 4px;
  border-radius: 9px;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.finder-seg--active {
  background: var(--bg-surface);
  color: var(--brand-primary);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
}

.finder-selects {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.finder-select {
  min-height: 40px;
  min-width: 0;
  width: 100%;
  padding: 8px 10px;
  font-size: 0.85rem;
}

.finder-results {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  transition: opacity 0.15s ease;
}

.finder-results--loading {
  opacity: 0.6;
}

.finder-empty {
  padding: 22px 12px;
  text-align: center;
  border: 1px dashed var(--border-strong);
  border-radius: 12px;
  font-size: 0.88rem;
  color: var(--text-secondary);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.mini-profile {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
  text-align: left;
  padding: 11px 12px;
  border-radius: 14px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-page);
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease;
}

.mini-profile:hover {
  border-color: var(--brand-primary);
  background: var(--bg-tint);
  transform: translateY(-1px);
}

.mini-avatar {
  width: 38px;
  height: 38px;
  font-size: 0.82rem;
  flex-shrink: 0;
}

.mini-profile__body {
  flex: 1 1 0%;
  min-width: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mini-profile__top {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.92rem;
  min-width: 0;
}

.mini-profile__top strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-profile__meta {
  font-size: 0.79rem;
  color: var(--text-secondary);
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-profile__sub {
  font-size: 0.77rem;
  color: var(--text-muted);
  display: block;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mini-arrow {
  font-size: 1.25rem;
  color: var(--text-muted);
  font-weight: 600;
  flex-shrink: 0;
}

/* Content Sections */
.content-section {
  padding: 44px 0;
  background: var(--bg-page);
  border-top: 1px solid var(--border-subtle);
}

@media (min-width: 760px) {
  .content-section {
    padding: 58px 0;
  }
}

.content-section--tinted {
  background: var(--bg-canvas);
}

.section-title {
  margin: 0 0 10px;
  font-size: clamp(1.45rem, 4.5vw, 2.05rem);
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.2;
}

.section-sub {
  margin: 0;
  font-size: 0.96rem;
  color: var(--text-secondary);
  line-height: 1.55;
  max-width: 54ch;
}

.privacy-grid,
.pricing-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
  align-items: center;
}

.privacy-grid > *,
.pricing-split > * {
  min-width: 0;
}

@media (min-width: 860px) {
  .privacy-grid,
  .pricing-split {
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
    gap: 44px;
  }
}

.sim-stage {
  min-width: 0;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 20px;
  padding: 16px;
  box-shadow: var(--shadow-card);
}

.sim-label {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
  margin-bottom: 12px;
}

.sim-card {
  background: var(--bg-page);
  box-shadow: none;
}

.sim-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.sim-caption {
  margin: 12px 0 0;
  font-size: 0.84rem;
  color: var(--text-secondary);
  line-height: 1.45;
}

/* Interactive 3-Step Walkthrough */
.center-head {
  margin-bottom: 22px;
}

.step-tabs {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  margin-bottom: 16px;
}

@media (min-width: 720px) {
  .step-tabs {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.step-tab {
  width: 100%;
  min-width: 0;
  text-align: left;
  padding: 13px 15px;
  border-radius: 14px;
  border: 1.5px solid var(--border-subtle);
  background: var(--bg-surface);
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  transition: all 0.16s ease;
}

.step-tab--active {
  border-color: var(--brand-primary);
  background: var(--bg-tint);
}

.step-tab__num {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--bg-subtle);
  color: var(--brand-primary);
  font-weight: 800;
  font-size: 0.86rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.step-tab--active .step-tab__num {
  background: var(--brand-primary);
  color: #ffffff;
}

.step-tab__info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.step-tab__info strong {
  font-size: 0.95rem;
  color: var(--text-primary);
}

.step-tab__info span {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.step-detail-panel {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 20px;
  padding: 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
  align-items: center;
  box-shadow: var(--shadow-card);
}

.step-detail-panel > * {
  min-width: 0;
}

@media (min-width: 760px) {
  .step-detail-panel {
    padding: 24px;
    grid-template-columns: minmax(0, 1.35fr) minmax(0, 0.65fr);
    gap: 32px;
  }
}

.step-detail-panel__copy h3 {
  margin: 0 0 8px;
  font-size: 1.2rem;
  font-weight: 800;
}

.step-detail-panel__copy p {
  margin: 0;
  color: var(--text-secondary);
  font-size: 0.95rem;
}

/* Comparison Rows */
.compare-rows {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.compare-row {
  padding: 13px 15px;
  border-radius: 12px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 0.92rem;
}

.compare-row--brand {
  border-color: var(--brand-primary);
  background: var(--bg-tint);
  color: var(--brand-primary);
}

.compare-muted {
  color: var(--text-muted);
  font-size: 0.85rem;
}

/* Footer */
.site-footer {
  background: var(--bg-page);
  border-top: 1px solid var(--border-subtle);
  padding: 22px 0;
}

.site-footer__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.footer-links {
  display: flex;
  gap: 18px;
  font-size: 0.88rem;
  font-weight: 700;
}
</style>
