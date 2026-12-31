<script setup lang="ts">
import { LANGUAGES } from '../../shared/data/catalogs'

useHead({ title: 'Choose your language — BioData' })

const { locale, setLocale, t } = useI18n()
const { me, fetchMe } = useAuth()
const router = useRouter()

await fetchMe()

const primaryLanguages = LANGUAGES.filter((l) => l.primary)
const otherLanguages = LANGUAGES.filter((l) => !l.primary)

const selectedCode = ref(locale.value || 'en')
const showOtherDrawer = ref(!primaryLanguages.some((l) => l.code === selectedCode.value))

const isOtherSelected = computed(() => !primaryLanguages.some((l) => l.code === selectedCode.value))

function selectPrimary(code: string) {
  selectedCode.value = code
  showOtherDrawer.value = false
  setLocale(code)
}

function selectOtherTrigger() {
  showOtherDrawer.value = true
  if (!isOtherSelected.value) {
    selectedCode.value = otherLanguages[0]!.code
    setLocale(selectedCode.value)
  }
}

function selectOther(code: string) {
  selectedCode.value = code
  setLocale(code)
}

async function handleContinue() {
  setLocale(selectedCode.value)
  if (me.value?.authenticated) {
    await $fetch('/api/user/language', {
      method: 'PATCH',
      body: { language: selectedCode.value }
    }).catch(() => {})

    if (me.value.biodata && me.value.user?.paid) {
      return router.push('/browse')
    }
    if (me.value.biodata) {
      return router.push('/payment')
    }
    return router.push('/biodata')
  }
  router.push('/verify')
}
</script>

<template>
  <StepHeader :step="1" :show-brand="true" />

  <main class="page-content">
    <h1 class="page-title">{{ t('chooseLanguage') }}</h1>
    <p class="page-subtitle">{{ t('chooseLanguageSub') }}</p>

    <div class="option-list" role="radiogroup" aria-label="Language">
      <button
        v-for="lang in primaryLanguages"
        :key="lang.code"
        :id="`lang-option-${lang.code}`"
        type="button"
        class="option-card"
        :class="{ 'option-card--selected': selectedCode === lang.code && !showOtherDrawer }"
        role="radio"
        :aria-checked="selectedCode === lang.code && !showOtherDrawer"
        @click="selectPrimary(lang.code)"
      >
        <span class="radio-dot"><span class="radio-dot__inner" /></span>
        <span class="option-card__body">
          <div class="option-card__title">{{ lang.nativeName }}</div>
          <div class="option-card__sub">{{ lang.englishName }}</div>
        </span>
      </button>

      <button
        id="lang-option-other"
        type="button"
        class="option-card"
        :class="{ 'option-card--selected': showOtherDrawer || isOtherSelected }"
        role="radio"
        :aria-checked="showOtherDrawer || isOtherSelected"
        @click="selectOtherTrigger"
      >
        <span class="radio-dot"><span class="radio-dot__inner" /></span>
        <span class="option-card__body">
          <div class="option-card__title">{{ t('otherLanguages') }}</div>
          <div class="option-card__sub">{{ t('otherLanguagesSub') }}</div>
        </span>
      </button>
    </div>

    <div v-if="showOtherDrawer" class="other-lang-grid">
      <button
        v-for="lang in otherLanguages"
        :key="lang.code"
        type="button"
        class="other-lang-chip"
        :class="{ 'other-lang-chip--active': selectedCode === lang.code }"
        @click="selectOther(lang.code)"
      >
        <strong>{{ lang.nativeName }}</strong>
        <span>{{ lang.englishName }}</span>
      </button>
    </div>

    <p class="footnote">{{ t('languageNote') }}</p>

    <div class="footer-actions">
      <button id="btn-language-continue" type="button" class="btn btn--primary" @click="handleContinue">
        {{ t('continue') }}
      </button>

      <div class="quick-links">
        <NuxtLink to="/browse" class="quick-link">
          {{ t('previewFirst') }} ({{ me?.stats.totalActive ?? 12 }}+)
        </NuxtLink>
        <span class="quick-link__dot">·</span>
        <NuxtLink to="/verify?mode=login" class="quick-link">
          {{ t('alreadyRegistered') }}
        </NuxtLink>
      </div>
    </div>
  </main>
</template>

<style scoped>
.other-lang-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin-top: 12px;
}

.other-lang-chip {
  padding: 10px 12px;
  border-radius: 12px;
  border: 1.5px solid var(--border-subtle);
  background: var(--bg-surface);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  cursor: pointer;
  transition: all 0.15s ease;
}

.other-lang-chip strong {
  font-size: 0.94rem;
  color: var(--text-primary);
}

.other-lang-chip span {
  font-size: 0.78rem;
  color: var(--text-secondary);
}

.other-lang-chip--active {
  border-color: var(--brand-primary);
  background: var(--bg-tint);
}

.quick-links {
  margin-top: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 0.86rem;
}

.quick-link {
  font-weight: 600;
  color: var(--brand-primary);
}

.quick-link__dot {
  color: var(--text-muted);
}
</style>
