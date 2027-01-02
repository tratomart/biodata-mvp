<script setup lang="ts">
import { LANGUAGES } from '../../../shared/data/catalogs'

definePageMeta({
  layout: 'landing'
})

useHead({
  title: 'Admin Panel — ShaadiPaper',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }]
})

type AdminTab = 'dashboard' | 'plans' | 'religions' | 'locations' | 'profiles' | 'settings'

const activeTab = ref<AdminTab>('dashboard')
const toastMsg = ref('')
const errorMsg = ref('')

function showToast(msg: string) {
  toastMsg.value = msg
  errorMsg.value = ''
  setTimeout(() => {
    if (toastMsg.value === msg) toastMsg.value = ''
  }, 3000)
}

function showError(err: any, fallback = 'Action failed.') {
  errorMsg.value = err?.data?.statusMessage || err?.statusMessage || err?.message || fallback
}

// 1. Admin Auth
const adminMe = ref<{
  authenticated: boolean
  email: string | null
  usingDefaultPassword: boolean
}>({
  authenticated: false,
  email: null,
  usingDefaultPassword: false
})

const loginForm = reactive({
  email: 'admin@shaadipaper.com',
  password: ''
})
const loggingIn = ref(false)

const requestFetch = useRequestFetch()

async function loadAdminMe() {
  adminMe.value = await requestFetch('/api/admin/me')
}

await loadAdminMe()

// Data stores
const overview = ref<any>(null)
const plans = ref<any[]>([])
const religions = ref<any[]>([])
const locations = ref<any[]>([])
const biodatasData = ref<{ items: any[]; reports: any[] }>({ items: [], reports: [] })
const settingsForm = reactive({
  appName: 'ShaadiPaper',
  supportEmail: '',
  supportWhatsapp: '',
  dailyContactLimit: 15,
  defaultLanguage: 'en',
  announcementBanner: '',
  maintenanceMode: false
})

const selectedReligionId = ref('')
const selectedCountryId = ref('')
const selectedStateId = ref('')

async function loadOverview() {
  overview.value = await requestFetch('/api/admin/overview')
}

async function loadPlans() {
  const res = await requestFetch<{ items: any[] }>('/api/admin/plans')
  plans.value = res.items
}

async function loadReligions() {
  const res = await requestFetch<{ items: any[] }>('/api/admin/religions')
  religions.value = res.items
  if (!selectedReligionId.value || !res.items.some((r) => r.id === selectedReligionId.value)) {
    selectedReligionId.value = res.items[0]?.id || ''
  }
}

async function loadLocations() {
  const res = await requestFetch<{ items: any[] }>('/api/admin/locations')
  locations.value = res.items
  if (!selectedCountryId.value || !res.items.some((c) => c.id === selectedCountryId.value)) {
    selectedCountryId.value = res.items[0]?.id || ''
  }
  const activeCountry = res.items.find((c) => c.id === selectedCountryId.value)
  const statesList = activeCountry?.states || []
  if (!selectedStateId.value || !statesList.some((s: any) => s.id === selectedStateId.value)) {
    selectedStateId.value = statesList[0]?.id || ''
  }
}

async function loadBiodatas() {
  biodatasData.value = await requestFetch('/api/admin/biodatas')
}

async function loadSettings() {
  const res = await requestFetch<typeof settingsForm>('/api/admin/settings')
  Object.assign(settingsForm, res)
}

async function loadAllAdminData() {
  await Promise.all([
    loadOverview(),
    loadPlans(),
    loadReligions(),
    loadLocations(),
    loadBiodatas(),
    loadSettings()
  ])
}

if (adminMe.value.authenticated) {
  try {
    await loadAllAdminData()
  } catch (err: any) {
    if (err?.statusCode === 401 || err?.response?.status === 401) {
      adminMe.value.authenticated = false
    } else {
      throw err
    }
  }
}

async function handleLogin() {
  errorMsg.value = ''
  loggingIn.value = true
  try {
    const res = await $fetch<{ ok: boolean; email: string; usingDefaultPassword: boolean }>(
      '/api/admin/login',
      {
        method: 'POST',
        body: { email: loginForm.email, password: loginForm.password }
      }
    )
    adminMe.value = {
      authenticated: true,
      email: res.email,
      usingDefaultPassword: res.usingDefaultPassword
    }
    loginForm.password = ''
    await loadAllAdminData()
  } catch (err) {
    showError(err, 'Login failed.')
  } finally {
    loggingIn.value = false
  }
}

async function handleLogout() {
  await $fetch('/api/admin/logout', { method: 'POST' })
  adminMe.value.authenticated = false
  overview.value = null
}

// Dashboard chart helpers
const maxReligionCount = computed(() => {
  const arr = overview.value?.charts?.byReligion || []
  return Math.max(1, ...arr.map((x: any) => x.count))
})

const genderTotal = computed(() => {
  const arr = overview.value?.charts?.byGender || []
  return Math.max(
    1,
    arr.reduce((sum: number, x: any) => sum + Number(x.count || 0), 0)
  )
})

// Plans CRUD
const planModalOpen = ref(false)
const editingPlanId = ref<string | null>(null)
const planForm = reactive({
  name: '',
  code: '',
  description: '',
  priceInr: 499,
  durationDays: 0,
  dailyContactLimit: 15,
  featuresText: '',
  isActive: true,
  isDefault: false,
  sortOrder: 1
})

function openNewPlanModal() {
  editingPlanId.value = null
  Object.assign(planForm, {
    name: '',
    code: '',
    description: '',
    priceInr: 499,
    durationDays: 0,
    dailyContactLimit: 15,
    featuresText: 'Your biodata is visible to others\nBrowse all biodata with filters',
    isActive: true,
    isDefault: false,
    sortOrder: plans.value.length + 1
  })
  planModalOpen.value = true
}

