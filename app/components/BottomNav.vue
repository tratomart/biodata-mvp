<script setup lang="ts">
const route = useRoute()
const { t } = useI18n()
const { me } = useAuth()

const pendingCount = computed(() => me.value?.stats.pendingIncomingRequests || 0)
</script>

<template>
  <nav class="bottom-nav" aria-label="Main navigation">
    <NuxtLink
      to="/browse"
      class="bottom-nav__item"
      :class="{ 'bottom-nav__item--active': route.path === '/browse' }"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="4" y="3" width="16" height="18" rx="2.5" />
        <line x1="8" y1="8" x2="16" y2="8" />
        <line x1="8" y1="12" x2="16" y2="12" />
        <line x1="8" y1="16" x2="13" y2="16" />
      </svg>
      <span>{{ t('navBrowse') }}</span>
    </NuxtLink>

    <NuxtLink
      to="/me"
      class="bottom-nav__item"
      :class="{ 'bottom-nav__item--active': route.path === '/me' }"
    >
      <span v-if="pendingCount > 0" class="nav-badge">{{ pendingCount }}</span>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
      <span>{{ t('navMyBiodata') }}</span>
    </NuxtLink>
  </nav>
</template>
