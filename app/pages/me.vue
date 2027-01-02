<script setup lang="ts">
import { LANGUAGES } from '../../shared/data/catalogs'

useHead({ title: 'My Biodata — ShaadiPaper' })

const { locale, setLocale } = useI18n()
const { me, fetchMe, logout } = useAuth()
const { data: pubConfig } = await usePublicConfig()
const router = useRouter()

const brandName = computed(() => pubConfig.value?.settings.appName || 'ShaadiPaper')

await fetchMe(true)

const activeTab = ref<'listing' | 'saved'>('listing')
const togglingVisibility = ref(false)
const statusNotice = ref('')

const { data: savedData, refresh: refreshSaved } = await useFetch<{ items: any[] }>('/api/biodatas', {
  query: { savedOnly: 'true' },
  immediate: Boolean(me.value?.authenticated)
})

async function toggleVisibility() {
  if (!me.value?.biodata) return
  togglingVisibility.value = true
  statusNotice.value = ''
  try {
    const nextState = !me.value.biodata.isActive
    await $fetch('/api/biodata/visibility', {
      method: 'PATCH',
      body: { isActive: nextState }
    })
    await fetchMe(true)
    statusNotice.value = nextState
      ? 'Your biodata is now visible in the directory.'
      : 'Your biodata is paused and hidden from search.'
  } finally {
    togglingVisibility.value = false
  }
}

async function handleLanguageChange(event: Event) {
  const code = (event.target as HTMLSelectElement).value
  setLocale(code)
  if (me.value?.authenticated) {
    await $fetch('/api/user/language', {
      method: 'PATCH',
      body: { language: code }
    }).catch(() => {})
  }
}

async function handleLogout() {
  await logout()
  router.push('/')
}

async function removeSaved(id: string) {
  await $fetch(`/api/biodatas/${id}/shortlist`, { method: 'POST' })
  await refreshSaved()
}
</script>