function openEditPlanModal(p: any) {
  editingPlanId.value = p.id
  Object.assign(planForm, {
    name: p.name,
    code: p.code,
    description: p.description,
    priceInr: p.priceInr,
    durationDays: p.durationDays,
    dailyContactLimit: p.dailyContactLimit,
    featuresText: (p.features || []).join('\n'),
    isActive: p.isActive,
    isDefault: p.isDefault,
    sortOrder: p.sortOrder
  })
  planModalOpen.value = true
}

async function savePlan() {
  try {
    const features = planForm.featuresText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)

    if (editingPlanId.value) {
      await $fetch(`/api/admin/plans/${editingPlanId.value}`, {
        method: 'PATCH',
        body: {
          name: planForm.name,
          description: planForm.description,
          priceInr: planForm.priceInr,
          durationDays: planForm.durationDays,
          dailyContactLimit: planForm.dailyContactLimit,
          features,
          isActive: planForm.isActive,
          isDefault: planForm.isDefault,
          sortOrder: planForm.sortOrder
        }
      })
      showToast('Plan updated.')
    } else {
      await $fetch('/api/admin/plans', {
        method: 'POST',
        body: {
          name: planForm.name,
          code: planForm.code || undefined,
          description: planForm.description,
          priceInr: planForm.priceInr,
          durationDays: planForm.durationDays,
          dailyContactLimit: planForm.dailyContactLimit,
          features,
          isActive: planForm.isActive,
          isDefault: planForm.isDefault,
          sortOrder: planForm.sortOrder
        }
      })
      showToast('New plan created.')
    }
    planModalOpen.value = false
    await Promise.all([loadPlans(), loadOverview()])
  } catch (err) {
    showError(err, 'Could not save plan.')
  }
}

async function togglePlanActive(p: any) {
  try {
    await $fetch(`/api/admin/plans/${p.id}`, {
      method: 'PATCH',
      body: { isActive: !p.isActive }
    })
    await Promise.all([loadPlans(), loadOverview()])
    showToast(`${p.name} ${p.isActive ? 'disabled' : 'enabled'}.`)
  } catch (err) {
    showError(err)
  }
}

async function setPlanDefault(p: any) {
  try {
    await $fetch(`/api/admin/plans/${p.id}`, {
      method: 'PATCH',
      body: { isDefault: true, isActive: true }
    })
    await loadPlans()
    showToast(`${p.name} is now the default plan.`)
  } catch (err) {
    showError(err)
  }
}

async function deletePlan(p: any) {
  try {
    await $fetch(`/api/admin/plans/${p.id}`, { method: 'DELETE' })
    await Promise.all([loadPlans(), loadOverview()])
    showToast('Plan deleted.')
  } catch (err) {
    showError(err)
  }
}

// Religions & Castes CRUD
const newReligionName = ref('')
const newCastesInput = ref('')

const selectedReligion = computed(() =>
  religions.value.find((r) => r.id === selectedReligionId.value)
)

async function addReligion() {
  if (!newReligionName.value.trim()) return
  try {
    const res = await $fetch<{ id: string }>('/api/admin/religions', {
      method: 'POST',
      body: { name: newReligionName.value.trim() }
    })
    newReligionName.value = ''
    await Promise.all([loadReligions(), loadOverview()])
    selectedReligionId.value = res.id
    showToast('Religion added.')
  } catch (err) {
    showError(err)
  }
}

async function toggleReligionActive(r: any) {
  try {
    await $fetch(`/api/admin/religions/${r.id}`, {
      method: 'PATCH',
      body: { isActive: !r.isActive }
    })
    await Promise.all([loadReligions(), loadOverview()])
  } catch (err) {
    showError(err)
  }
}

async function deleteReligion(r: any) {
  try {
    await $fetch(`/api/admin/religions/${r.id}`, { method: 'DELETE' })
    await Promise.all([loadReligions(), loadOverview()])
    showToast(`Deleted ${r.name}.`)
  } catch (err) {
    showError(err)
  }
}

async function addCastes() {
  if (!selectedReligionId.value || !newCastesInput.value.trim()) return
  try {
    const res = await $fetch<{ added: number }>('/api/admin/castes', {
      method: 'POST',
      body: { religionId: selectedReligionId.value, names: newCastesInput.value }
    })
    newCastesInput.value = ''
    await Promise.all([loadReligions(), loadOverview()])
    showToast(`Added ${res.added} caste(s).`)
  } catch (err) {
    showError(err)
  }
}

async function deleteCaste(casteId: string) {
  try {
    await $fetch(`/api/admin/castes/${casteId}`, { method: 'DELETE' })
    await Promise.all([loadReligions(), loadOverview()])
  } catch (err) {
    showError(err)
  }
}

// Locations (Country -> State -> City) CRUD
const newCountry = reactive({ name: '', dialCode: '+91', currency: 'INR', currencySymbol: '₹' })
const newStatesInput = ref('')
const newCitiesInput = ref('')

const selectedCountry = computed(() =>
  locations.value.find((c) => c.id === selectedCountryId.value)
)
const selectedState = computed(() =>
  (selectedCountry.value?.states || []).find((s: any) => s.id === selectedStateId.value)
)

function selectCountry(c: any) {
  selectedCountryId.value = c.id
  selectedStateId.value = c.states?.[0]?.id || ''
}

async function addCountry() {
  if (!newCountry.name.trim()) return
  try {
    const res = await $fetch<{ id: string }>('/api/admin/countries', {
      method: 'POST',
      body: { ...newCountry }
    })
    Object.assign(newCountry, { name: '', dialCode: '+91', currency: 'INR', currencySymbol: '₹' })
    await Promise.all([loadLocations(), loadOverview()])
    selectedCountryId.value = res.id
    selectedStateId.value = ''
    showToast('Country added.')
  } catch (err) {
    showError(err)
  }
}

