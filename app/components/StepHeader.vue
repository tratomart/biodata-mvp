<script setup lang="ts">
defineProps<{
  step: number
  backTo?: string
  showBrand?: boolean
}>()

const { t } = useI18n()
const router = useRouter()

function goBack(backTo?: string) {
  if (backTo) {
    router.push(backTo)
  } else {
    router.back()
  }
}
</script>

<template>
  <header class="step-header">
    <div class="step-header__top">
      <div v-if="showBrand" class="brand-lockup">
        <span class="brand-badge" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="3" width="16" height="18" rx="2.5" />
            <line x1="8" y1="8" x2="16" y2="8" />
            <line x1="8" y1="12" x2="16" y2="12" />
            <line x1="8" y1="16" x2="13" y2="16" />
          </svg>
        </span>
        <span>BioData</span>
      </div>
      <button
        v-else
        type="button"
        class="icon-btn"
        aria-label="Go back"
        @click="goBack(backTo)"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      <span class="step-label">{{ t('stepOf', { step }) }}</span>
    </div>

    <div class="progress-bars" role="progressbar" :aria-valuenow="step" aria-valuemin="1" aria-valuemax="4">
      <span
        v-for="i in 4"
        :key="i"
        class="progress-bar"
        :class="{ 'progress-bar--active': i <= step }"
      />
    </div>
  </header>
</template>
