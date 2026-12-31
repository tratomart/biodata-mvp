export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },

  css: ['~/assets/css/main.css'],

  app: {
    head: {
      title: 'BioData — Simple, Private Matrimonial Biodata Directory',
      htmlAttrs: { lang: 'en' },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        {
          name: 'description',
          content: 'A clean, pay-once matrimonial biodata directory for India and the diaspora. List your biodata once, filter with clarity, and connect with privacy.'
        },
        { name: 'theme-color', content: '#0F5C5C' }
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Sans+Gurmukhi:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap'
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
    smtpFrom: process.env.SMTP_FROM || 'BioData <no-reply@biodata.local>',
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
    adminEmail: process.env.ADMIN_EMAIL || 'admin@biodata.app',
    adminPassword: process.env.ADMIN_PASSWORD || 'admin1234',
    public: {
      appName: 'BioData',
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