async function deleteCountry(c: any) {
  try {
    await $fetch(`/api/admin/countries/${c.id}`, { method: 'DELETE' })
    await Promise.all([loadLocations(), loadOverview()])
    showToast(`Deleted ${c.name}.`)
  } catch (err) {
    showError(err)
  }
}

async function addStates() {
  if (!selectedCountryId.value || !newStatesInput.value.trim()) return
  try {
    const res = await $fetch<{ added: number }>('/api/admin/states', {
      method: 'POST',
      body: { countryId: selectedCountryId.value, names: newStatesInput.value }
    })
    newStatesInput.value = ''
    await Promise.all([loadLocations(), loadOverview()])
    showToast(`Added ${res.added} state(s).`)
  } catch (err) {
    showError(err)
  }
}

async function deleteState(st: any) {
  try {
    await $fetch(`/api/admin/states/${st.id}`, { method: 'DELETE' })
    await Promise.all([loadLocations(), loadOverview()])
    showToast(`Deleted ${st.name}.`)
  } catch (err) {
    showError(err)
  }
}

async function addCities() {
  if (!selectedStateId.value || !newCitiesInput.value.trim()) return
  try {
    const res = await $fetch<{ added: number }>('/api/admin/cities', {
      method: 'POST',
      body: { stateId: selectedStateId.value, names: newCitiesInput.value }
    })
    newCitiesInput.value = ''
    await Promise.all([loadLocations(), loadOverview()])
    showToast(`Added ${res.added} city/cities.`)
  } catch (err) {
    showError(err)
  }
}

async function deleteCity(cityId: string) {
  try {
    await $fetch(`/api/admin/cities/${cityId}`, { method: 'DELETE' })
    await Promise.all([loadLocations(), loadOverview()])
  } catch (err) {
    showError(err)
  }
}

// Profiles moderation
const profileSearch = ref('')
const filteredBiodatas = computed(() => {
  const q = profileSearch.value.trim().toLowerCase()
  if (!q) return biodatasData.value.items
  return biodatasData.value.items.filter((b) =>
    `${b.fullName} ${b.email} ${b.religion} ${b.caste} ${b.location} ${b.phone}`
      .toLowerCase()
      .includes(q)
  )
})

async function toggleBiodataStatus(b: any) {
  try {
    await $fetch(`/api/admin/biodatas/${b.id}`, {
      method: 'PATCH',
      body: { isActive: !b.isActive }
    })
    await Promise.all([loadBiodatas(), loadOverview()])
    showToast(`${b.fullName} is now ${b.isActive ? 'paused' : 'active'}.`)
  } catch (err) {
    showError(err)
  }
}

async function deleteBiodata(b: any) {
  try {
    await $fetch(`/api/admin/biodatas/${b.id}`, { method: 'DELETE' })
    await Promise.all([loadBiodatas(), loadOverview()])
    showToast(`Deleted ${b.fullName}.`)
  } catch (err) {
    showError(err)
  }
}

// Settings save
const savingSettings = ref(false)
async function saveSettings() {
  savingSettings.value = true
  try {
    await $fetch('/api/admin/settings', {
      method: 'PATCH',
      body: { ...settingsForm }
    })
    showToast('App settings saved and live.')
  } catch (err) {
    showError(err)
  } finally {
    savingSettings.value = false
  }
}
</script>

