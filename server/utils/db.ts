import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  CASTES_BY_RELIGION,
  COUNTRIES,
  RELIGIONS,
  formatIncomeDisplay
} from '../../shared/data/catalogs'

let dbInstance: DatabaseSync | null = null

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance

  const config = useRuntimeConfig()
  const dbPath = resolve(String(config.databasePath || './data/biodata.db'))
  mkdirSync(dirname(dbPath), { recursive: true })

  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')

  initSchema(db)
  seedReferenceTables(db)

  if (config.seedDemoData) {
    seedIfEmpty(db)
  }

  dbInstance = db
  return db
}

function ensureColumn(db: DatabaseSync, table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`)
  }
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      paid INTEGER NOT NULL DEFAULT 0,
      payment_id TEXT,
      payment_method TEXT,
      paid_at TEXT,
      plan_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS otp_codes (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      code TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_codes(email);

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS admin_sessions (
      token TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price_inr INTEGER NOT NULL,
      duration_days INTEGER NOT NULL DEFAULT 0,
      daily_contact_limit INTEGER NOT NULL DEFAULT 15,
      features_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_default INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS religions (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS castes (
      id TEXT PRIMARY KEY,
      religion_id TEXT NOT NULL REFERENCES religions(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      UNIQUE (religion_id, name)
    );
    CREATE INDEX IF NOT EXISTS idx_castes_religion ON castes(religion_id);

    CREATE TABLE IF NOT EXISTS countries (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      dial_code TEXT NOT NULL DEFAULT '+91',
      currency TEXT NOT NULL DEFAULT 'INR',
      currency_symbol TEXT NOT NULL DEFAULT '₹',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS states (
      id TEXT PRIMARY KEY,
      country_id TEXT NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      UNIQUE (country_id, name)
    );
    CREATE INDEX IF NOT EXISTS idx_states_country ON states(country_id);

    CREATE TABLE IF NOT EXISTS cities (
      id TEXT PRIMARY KEY,
      state_id TEXT NOT NULL REFERENCES states(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      UNIQUE (state_id, name)
    );
    CREATE INDEX IF NOT EXISTS idx_cities_state ON cities(state_id);

    CREATE TABLE IF NOT EXISTS biodatas (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      first_name TEXT NOT NULL,
      surname TEXT NOT NULL,
      gender TEXT NOT NULL,
      dob TEXT NOT NULL,
      marital_status TEXT NOT NULL DEFAULT 'Never married',
      height TEXT NOT NULL DEFAULT '',
      managed_by TEXT NOT NULL DEFAULT 'Parents',
      religion TEXT NOT NULL,
      caste TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL,
      state TEXT NOT NULL,
      city TEXT NOT NULL,
      education TEXT NOT NULL,
      occupation TEXT NOT NULL,
      income_amount INTEGER NOT NULL DEFAULT 0,
      income_currency TEXT NOT NULL DEFAULT 'INR',
      income_display TEXT NOT NULL DEFAULT '',
      preference TEXT NOT NULL DEFAULT '',
      phone_code TEXT NOT NULL DEFAULT '+91',
      phone TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      contact_privacy TEXT NOT NULL DEFAULT 'direct',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_biodatas_filters ON biodatas(is_active, gender, religion, caste, country, state, city);

    CREATE TABLE IF NOT EXISTS shortlists (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      biodata_id TEXT NOT NULL REFERENCES biodatas(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, biodata_id)
    );

    CREATE TABLE IF NOT EXISTS contact_views (
      id TEXT PRIMARY KEY,
      viewer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      biodata_id TEXT NOT NULL REFERENCES biodatas(id) ON DELETE CASCADE,
      viewed_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (viewer_user_id, biodata_id, viewed_date)
    );

    CREATE TABLE IF NOT EXISTS contact_requests (
      id TEXT PRIMARY KEY,
      requester_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_biodata_id TEXT NOT NULL REFERENCES biodatas(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (requester_user_id, target_biodata_id)
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      reporter_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      biodata_id TEXT NOT NULL REFERENCES biodatas(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `)

  // Safe migration for existing databases deployed before admin plans
  ensureColumn(db, 'users', 'plan_id', 'TEXT')
}

