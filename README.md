# ShaadiPaper (`shaadipaper.com`) — Full-Stack Nuxt MVP

A clean, multilingual, pay-once matrimonial biodata directory built with **Nuxt 4 (Vue 3 + TypeScript + Nitro)** and zero-dependency **SQLite (`node:sqlite`)**, deployed at **https://shaadipaper.com** on **Dokploy**.

## Features

- **4-Step Onboarding Flow**
  1. **Language picker (`/`)** — English, हिन्दी (Hindi), ਪੰਜਾਬੀ (Punjabi), plus regional language selector, returning-user login, and preview link.
  2. **Email OTP verification (`/verify`)** — 6-digit OTP with resend countdown, attempt throttling, SMTP delivery, and zero-config demo mode.
  3. **Single-page Biodata form (`/biodata`)** — Basic details (gender, DOB, height, marital status, managed by, religion, standardized caste), cascading address (India + NRI countries), education/work/income, partner preferences, and per-profile contact privacy control.
  4. **One-time Listing Payment (`/payment`)** — Configurable INR price (`LISTING_PRICE_INR`), UPI/Card/Netbanking selector, live Razorpay Checkout + HMAC verification, and zero-config demo checkout.
- **Browse Directory (`/browse`)**
  - Preview mode before paying (masked surnames & hidden phone numbers so new users can inspect pool size first).
  - Cascading filters: Gender, Age range, Religion, Caste, Country, State, City, and keyword search.
  - Full biodata detail sheet, WhatsApp summary copy, shortlist bookmarking, profile reporting, and privacy-protected contact reveals (daily rate limit + optional approval requests).
- **My Biodata & Settings (`/me`)**
  - Live listing preview, edit anytime, pause/resume visibility, approve/decline incoming contact requests, saved shortlist, and language settings.

## Local Development

```bash
pnpm install
cp .env.example .env
pnpm dev
```

Open `http://localhost:3000`.

> When `SMTP_HOST` and `RAZORPAY_KEY_ID` are left blank, the app runs in **Demo OTP** and **Demo Checkout** mode so you can test the entire end-to-end flow immediately.

## Deploy on Dokploy

### Option A — Application (Dockerfile) *(Recommended)*

1. In Dokploy, click **Create Service → Application** and connect this GitHub repository.
2. Under **Build Type**, select **Dockerfile** (uses the root `Dockerfile`, port `3000`).
3. Under **Advanced → Mounts**, add a **Volume Mount** so your SQLite database persists across redeploys:
   - **Volume Name:** `biodata-data`
   - **Mount Path:** `/app/data`
4. Under **Environment**, add:
   ```env
   DATABASE_PATH=/app/data/biodata.db
   COOKIE_SECURE=true
   SESSION_SECRET=your-long-random-secret
   LISTING_PRICE_INR=499
   DAILY_CONTACT_LIMIT=15
   SEED_DEMO_DATA=true
   ```
   *(Optionally add `SMTP_*` and `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` when ready to go live.)*
5. Attach your domain with HTTPS enabled (port `3000`) and click **Deploy**.
6. Health check endpoint: `GET /api/health`.

### Option B — Docker Compose

1. In Dokploy, create a **Compose** service linked to this repo (`docker-compose.yml`).
2. Configure environment variables from `.env.example` and deploy.