<template>
  <!-- Admin Sign-in Gate -->
  <div v-if="!adminMe.authenticated" class="admin-login-wrap">
    <div class="admin-login-card">
      <div class="brand-lockup" style="margin-bottom: 16px;">
        <span class="brand-badge" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="3" width="16" height="18" rx="2.5" />
            <line x1="8" y1="8" x2="16" y2="8" />
            <line x1="8" y1="12" x2="16" y2="12" />
            <line x1="8" y1="16" x2="13" y2="16" />
          </svg>
        </span>
        <span>ShaadiPaper Admin</span>
      </div>

      <h1 class="page-title" style="font-size: 1.5rem;">Sign in to Admin Panel</h1>
      <p class="page-subtitle" style="margin-bottom: 18px;">
        Manage dashboard analytics, plans, religions, castes, locations, and settings.
      </p>

      <div v-if="adminMe.usingDefaultPassword" class="banner banner--warning">
        Default dev credentials active (<code>admin@shaadipaper.com</code> / <code>admin1234</code>). Set <code>ADMIN_PASSWORD</code> in Dokploy Environment for production.
      </div>

      <div v-if="errorMsg" class="banner banner--error">{{ errorMsg }}</div>

      <form @submit.prevent="handleLogin">
        <div class="field">
          <label class="field__label" for="admin-email">Admin Email</label>
          <input id="admin-email" v-model="loginForm.email" type="email" class="input" required />
        </div>

        <div class="field">
          <label class="field__label" for="admin-password">Password</label>
          <input
            id="admin-password"
            v-model="loginForm.password"
            type="password"
            class="input"
            placeholder="Enter admin password"
            required
          />
        </div>

        <button id="btn-admin-login" type="submit" class="btn btn--primary" :disabled="loggingIn">
          {{ loggingIn ? 'Signing in...' : 'Sign in to Dashboard' }}
        </button>
      </form>

      <div style="text-align: center; margin-top: 14px;">
        <NuxtLink to="/" style="font-size: 0.88rem; font-weight: 700;">← Back to ShaadiPaper</NuxtLink>
      </div>
    </div>
  </div>

  <!-- Authenticated Admin Shell -->
  <div v-else class="admin-layout">
    <header class="admin-topbar">
      <div class="admin-topbar__inner">
        <div class="brand-lockup">
          <span class="brand-badge" style="width: 32px; height: 32px;" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="4" y="3" width="16" height="18" rx="2.5" />
              <line x1="8" y1="8" x2="16" y2="8" />
              <line x1="8" y1="12" x2="16" y2="12" />
              <line x1="8" y1="16" x2="13" y2="16" />
            </svg>
          </span>
          <span>{{ settingsForm.appName || 'ShaadiPaper' }} <span class="chip chip--teal" style="margin-left: 4px;">Admin</span></span>
        </div>

        <div class="admin-topbar__actions">
          <NuxtLink to="/browse" class="btn btn--subtle btn--sm admin-top-btn">View App ↗</NuxtLink>
          <button type="button" class="btn btn--outline btn--sm admin-top-btn" @click="handleLogout">
            Log out
          </button>
        </div>
      </div>

      <!-- Navigation Rail -->
      <nav class="admin-nav" aria-label="Admin sections">
        <button
          v-for="tab in [
            { id: 'dashboard', label: 'Dashboard' },
            { id: 'plans', label: 'Plans' },
            { id: 'religions', label: 'Religions & Castes' },
            { id: 'locations', label: 'Locations' },
            { id: 'profiles', label: `Profiles (${biodatasData.items.length})` },
            { id: 'settings', label: 'Settings' }
          ]"
          :key="tab.id"
          :id="`admin-tab-${tab.id}`"
          type="button"
          class="admin-nav__btn"
          :class="{ 'admin-nav__btn--active': activeTab === tab.id }"
          @click="activeTab = tab.id as AdminTab"
        >
          {{ tab.label }}
        </button>
      </nav>
    </header>

    <main class="admin-main">
      <div v-if="adminMe.usingDefaultPassword" class="banner banner--warning">
        <strong>Security reminder:</strong> You are using the default password. Set a strong <code>ADMIN_PASSWORD</code> in your Dokploy environment variables.
      </div>

      <div v-if="toastMsg" class="banner banner--success">{{ toastMsg }}</div>
      <div v-if="errorMsg" class="banner banner--error">{{ errorMsg }}</div>

      <!-- 1. DASHBOARD -->
      <section v-if="activeTab === 'dashboard' && overview">
        <div class="admin-section-head">
          <div>
            <h1 class="admin-h1">Dashboard</h1>
            <p class="admin-sub">Live snapshot of biodatas, memberships, and managed resources.</p>
          </div>
          <button type="button" class="btn btn--subtle btn--sm" style="width: auto;" @click="loadAllAdminData">
            Refresh
          </button>
        </div>

        <!-- KPI Grid -->
        <div class="kpi-grid">
          <div class="kpi-card">
            <span class="kpi-label">Active Biodatas</span>
            <strong class="kpi-val">{{ overview.counts.activeBiodatas }}</strong>
            <span class="kpi-meta">{{ overview.counts.pausedBiodatas }} paused · {{ overview.counts.totalBiodatas }} total</span>
          </div>

          <div class="kpi-card">
            <span class="kpi-label">Paid Members</span>
            <strong class="kpi-val">{{ overview.counts.paidUsers }}</strong>
            <span class="kpi-meta">Est. revenue: ₹ {{ overview.counts.estimatedRevenueInr.toLocaleString('en-IN') }} ({{ overview.counts.realPaidUsers }} live)</span>
          </div>

          <div class="kpi-card">
            <span class="kpi-label">Contact Views Today</span>
            <strong class="kpi-val">{{ overview.counts.contactViewsToday }}</strong>
            <span class="kpi-meta">Direct contact reveals today</span>
          </div>

          <div class="kpi-card">
            <span class="kpi-label">Open Reports</span>
            <strong class="kpi-val" :style="overview.counts.reports > 0 ? 'color: var(--danger)' : ''">
              {{ overview.counts.reports }}
            </strong>
            <span class="kpi-meta">{{ overview.counts.activePlans }} active plan(s)</span>
          </div>
        </div>

        <!-- Resource Quick-Jump Strip -->
        <div class="resource-strip">
          <button type="button" class="res-tile" @click="activeTab = 'plans'">
            <strong>{{ overview.counts.activePlans }}</strong>
            <span>Active Plans →</span>
          </button>
          <button type="button" class="res-tile" @click="activeTab = 'religions'">
            <strong>{{ overview.counts.religions }}</strong>
            <span>Religions →</span>
          </button>
          <button type="button" class="res-tile" @click="activeTab = 'religions'">
            <strong>{{ overview.counts.castes }}</strong>
            <span>Castes →</span>
          </button>
          <button type="button" class="res-tile" @click="activeTab = 'locations'">
            <strong>{{ overview.counts.countries }}</strong>
            <span>Countries →</span>
          </button>
          <button type="button" class="res-tile" @click="activeTab = 'locations'">
            <strong>{{ overview.counts.states }}</strong>
            <span>States →</span>
          </button>
          <button type="button" class="res-tile" @click="activeTab = 'locations'">
            <strong>{{ overview.counts.cities }}</strong>
            <span>Cities →</span>
          </button>
        </div>

        <!-- Visual Breakdown Charts -->
        <div class="dash-two-col">
          <div class="admin-card">
            <h2 class="admin-card__title">Biodatas by Religion</h2>
            <div class="bar-list">
              <div v-for="row in overview.charts.byReligion" :key="row.label" class="bar-row">
                <div class="bar-row__meta">
                  <span>{{ row.label }}</span>
                  <strong>{{ row.count }}</strong>
                </div>
                <div class="bar-track">
                  <div
                    class="bar-fill"
                    :style="{ width: `${Math.round((row.count / maxReligionCount) * 100)}%` }"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="admin-card">
            <h2 class="admin-card__title">Gender Balance &amp; Top States</h2>

            <div class="gender-bars">
              <div v-for="g in overview.charts.byGender" :key="g.label" class="bar-row">
                <div class="bar-row__meta">
                  <span>{{ g.label }}</span>
                  <strong>{{ g.count }} ({{ Math.round((g.count / genderTotal) * 100) }}%)</strong>
                </div>
                <div class="bar-track">
                  <div
                    class="bar-fill"
                    :class="{ 'bar-fill--alt': g.label === 'Male' }"
                    :style="{ width: `${Math.round((g.count / genderTotal) * 100)}%` }"
                  />
                </div>
              </div>
            </div>

            <div class="divider" />

            <div class="mini-state-list">
              <div v-for="st in overview.charts.byState" :key="`${st.label}-${st.country}`" class="mini-state-row">
                <span>{{ st.label }}, {{ st.country }}</span>
                <span class="chip chip--teal">{{ st.count }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Recent Biodatas & Reports -->
        <div class="dash-two-col" style="margin-top: 16px;">
          <div class="admin-card">
            <div class="card-head-row">
              <h2 class="admin-card__title" style="margin: 0;">Recent Biodatas</h2>
              <button type="button" class="btn-link" @click="activeTab = 'profiles'">View all</button>
            </div>
            <div class="compact-table">
              <div v-for="b in overview.recentBiodatas" :key="b.id" class="compact-row">
                <div class="compact-row__main">
                  <strong>{{ b.fullName }}</strong>
                  <span class="chip" :class="b.isActive ? 'chip--teal' : 'chip--amber'">
                    {{ b.isActive ? 'Live' : 'Paused' }}
                  </span>
                  <span v-if="b.isDemo" class="chip">Seed</span>
                  <div class="compact-row__sub">
                    {{ b.age }}y · {{ b.gender }} · {{ b.religion }} · {{ b.location }}
                  </div>
                </div>
                <button type="button" class="btn btn--subtle btn--sm row-btn" @click="toggleBiodataStatus(b)">
                  {{ b.isActive ? 'Pause' : 'Activate' }}
                </button>
              </div>
            </div>
          </div>

          <div class="admin-card">
            <h2 class="admin-card__title">Recent Reports</h2>
            <div v-if="!overview.recentReports.length" class="empty-soft">
              No profile reports submitted yet.
            </div>
            <div v-else class="compact-table">
              <div v-for="r in overview.recentReports" :key="r.id" class="compact-row">
                <div class="compact-row__main">
                  <strong>{{ r.targetName }}</strong>
                  <div class="compact-row__sub">{{ r.reason }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. PLANS MANAGER -->
      <section v-if="activeTab === 'plans'">
        <div class="admin-section-head">
          <div>
            <h1 class="admin-h1">Pricing Plans</h1>
            <p class="admin-sub">Plans enabled here appear live on the payment screen and homepage.</p>
          </div>
          <button id="btn-add-plan" type="button" class="btn btn--primary btn--sm" style="width: auto;" @click="openNewPlanModal">
            + Add Plan
          </button>
        </div>

        <div class="plans-grid">
          <div v-for="p in plans" :key="p.id" class="admin-card plan-card">
            <div class="plan-card__top">
              <div>
                <h2 class="admin-card__title" style="margin: 0;">{{ p.name }}</h2>
                <div class="compact-row__sub">{{ p.code }}</div>
              </div>
              <div class="plan-card__price">₹ {{ p.priceInr }}</div>
            </div>

            <div class="plan-badges">
              <span class="chip" :class="p.isActive ? 'chip--teal' : 'chip--amber'">
                {{ p.isActive ? 'Active' : 'Inactive' }}
              </span>
              <span v-if="p.isDefault" class="chip chip--teal">Default</span>
              <span class="chip">{{ p.durationDays === 0 ? 'One-time' : `${p.durationDays} days` }}</span>
              <span class="chip">{{ p.dailyContactLimit }}/day contacts</span>
            </div>

            <p v-if="p.description" class="plan-desc">{{ p.description }}</p>

            <ul class="checklist" style="margin-bottom: 16px;">
              <li v-for="f in p.features" :key="f" style="font-size: 0.86rem;">
                <span class="checklist__icon">✓</span>
                <span>{{ f }}</span>
              </li>
            </ul>

            <div class="plan-actions">
              <button type="button" class="btn btn--outline btn--sm" @click="openEditPlanModal(p)">Edit</button>
              <button type="button" class="btn btn--subtle btn--sm" @click="togglePlanActive(p)">
                {{ p.isActive ? 'Disable' : 'Enable' }}
              </button>
              <button
                v-if="!p.isDefault"
                type="button"
                class="btn btn--subtle btn--sm"
                @click="setPlanDefault(p)"
              >
                Make Default
              </button>
              <button
                v-if="plans.length > 1"
                type="button"
                class="btn btn--danger btn--sm"
                @click="deletePlan(p)"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. RELIGIONS & CASTES -->
      <section v-if="activeTab === 'religions'">
        <div class="admin-section-head">
          <div>
            <h1 class="admin-h1">Religions &amp; Castes</h1>
            <p class="admin-sub">Select a religion on the left to manage its suggested castes.</p>
          </div>
        </div>

        <div class="two-pane">
          <!-- Religions List -->
          <div class="admin-card">
            <h2 class="admin-card__title">Religions ({{ religions.length }})</h2>
            <form class="inline-add" @submit.prevent="addReligion">
              <input
                v-model="newReligionName"
                type="text"
                class="input inline-input"
                placeholder="Add new religion..."
              />
              <button type="submit" class="btn btn--primary btn--sm inline-btn">Add</button>
            </form>

            <div class="list-stack">
              <div
                v-for="r in religions"
                :key="r.id"
                class="select-row"
                :class="{ 'select-row--active': selectedReligionId === r.id }"
                @click="selectedReligionId = r.id"
              >
                <div class="select-row__left">
                  <strong>{{ r.name }}</strong>
                  <span class="chip">{{ r.castes.length }} castes</span>
                  <span v-if="!r.isActive" class="chip chip--amber">Hidden</span>
                </div>
                <div class="select-row__actions" @click.stop>
                  <button type="button" class="mini-action" @click="toggleReligionActive(r)">
                    {{ r.isActive ? 'Hide' : 'Show' }}
                  </button>
                  <button type="button" class="mini-action mini-action--danger" @click="deleteReligion(r)">
                    ✕
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Castes Pane -->
          <div class="admin-card">
            <template v-if="selectedReligion">
              <h2 class="admin-card__title">
                Castes in {{ selectedReligion.name }} ({{ selectedReligion.castes.length }})
              </h2>
              <form class="inline-add" @submit.prevent="addCastes">
                <input
                  v-model="newCastesInput"
                  type="text"
                  class="input inline-input"
                  placeholder="Add caste(s), comma-separated..."
                />
                <button type="submit" class="btn btn--primary btn--sm inline-btn">Add</button>
              </form>

              <div v-if="!selectedReligion.castes.length" class="empty-soft">
                No castes added under {{ selectedReligion.name }} yet.
              </div>
              <div v-else class="tag-cloud">
                <span v-for="c in selectedReligion.castes" :key="c.id" class="res-tag">
                  <span>{{ c.name }}</span>
                  <button type="button" aria-label="Remove caste" @click="deleteCaste(c.id)">✕</button>
                </span>
              </div>
            </template>
            <div v-else class="empty-soft">Select or create a religion first.</div>
          </div>
        </div>
      </section>

      <!-- 4. LOCATIONS (COUNTRY / STATE / CITY) -->
      <section v-if="activeTab === 'locations'">
        <div class="admin-section-head">
          <div>
            <h1 class="admin-h1">Countries, States &amp; Cities</h1>
            <p class="admin-sub">Manage cascading locations, dial codes, and currencies for biodata forms.</p>
          </div>
        </div>

        <div class="three-pane">
          <!-- Column 1: Countries -->
          <div class="admin-card">
            <h2 class="admin-card__title">Countries ({{ locations.length }})</h2>
            <form class="country-add-form" @submit.prevent="addCountry">
              <input v-model="newCountry.name" type="text" class="input inline-input" placeholder="Country name" required />
              <div class="country-add-meta">
                <input v-model="newCountry.dialCode" type="text" class="input inline-input" placeholder="+91" />
                <input v-model="newCountry.currency" type="text" class="input inline-input" placeholder="INR" />
                <input v-model="newCountry.currencySymbol" type="text" class="input inline-input" placeholder="₹" />
              </div>
              <button type="submit" class="btn btn--primary btn--sm">Add Country</button>
            </form>

            <div class="list-stack">
              <div
                v-for="c in locations"
                :key="c.id"
                class="select-row"
                :class="{ 'select-row--active': selectedCountryId === c.id }"
                @click="selectCountry(c)"
              >
                <div class="select-row__left">
                  <strong>{{ c.name }}</strong>
                  <span class="chip">{{ c.dialCode }} · {{ c.currencySymbol }}</span>
                </div>
                <button
                  type="button"
                  class="mini-action mini-action--danger"
                  @click.stop="deleteCountry(c)"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>

          <!-- Column 2: States -->
          <div class="admin-card">
            <template v-if="selectedCountry">
              <h2 class="admin-card__title">
                States in {{ selectedCountry.name }} ({{ selectedCountry.states.length }})
              </h2>
              <form class="inline-add" @submit.prevent="addStates">
                <input
                  v-model="newStatesInput"
                  type="text"
                  class="input inline-input"
                  placeholder="Add state(s), comma-separated..."
                />
                <button type="submit" class="btn btn--primary btn--sm inline-btn">Add</button>
              </form>

              <div v-if="!selectedCountry.states.length" class="empty-soft">No states yet.</div>
              <div v-else class="list-stack">
                <div
                  v-for="st in selectedCountry.states"
                  :key="st.id"
                  class="select-row"
                  :class="{ 'select-row--active': selectedStateId === st.id }"
                  @click="selectedStateId = st.id"
                >
                  <div class="select-row__left">
                    <strong>{{ st.name }}</strong>
                    <span class="chip">{{ st.cities.length }}</span>
                  </div>
                  <button
                    type="button"
                    class="mini-action mini-action--danger"
                    @click.stop="deleteState(st)"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </template>
            <div v-else class="empty-soft">Select a country first.</div>
          </div>

          <!-- Column 3: Cities -->
          <div class="admin-card">
            <template v-if="selectedState">
              <h2 class="admin-card__title">
                Cities in {{ selectedState.name }} ({{ selectedState.cities.length }})
              </h2>
              <form class="inline-add" @submit.prevent="addCities">
                <input
                  v-model="newCitiesInput"
                  type="text"
                  class="input inline-input"
                  placeholder="Add city/cities, comma-separated..."
                />
                <button type="submit" class="btn btn--primary btn--sm inline-btn">Add</button>
              </form>

              <div v-if="!selectedState.cities.length" class="empty-soft">No cities yet.</div>
              <div v-else class="tag-cloud">
                <span v-for="ci in selectedState.cities" :key="ci.id" class="res-tag">
                  <span>{{ ci.name }}</span>
                  <button type="button" aria-label="Remove city" @click="deleteCity(ci.id)">✕</button>
                </span>
              </div>
            </template>
            <div v-else class="empty-soft">Select a state first.</div>
          </div>
        </div>
      </section>

      <!-- 5. PROFILES & REPORTS MODERATION -->
      <section v-if="activeTab === 'profiles'">
        <div class="admin-section-head">
          <div>
            <h1 class="admin-h1">Profiles &amp; Moderation</h1>
            <p class="admin-sub">Pause, reactivate, or remove test/spam biodatas.</p>
          </div>
          <input
            v-model="profileSearch"
            type="search"
            class="input"
            style="max-width: 280px; min-height: 40px; padding: 8px 12px;"
            placeholder="Search name, email, city..."
          />
        </div>

        <div class="admin-card">
          <div class="compact-table">
            <div v-for="b in filteredBiodatas" :key="b.id" class="compact-row">
              <div class="compact-row__main">
                <strong>{{ b.fullName }}</strong>
                <span class="chip" :class="b.isActive ? 'chip--teal' : 'chip--amber'">
                  {{ b.isActive ? 'Live' : 'Paused' }}
                </span>
                <span class="chip">{{ b.paid ? 'Paid' : 'Unpaid' }}</span>
                <span v-if="b.isDemo" class="chip">Seed</span>
                <div class="compact-row__sub">
                  {{ b.age }}y · {{ b.gender }} · {{ b.religion }} · {{ b.caste }} · {{ b.location }}
                </div>
                <div class="compact-row__sub">{{ b.email }} · {{ b.phone }}</div>
              </div>
              <div class="row-actions">
                <button type="button" class="btn btn--subtle btn--sm row-btn" @click="toggleBiodataStatus(b)">
                  {{ b.isActive ? 'Pause' : 'Activate' }}
                </button>
                <button type="button" class="btn btn--danger btn--sm row-btn" @click="deleteBiodata(b)">
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 6. SETTINGS -->
      <section v-if="activeTab === 'settings'">
        <div class="admin-section-head">
          <div>
            <h1 class="admin-h1">App Settings</h1>
            <p class="admin-sub">Update live application defaults, support info, and banners.</p>
          </div>
        </div>

        <div class="admin-card" style="max-width: 680px;">
          <form @submit.prevent="saveSettings">
            <div class="field-row">
              <div class="field">
                <label class="field__label" for="set-app-name">App Name</label>
                <input id="set-app-name" v-model="settingsForm.appName" type="text" class="input" required />
              </div>

              <div class="field">
                <label class="field__label" for="set-daily-limit">Default Daily Contact Limit</label>
                <input
                  id="set-daily-limit"
                  v-model.number="settingsForm.dailyContactLimit"
                  type="number"
                  min="1"
                  max="500"
                  class="input"
                  required
                />
              </div>
            </div>

            <div class="field-row">
              <div class="field">
                <label class="field__label" for="set-support-email">Support Email</label>
                <input
                  id="set-support-email"
                  v-model="settingsForm.supportEmail"
                  type="email"
                  class="input"
                  placeholder="support@yourdomain.com"
                />
              </div>

              <div class="field">
                <label class="field__label" for="set-support-wa">Support WhatsApp</label>
                <input
                  id="set-support-wa"
                  v-model="settingsForm.supportWhatsapp"
                  type="text"
                  class="input"
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>

            <div class="field">
              <label class="field__label" for="set-default-lang">Default App Language</label>
              <select id="set-default-lang" v-model="settingsForm.defaultLanguage" class="select">
                <option v-for="l in LANGUAGES" :key="l.code" :value="l.code">
                  {{ l.nativeName }} ({{ l.englishName }})
                </option>
              </select>
            </div>

            <div class="field">
              <label class="field__label" for="set-banner">
                Site-wide Announcement Banner
                <span class="field__optional">Optional</span>
              </label>
              <input
                id="set-banner"
                v-model="settingsForm.announcementBanner"
                type="text"
                class="input"
                placeholder="e.g. Launch offer: One-time listing at ₹ 499!"
              />
            </div>

            <div class="field">
              <label class="toggle-line">
                <input v-model="settingsForm.maintenanceMode" type="checkbox" />
                <span><strong>Maintenance mode</strong> — display a maintenance notice to visitors</span>
              </label>
            </div>

            <button id="btn-save-settings" type="submit" class="btn btn--primary" :disabled="savingSettings">
              {{ savingSettings ? 'Saving...' : 'Save Settings' }}
            </button>
          </form>
        </div>
      </section>
    </main>

    <!-- Plan Create / Edit Modal -->
    <div v-if="planModalOpen" class="modal-backdrop" @click.self="planModalOpen = false">
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Manage plan">
        <div class="modal-header">
          <h2 class="modal-title">{{ editingPlanId ? 'Edit Plan' : 'Add New Plan' }}</h2>
          <button type="button" class="icon-btn" @click="planModalOpen = false">✕</button>
        </div>

        <form @submit.prevent="savePlan">
          <div class="field">
            <label class="field__label" for="plan-name">Plan Name</label>
            <input id="plan-name" v-model="planForm.name" type="text" class="input" required />
          </div>

          <div class="field-row">
            <div class="field">
              <label class="field__label" for="plan-price">Price (₹ INR)</label>
              <input id="plan-price" v-model.number="planForm.priceInr" type="number" min="0" class="input" required />
            </div>
            <div class="field">
              <label class="field__label" for="plan-limit">Daily Contact Views</label>
              <input id="plan-limit" v-model.number="planForm.dailyContactLimit" type="number" min="1" class="input" required />
            </div>
          </div>

          <div class="field-row">
            <div class="field">
              <label class="field__label" for="plan-duration">Duration Days (0 = One-time)</label>
              <input id="plan-duration" v-model.number="planForm.durationDays" type="number" min="0" class="input" />
            </div>
            <div class="field">
              <label class="field__label" for="plan-sort">Sort Order</label>
              <input id="plan-sort" v-model.number="planForm.sortOrder" type="number" min="0" class="input" />
            </div>
          </div>

          <div class="field">
            <label class="field__label" for="plan-desc">Short Description</label>
            <input id="plan-desc" v-model="planForm.description" type="text" class="input" />
          </div>

          <div class="field">
            <label class="field__label" for="plan-features">Features (one per line)</label>
            <textarea id="plan-features" v-model="planForm.featuresText" class="textarea" />
          </div>

          <div class="field" style="display: flex; gap: 16px; flex-wrap: wrap;">
            <label class="toggle-line">
              <input v-model="planForm.isActive" type="checkbox" />
              <span>Active</span>
            </label>
            <label class="toggle-line">
              <input v-model="planForm.isDefault" type="checkbox" />
              <span>Set as Default</span>
            </label>
          </div>

          <button type="submit" class="btn btn--primary">
            {{ editingPlanId ? 'Update Plan' : 'Create Plan' }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-login-wrap {
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 14px;
  background: var(--bg-canvas);
}

.admin-login-card {
  width: 100%;
  max-width: 420px;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 22px;
  padding: 24px;
  box-shadow: var(--shadow-elevated);
}

.admin-layout {
  min-height: 100dvh;
  background: var(--bg-canvas);
}

.admin-topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(255, 253, 248, 0.97);
  backdrop-filter: blur(8px);
  border-bottom: 3px double var(--border-strong);
}

.admin-topbar__inner {
  max-width: 1180px;
  margin: 0 auto;
  padding: 10px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.admin-topbar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.admin-top-btn {
  width: auto;
  min-height: 36px;
  padding: 6px 12px;
  font-size: 0.82rem;
}

.admin-nav {
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 14px 10px;
  display: flex;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
}

.admin-nav::-webkit-scrollbar {
  display: none;
}

.admin-nav__btn {
  border: 1px solid var(--border-strong);
  background: var(--bg-surface);
  color: var(--text-secondary);
  padding: 6px 12px;
  border-radius: 3px;
  font-size: 0.82rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.15s ease;
}

.admin-nav__btn--active {
  background: var(--brand-primary);
  border-color: var(--brand-primary);
  color: #fffdf8;
}

.admin-main {
  max-width: 1180px;
  margin: 0 auto;
  padding: 20px 14px 48px;
}

.admin-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.admin-h1 {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 1.75rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.admin-sub {
  margin: 3px 0 0;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 14px;
}

@media (min-width: 820px) {
  .kpi-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
  }
}

.kpi-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-strong);
  border-top: 3px double var(--brand-primary);
  border-radius: var(--radius-md);
  padding: 15px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  box-shadow: var(--shadow-card);
}

.kpi-label {
  font-size: 0.72rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--seal-accent);
}