function seedReferenceTables(db: DatabaseSync) {
  const config = useRuntimeConfig()
  const now = new Date().toISOString()

  // 1. Seed default app_settings
  const defaultSettings: Record<string, string> = {
    app_name: 'ShaadiPaper',
    support_email: 'support@shaadipaper.com',
    support_whatsapp: '',
    daily_contact_limit: String(config.dailyContactLimit || 15),
    default_language: 'en',
    announcement_banner: '',
    maintenance_mode: 'false'
  }
  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)'
  )
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v, now)
  }
  // Smoothly migrate unmodified initial BioData defaults to ShaadiPaper on existing deployments
  db.prepare("UPDATE app_settings SET value = 'ShaadiPaper', updated_at = ? WHERE key = 'app_name' AND value = 'BioData'").run(now)
  db.prepare("UPDATE app_settings SET value = 'support@shaadipaper.com', updated_at = ? WHERE key = 'support_email' AND value = 'support@biodata.app'").run(now)
  db.prepare("UPDATE biodatas SET contact_privacy = 'direct' WHERE contact_privacy != 'direct'").run()

  // 2. Seed default plans if empty
  const planCount = (db.prepare('SELECT COUNT(*) as count FROM plans').get() as { count: number }).count
  if (planCount === 0) {
    const basePrice = Number(config.listingPriceInr || 499)
    const baseLimit = Number(config.dailyContactLimit || 15)
    const insertPlan = db.prepare(`
      INSERT INTO plans (
        id, code, name, description, price_inr, duration_days, daily_contact_limit,
        features_json, is_active, is_default, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    insertPlan.run(
      randomUUID(),
      'standard-listing',
      'Biodata Listing',
      'One payment, and you can browse every biodata.',
      basePrice,
      0,
      baseLimit,
      JSON.stringify([
        'Your biodata is visible to others',
        'Browse all biodata with filters',
        'Edit or pause your biodata any time'
      ]),
      1,
      1,
      1,
      now,
      now
    )

    insertPlan.run(
      randomUUID(),
      'family-plus',
      'Family Priority',
      'Higher daily contact quota for active families.',
      Math.max(basePrice * 2 - 99, 899),
      0,
      40,
      JSON.stringify([
        'Everything in Biodata Listing',
        'Up to 40 contact views per day',
        'Priority listing placement in search'
      ]),
      0,
      0,
      2,
      now,
      now
    )
  }

  // 3. Seed religions & castes if empty
  const religionCount = (db.prepare('SELECT COUNT(*) as count FROM religions').get() as { count: number }).count
  if (religionCount === 0) {
    const insertReligion = db.prepare(
      'INSERT INTO religions (id, name, sort_order, is_active) VALUES (?, ?, ?, 1)'
    )
    const insertCaste = db.prepare(
      'INSERT OR IGNORE INTO castes (id, religion_id, name, is_active) VALUES (?, ?, ?, 1)'
    )

    RELIGIONS.forEach((relName, idx) => {
      const relId = randomUUID()
      insertReligion.run(relId, relName, idx + 1)
      const castes = CASTES_BY_RELIGION[relName] || []
      for (const casteName of castes) {
        insertCaste.run(randomUUID(), relId, casteName)
      }
    })
  }

  // 4. Seed countries, states & cities if empty
  const countryCount = (db.prepare('SELECT COUNT(*) as count FROM countries').get() as { count: number }).count
  if (countryCount === 0) {
    const insertCountry = db.prepare(
      'INSERT INTO countries (id, name, dial_code, currency, currency_symbol, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)'
    )
    const insertState = db.prepare(
      'INSERT OR IGNORE INTO states (id, country_id, name, is_active) VALUES (?, ?, ?, 1)'
    )
    const insertCity = db.prepare(
      'INSERT OR IGNORE INTO cities (id, state_id, name, is_active) VALUES (?, ?, ?, 1)'
    )

    COUNTRIES.forEach((c, idx) => {
      const countryId = randomUUID()
      insertCountry.run(countryId, c.name, c.dialCode, c.currency, c.currencySymbol, idx + 1)
      for (const [stateName, cities] of Object.entries(c.states)) {
        const stateId = randomUUID()
        insertState.run(stateId, countryId, stateName)
        for (const cityName of cities) {
          insertCity.run(randomUUID(), stateId, cityName)
        }
      }
    })
  }
}

export function getSettingsMap(): Record<string, string> {
  const db = getDb()
  const rows = db.prepare('SELECT key, value FROM app_settings').all() as Array<{
    key: string
    value: string
  }>
  const map: Record<string, string> = {}
  for (const r of rows) map[r.key] = r.value
  return map
}

export function getEffectiveDailyContactLimit(userId?: string): number {
  const db = getDb()
  const settings = getSettingsMap()
  let limit = Number(settings.daily_contact_limit || useRuntimeConfig().dailyContactLimit || 15)

  if (userId) {
    const row = db
      .prepare(
        `SELECT p.daily_contact_limit
         FROM users u
         JOIN plans p ON p.id = u.plan_id
         WHERE u.id = ?`
      )
      .get(userId) as { daily_contact_limit: number } | undefined
    if (row?.daily_contact_limit && row.daily_contact_limit > 0) {
      limit = row.daily_contact_limit
    }
  }
  return limit
}

interface SeedProfile {
  firstName: string
  surname: string
  gender: 'Female' | 'Male'
  dob: string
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
  incomeAmount: number
  incomeCurrency: string
  preference: string
  phoneCode: string
  phone: string
  email: string
  contactPrivacy: 'direct' | 'request'
}

const SEED_PROFILES: SeedProfile[] = [
  {
    firstName: 'Simran',
    surname: 'Sidhu',
    gender: 'Female',
    dob: '1999-05-14',
    maritalStatus: 'Never married',
    height: `5'5" (165 cm)`,
    managedBy: 'Parents',
    religion: 'Sikh',
    caste: 'Jatt',
    country: 'India',
    state: 'Punjab',
    city: 'Ludhiana',
    education: 'M.Sc.',
    occupation: 'School teacher',
    incomeAmount: 600000,
    incomeCurrency: 'INR',
    preference: 'Looking for a well-educated, family-oriented Sikh match from Punjab or Chandigarh with mutual respect and simple values.',
    phoneCode: '+91',
    phone: '9814021890',
    email: 'simran.sidhu.family@example.com',
    contactPrivacy: 'direct'
  },
  {
    firstName: 'Rohit',
    surname: 'Sharma',
    gender: 'Male',
    dob: '1997-08-22',
    maritalStatus: 'Never married',
    height: `5'10" (178 cm)`,
    managedBy: 'Self',
    religion: 'Hindu',
    caste: 'Brahmin',
    country: 'India',
    state: 'Rajasthan',
    city: 'Jaipur',
    education: 'B.Tech',
    occupation: 'Software engineer',
    incomeAmount: 1400000,
    incomeCurrency: 'INR',
    preference: 'Seeking an understanding, career-friendly partner who values family warmth and honest communication. Open to Jaipur, NCR, or Pune.',
    phoneCode: '+91',
    phone: '9829054123',
    email: 'rohit.sharma.jaipur@example.com',
    contactPrivacy: 'direct'
  },
  {
    firstName: 'Harleen',
    surname: 'Brar',
    gender: 'Female',
    dob: '2000-02-11',
    maritalStatus: 'Never married',
    height: `5'4" (163 cm)`,
    managedBy: 'Parents',
    religion: 'Sikh',
    caste: 'Jatt',
    country: 'India',
    state: 'Punjab',
    city: 'Patiala',
    education: 'B.Com',
    occupation: 'Accountant',
    incomeAmount: 450000,
    incomeCurrency: 'INR',
    preference: 'Well-settled, teetotaler Sikh groom from a respected family in Punjab, Tricity, or Canada. Father is a retired bank officer.',
    phoneCode: '+91',
    phone: '9876133204',
    email: 'brar.patiala@example.com',
    contactPrivacy: 'direct'
  },
  {
    firstName: 'Gurpreet',
    surname: 'Gill',
    gender: 'Male',
    dob: '1996-11-04',
    maritalStatus: 'Never married',
    height: `6'0" (183 cm)`,
    managedBy: 'Parents',
    religion: 'Sikh',
    caste: 'Jatt',
    country: 'Canada',
    state: 'Ontario',
    city: 'Brampton',
    education: 'MBA',
    occupation: 'Logistics Manager',
    incomeAmount: 98000,
    incomeCurrency: 'CAD',
    preference: 'Canadian PR holder originally from Jalandhar. Looking for an educated, caring partner open to settling in Greater Toronto Area.',
    phoneCode: '+1',
    phone: '9055550192',
    email: 'gill.family.brampton@example.com',
    contactPrivacy: 'direct'
  },
  {
    firstName: 'Ananya',
    surname: 'Verma',
    gender: 'Female',
    dob: '1998-09-19',
    maritalStatus: 'Never married',
    height: `5'3" (160 cm)`,
    managedBy: 'Self',
    religion: 'Hindu',
    caste: 'Kayastha',
    country: 'India',
    state: 'Delhi',
    city: 'New Delhi',
    education: 'MBA (Finance)',
    occupation: 'Senior Financial Analyst',
    incomeAmount: 1650000,
    incomeCurrency: 'INR',
    preference: 'Looking for an open-minded, progressive partner based in Delhi NCR, Bengaluru, or Mumbai. Caste no bar for the right match.',
    phoneCode: '+91',
    phone: '9811076432',
    email: 'ananya.verma.delhi@example.com',
    contactPrivacy: 'direct'
  },
  {
    firstName: 'Arjun',
    surname: 'Patel',
    gender: 'Male',
    dob: '1997-03-28',
    maritalStatus: 'Never married',
    height: `5'9" (175 cm)`,
    managedBy: 'Parents',
    religion: 'Hindu',
    caste: 'Patel / Patidar',
    country: 'India',
    state: 'Gujarat',
    city: 'Ahmedabad',
    education: 'Chartered Accountant (CA)',
    occupation: 'Practice & Tax Consultant',
    incomeAmount: 1800000,
    incomeCurrency: 'INR',
    preference: 'Vegetarian, close-knit joint family in Ahmedabad. Looking for an educated, grounded bride who appreciates both modern goals and traditions.',
    phoneCode: '+91',
    phone: '9825044918',
    email: 'patel.ahmedabad@example.com',
    contactPrivacy: 'direct'
  },
  {
    firstName: 'Meera',
    surname: 'Kulkarni',
    gender: 'Female',
    dob: '1998-12-07',
    maritalStatus: 'Never married',
    height: `5'4" (163 cm)`,
    managedBy: 'Parents',
    religion: 'Hindu',
    caste: 'Brahmin',
    country: 'India',
    state: 'Maharashtra',
    city: 'Pune',
    education: 'B.Arch',
    occupation: 'Architect',
    incomeAmount: 1100000,
    incomeCurrency: 'INR',
    preference: 'Seeking a kind, well-educated partner in Pune or Mumbai who values simplicity, travel, and family support.',
    phoneCode: '+91',
    phone: '9822089134',
    email: 'kulkarni.pune@example.com',
    contactPrivacy: 'direct'
  },
  {
    firstName: 'Zaid',
    surname: 'Siddiqui',
    gender: 'Male',
    dob: '1996-06-15',
    maritalStatus: 'Never married',
    height: `5'11" (180 cm)`,
    managedBy: 'Self',
    religion: 'Muslim',
    caste: 'Sunni',
    country: 'India',
    state: 'Telangana',
    city: 'Hyderabad',
    education: 'M.Tech (CS)',
    occupation: 'Product Manager',
    incomeAmount: 2200000,
    incomeCurrency: 'INR',
    preference: 'Looking for an educated, respectful partner from a warm family. Prefer Hyderabad, Bengaluru, or UAE.',
    phoneCode: '+91',
    phone: '9848071255',
    email: 'zaid.siddiqui.hyd@example.com',
    contactPrivacy: 'direct'
  },
  {
    firstName: 'Jaspreet',
    surname: 'Kaur',
    gender: 'Female',
    dob: '1997-10-30',
    maritalStatus: 'Never married',
    height: `5'6" (168 cm)`,
    managedBy: 'Sibling',
    religion: 'Sikh',
    caste: 'Khatri',
    country: 'United Kingdom',
    state: 'England',
    city: 'London',
    education: 'M.Sc. Data Science',
    occupation: 'Data Analyst',
    incomeAmount: 54000,
    incomeCurrency: 'GBP',
    preference: 'Warm, grounded Sikh family originally from Amritsar. Seeking an educated Sikh partner settled in the UK or open to relocating.',
    phoneCode: '+44',
    phone: '7700900412',
    email: 'kaur.family.uk@example.com',
    contactPrivacy: 'direct'
  },
  {
    firstName: 'Siddharth',
    surname: 'Jain',
    gender: 'Male',
    dob: '1995-04-18',
    maritalStatus: 'Never married',
    height: `5'9" (175 cm)`,
    managedBy: 'Parents',
    religion: 'Jain',
    caste: 'Digambar',
    country: 'India',
    state: 'Maharashtra',
    city: 'Mumbai',
    education: 'B.Com, MBA',
    occupation: 'Textile Business',
    incomeAmount: 2500000,
    incomeCurrency: 'INR',
    preference: 'Pure vegetarian family settled in Mumbai for 3 generations. Looking for a warm, educated Jain match.',
    phoneCode: '+91',
    phone: '9820165320',
    email: 'jain.mumbai.family@example.com',
    contactPrivacy: 'direct'
  },
  {
    firstName: 'Priya',
    surname: 'Nair',
    gender: 'Female',
    dob: '1996-07-23',
    maritalStatus: 'Divorced',
    height: `5'5" (165 cm)`,
    managedBy: 'Self',
    religion: 'Hindu',
    caste: 'Nair',
    country: 'India',
    state: 'Karnataka',
    city: 'Bengaluru',
    education: 'MBBS, MD',
    occupation: 'Pediatrician',
    incomeAmount: 2100000,
    incomeCurrency: 'INR',
    preference: 'Independent, empathetic doctor looking for a mature, respectful companion (no kids). Open across South India and metros.',
    phoneCode: '+91',
    phone: '9845032198',
    email: 'dr.priya.nair@example.com',
    contactPrivacy: 'direct'
  },
  {
    firstName: 'Manpreet',
    surname: 'Sandhu',
    gender: 'Male',
    dob: '1998-01-09',
    maritalStatus: 'Never married',
    height: `5'11" (180 cm)`,
    managedBy: 'Parents',
    religion: 'Sikh',
    caste: 'Jatt',
    country: 'India',
    state: 'Punjab',
    city: 'Mohali',
    education: 'B.Tech (Civil)',
    occupation: 'Government Engineer',
    incomeAmount: 1050000,
    incomeCurrency: 'INR',
    preference: 'Simple, educated Sikh family with own house in Mohali. Looking for a caring, educated bride from Punjab or Chandigarh.',
    phoneCode: '+91',
    phone: '9815549012',
    email: 'sandhu.mohali@example.com',
    contactPrivacy: 'direct'
  }
]

