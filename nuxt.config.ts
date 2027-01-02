const siteUrl = (process.env.SITE_URL || 'https://shaadipaper.com').replace(/\/$/, '')

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },

  css: ['~/assets/css/main.css'],

  app: {
    head: {
      title: 'ShaadiPaper — Simple, Private Matrimonial Biodata Directory',
      htmlAttrs: { lang: 'en' },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'application-name', content: 'ShaadiPaper' },
        { name: 'apple-mobile-web-app-title', content: 'ShaadiPaper' },
        { name: 'author', content: 'ShaadiPaper' },
        {
          name: 'description',
          content:
            'Create your matrimonial biodata on one clean page, pay once, and browse verified families across India and abroad on ShaadiPaper — zero subscriptions, built-in phone privacy.'
        },
        {
          name: 'keywords',
          content:
            'ShaadiPaper, matrimonial biodata, marriage biodata directory, Indian matrimony, Punjabi matrimony, Sikh biodata, Hindu biodata, NRI matrimony, pay once matrimony'
        },
        { name: 'theme-color', content: '#0F5C5C' },
        { name: 'robots', content: 'index, follow' },
        // Open Graph
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'ShaadiPaper' },
        { property: 'og:url', content: `${siteUrl}/` },
        { property: 'og:title', content: 'ShaadiPaper — Simple, Private Matrimonial Biodata Directory' },
        {
          property: 'og:description',
          content:
            'One simple biodata. One fair payment. Zero subscriptions. Browse verified families across India and abroad with built-in phone privacy.'
        },
        { property: 'og:image', content: `${siteUrl}/og-image.svg` },
        { property: 'og:locale', content: 'en_IN' },
        // Twitter / X
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: 'ShaadiPaper — Simple, Private Matrimonial Biodata Directory' },
        {
          name: 'twitter:description',
          content:
            'One simple biodata. One fair payment. Zero subscriptions. Browse verified families across India and abroad.'
        },
        { name: 'twitter:image', content: `${siteUrl}/og-image.svg` }
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'canonical', href: `${siteUrl}/` },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,500;0,6..72,600;0,6..72,700;1,6..72,500&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Sans+Gurmukhi:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap'
        }
      ]
    }
  },

  runtimeConfig: {
    databasePath: process.env.DATABASE_PATH || './data/biodata.db',
    sessionSecret: process.env.SESSION_SECRET || 'biodata-mvp-dev-secret-change-me',
    listingPriceInr: Number(process.env.LISTING_PRICE_INR || 499),
    seedDemoData: process.env.SEED_DEMO_DATA !== 'false',
    dailyContactLimit: Number(process.env.DAILY_CONTACT_LIMIT || 15),
    smtpHost: process.env.SMTP_HOST || '',
    smtpPort: Number(process.env.SMTP_PORT || 587),
    smtpUser: process.env.SMTP_USER || '',
    smtpPass: process.env.SMTP_PASS || '',
    smtpFrom: process.env.SMTP_FROM || 'ShaadiPaper <no-reply@shaadipaper.com>',
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
    adminEmail: process.env.ADMIN_EMAIL || 'admin@shaadipaper.com',
    adminPassword: process.env.ADMIN_PASSWORD || 'admin1234',
    public: {
      appName: 'ShaadiPaper',
      siteUrl,
      listingPriceInr: Number(process.env.LISTING_PRICE_INR || 499),
      razorpayEnabled: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      razorpayKeyId: process.env.RAZORPAY_KEY_ID || ''
    }
  },

  nitro: {
    externals: {
      external: ['node:sqlite']
    }
  }
})