<template>
  <main class="page-content page-content--with-nav">
    <div class="me-header">
      <NuxtLink to="/" class="brand-lockup" style="text-decoration: none;">
        <span class="brand-badge" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="3" width="16" height="18" rx="2.5" />
            <line x1="8" y1="8" x2="16" y2="8" />
            <line x1="8" y1="12" x2="16" y2="12" />
            <line x1="8" y1="16" x2="13" y2="16" />
          </svg>
        </span>
        <span>{{ brandName }}</span>
      </NuxtLink>

      <button
        v-if="me?.authenticated"
        id="btn-logout"
        type="button"
        class="btn-link"
        @click="handleLogout"
      >
        Log out
      </button>
    </div>

    <div v-if="!me?.authenticated" class="empty-card">
      <h2>Add your biodata</h2>
      <p>
        Verify your email to create your biodata, save matches, and unlock contact details across the directory.
      </p>
      <NuxtLink to="/verify" class="btn btn--primary">Verify Email to Start</NuxtLink>
    </div>

    <template v-else>
      <div class="tab-bar tab-bar--two" role="tablist">
        <button
          type="button"
          class="tab-bar__btn"
          :class="{ 'tab-bar__btn--active': activeTab === 'listing' }"
          @click="activeTab = 'listing'"
        >
          My Listing
        </button>
        <button
          type="button"
          class="tab-bar__btn"
          :class="{ 'tab-bar__btn--active': activeTab === 'saved' }"
          @click="activeTab = 'saved'; refreshSaved()"
        >
          Saved
        </button>
      </div>

      <!-- TAB 1: My Listing & Settings -->
      <section v-if="activeTab === 'listing'">
        <div v-if="statusNotice" class="banner banner--info">{{ statusNotice }}</div>

        <div v-if="!me.biodata" class="empty-card">
          <h2>Complete your biodata</h2>
          <p>Signed in as <strong>{{ me.user?.email }}</strong>. Fill in your biodata in 2 minutes.</p>
          <NuxtLink to="/biodata" class="btn btn--primary">Fill Biodata Form</NuxtLink>
        </div>

        <template v-else>
          <div v-if="!me.user?.paid" class="banner banner--warning unpaid-box">
            <div>
              <strong>Payment pending:</strong> Complete the one-time listing fee to make your biodata visible and unlock contacts.
            </div>
            <NuxtLink to="/payment" class="btn btn--primary btn--sm" style="width: auto; margin-top: 8px;">
              Complete payment
            </NuxtLink>
          </div>

          <article class="biodata-card">
            <div class="biodata-card__top">
              <span class="avatar-circle">{{ me.biodata.initials }}</span>
              <div class="biodata-card__meta">
                <div class="biodata-card__name">
                  {{ me.biodata.firstName }} {{ me.biodata.surname }}
                  <span class="chip" :class="me.biodata.isActive && me.user?.paid ? 'chip--teal' : 'chip--amber'">
                    {{ !me.user?.paid ? 'Draft' : me.biodata.isActive ? 'Live' : 'Paused' }}
                  </span>
                </div>
                <div class="biodata-card__sub">
                  {{ me.biodata.age }} yrs · {{ me.biodata.gender }} · {{ me.biodata.religion }}
                  <template v-if="me.biodata.caste"> · {{ me.biodata.caste }}</template>
                </div>
              </div>
            </div>

            <div class="biodata-card__details">
              <div>{{ me.biodata.city }}, {{ me.biodata.state }}, {{ me.biodata.country }}</div>
              <div>{{ me.biodata.education }} · {{ me.biodata.occupation }} · <strong>{{ me.biodata.incomeDisplay }}</strong></div>
              <div class="biodata-card__muted" style="margin-top: 4px">
                Phone: {{ me.biodata.phoneCode }} {{ me.biodata.phone }} · Managed by <strong>{{ me.biodata.managedBy }}</strong>
              </div>
            </div>

            <div class="my-actions">
              <NuxtLink to="/biodata?edit=1" class="btn btn--outline btn--sm">
                Edit biodata
              </NuxtLink>
              <button
                v-if="me.user?.paid"
                type="button"
                class="btn btn--subtle btn--sm"
                :disabled="togglingVisibility"
                @click="toggleVisibility"
              >
                {{ me.biodata.isActive ? 'Pause listing' : 'Make visible again' }}
              </button>
            </div>
          </article>
        </template>

        <div class="settings-card">
          <h3 class="settings-title">Settings &amp; Account</h3>

          <div class="field">
            <label class="field__label" for="settings-lang">App Language</label>
            <select id="settings-lang" :value="locale" class="select" @change="handleLanguageChange">
              <option v-for="l in LANGUAGES" :key="l.code" :value="l.code">
                {{ l.nativeName }} ({{ l.englishName }})
              </option>
            </select>
          </div>

          <div class="account-meta">
            <div><span>Verified Email</span><strong>{{ me.user?.email }}</strong></div>
            <div>
              <span>Membership</span>
              <strong>{{ me.user?.paid ? 'Active (One-time paid)' : 'Not activated' }}</strong>
            </div>
            <div>
              <span>Daily contact views</span>
              <strong>{{ me.stats.dailyViewsUsed }} / {{ me.stats.dailyViewsLimit }}</strong>
            </div>
          </div>
        </div>
      </section>

      <!-- TAB 2: Saved Shortlist -->
      <section v-if="activeTab === 'saved'">
        <div v-if="!savedData?.items?.length" class="empty-inline">
          No saved biodatas yet. Tap the bookmark icon while browsing to shortlist matches.
        </div>
        <div v-else class="biodata-list">
          <div v-for="item in savedData.items" :key="item.id" class="biodata-card">
            <div class="biodata-card__top" style="margin-bottom: 8px">
              <span class="avatar-circle">{{ item.initials }}</span>
              <div class="biodata-card__meta">
                <div class="biodata-card__name">{{ item.displayName }}</div>
                <div class="biodata-card__sub">
                  {{ item.age }} yrs · {{ item.religion }} · {{ item.caste }}
                </div>
                <div class="biodata-card__sub">{{ item.city }}, {{ item.state }} · {{ item.incomeDisplay }}</div>
              </div>
            </div>
            <div class="my-actions">
              <NuxtLink to="/browse" class="btn btn--outline btn--sm">Open in Browse</NuxtLink>
              <button type="button" class="btn btn--subtle btn--sm" @click="removeSaved(item.id)">
                Remove
              </button>
            </div>
          </div>
        </div>
      </section>
    </template>
  </main>

  <BottomNav />
</template>

<style scoped>
.me-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
}

.tab-bar--two {
  grid-template-columns: repeat(2, 1fr);
}

.empty-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 24px 20px;
  text-align: center;
}

.empty-card h2 {
  margin: 0 0 8px;
  font-size: 1.25rem;
}

.empty-card p {
  margin: 0 0 18px;
  color: var(--text-secondary);
  font-size: 0.94rem;
}

.empty-inline {
  padding: 18px;
  text-align: center;
  background: var(--bg-surface);
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-md);
  color: var(--text-secondary);
  font-size: 0.9rem;
}

.my-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.settings-card {
  margin-top: 16px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 16px;
}

.settings-title {
  margin: 0 0 12px;
  font-size: 1rem;
  font-weight: 800;
}

.account-meta {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--border-subtle);
  font-size: 0.88rem;
}

.account-meta > div {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.account-meta span {
  color: var(--text-secondary);
}

.unpaid-box {
  display: flex;
  flex-direction: column;
}
</style>