function seedIfEmpty(db: DatabaseSync) {
  const row = db.prepare('SELECT COUNT(*) as count FROM biodatas').get() as { count: number }
  if (row.count > 0) return

  const insertUser = db.prepare(`
    INSERT INTO users (id, email, language, paid, payment_id, payment_method, paid_at, created_at)
    VALUES (?, ?, 'en', 1, ?, 'upi', ?, ?)
  `)

  const insertBiodata = db.prepare(`
    INSERT INTO biodatas (
      id, user_id, first_name, surname, gender, dob, marital_status, height, managed_by,
      religion, caste, country, state, city, education, occupation,
      income_amount, income_currency, income_display, preference,
      phone_code, phone, contact_email, contact_privacy, is_active, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
  `)

  const now = new Date()
  for (let i = 0; i < SEED_PROFILES.length; i++) {
    const p = SEED_PROFILES[i]!
    const ts = new Date(now.getTime() - i * 3600 * 1000 * 6).toISOString()
    const userId = randomUUID()
    const biodataId = randomUUID()

    insertUser.run(userId, p.email, `seed_pay_${i + 1}`, ts, ts)
    insertBiodata.run(
      biodataId,
      userId,
      p.firstName,
      p.surname,
      p.gender,
      p.dob,
      p.maritalStatus,
      p.height,
      p.managedBy,
      p.religion,
      p.caste,
      p.country,
      p.state,
      p.city,
      p.education,
      p.occupation,
      p.incomeAmount,
      p.incomeCurrency,
      formatIncomeDisplay(p.incomeAmount, p.country),
      p.preference,
      p.phoneCode,
      p.phone,
      p.email,
      p.contactPrivacy,
      ts,
      ts
    )
  }
}