.kpi-val {
  font-family: var(--font-serif);
  font-size: 1.95rem;
  font-weight: 700;
  line-height: 1.1;
  color: var(--brand-primary);
}

.kpi-meta {
  font-size: 0.78rem;
  color: var(--text-secondary);
}

.resource-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 16px;
}

@media (min-width: 780px) {
  .resource-strip {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}

.res-tile {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  padding: 11px 12px;
  text-align: left;
  display: flex;
  flex-direction: column;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.res-tile:hover {
  border-color: var(--brand-primary);
  background: var(--bg-tint);
}

.res-tile strong {
  font-size: 1.18rem;
  color: var(--text-primary);
}

.res-tile span {
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--brand-primary);
}

.dash-two-col,
.two-pane {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}

@media (min-width: 820px) {
  .dash-two-col {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .two-pane {
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  }
}

.three-pane {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}

@media (min-width: 900px) {
  .three-pane {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.admin-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 18px;
  padding: 16px;
  box-shadow: var(--shadow-card);
  min-width: 0;
}

.admin-card__title {
  margin: 0 0 12px;
  font-size: 1.02rem;
  font-weight: 800;
}

.card-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

/* Charts */
.bar-list,
.gender-bars {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.bar-row__meta {
  display: flex;
  justify-content: space-between;
  font-size: 0.84rem;
  margin-bottom: 4px;
}

.bar-track {
  height: 8px;
  border-radius: 99px;
  background: var(--bg-subtle);
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 99px;
  background: var(--brand-primary);
  transition: width 0.25s ease;
}

.bar-fill--alt {
  background: #4e8c8c;
}

.mini-state-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.mini-state-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.86rem;
}

/* Tables & Lists */
.compact-table {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.compact-row {
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-page);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.compact-row__main {
  min-width: 0;
  flex: 1;
}

.compact-row__main strong {
  margin-right: 6px;
}

.compact-row__sub {
  font-size: 0.8rem;
  color: var(--text-secondary);
  margin-top: 2px;
}

.row-actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.row-btn {
  width: auto;
  min-height: 32px;
  padding: 4px 10px;
  font-size: 0.78rem;
}

/* Plans */
.plans-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}

@media (min-width: 720px) {
  .plans-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.plan-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.plan-card__price {
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--brand-primary);
}

.plan-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.plan-desc {
  margin: 0 0 12px;
  font-size: 0.88rem;
  color: var(--text-secondary);
}

.plan-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.plan-actions .btn {
  width: auto;
  min-height: 34px;
  padding: 5px 12px;
  font-size: 0.82rem;
}

/* Resource Manager Lists */
.inline-add {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.inline-input {
  min-height: 40px;
  padding: 8px 11px;
  font-size: 0.88rem;
}

.inline-btn {
  width: auto;
  min-height: 40px;
  padding: 0 14px;
  flex-shrink: 0;
}

.country-add-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.country-add-meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.list-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 420px;
  overflow-y: auto;
}

.select-row {
  padding: 10px 12px;
  border-radius: 11px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-page);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.select-row--active {
  border-color: var(--brand-primary);
  background: var(--bg-tint);
}

.select-row__left {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  font-size: 0.9rem;
}

.select-row__actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.mini-action {
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-secondary);
  border-radius: 8px;
  padding: 3px 8px;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
}

.mini-action--danger {
  color: var(--danger);
}

.tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.res-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 999px;
  background: var(--bg-page);
  border: 1px solid var(--border-subtle);
  font-size: 0.84rem;
  font-weight: 600;
}

.res-tag button {
  border: none;
  background: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 0 2px;
  font-size: 0.76rem;
}

.res-tag button:hover {
  color: var(--danger);
}

.empty-soft {
  padding: 20px;
  text-align: center;
  border: 1px dashed var(--border-strong);
  border-radius: 12px;
  color: var(--text-secondary);
  font-size: 0.88rem;
}

.toggle-line {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9rem;
  cursor: pointer;
}
</style>
