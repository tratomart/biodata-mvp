import { getDb, getSettingsMap } from '../../utils/db'

export default defineEventHandler(() => {
  const db = getDb()
  const settings = getSettingsMap()

  const planRows = db
    .prepare(
      `SELECT id, code, name, description, price_inr, duration_days, daily_contact_limit,
              features_json, is_default, sort_order
       FROM plans
       WHERE is_active = 1
       ORDER BY sort_order ASC, price_inr ASC`
    )
    .all() as Array<Record<string, any>>

  const plans = planRows.map((p) => {
    let features: string[] = []
    try {
      const parsed = JSON.parse(p.features_json || '[]')
      if (Array.isArray(parsed)) features = parsed.map(String)
    } catch {
      features = []
    }
    return {
      id: p.id as string,
      code: p.code as string,
      name: p.name as string,
      description: p.description as string,
      priceInr: Number(p.price_inr),
      durationDays: Number(p.duration_days),
      dailyContactLimit: Number(p.daily_contact_limit),
      features,
      isDefault: Boolean(p.is_default),
      sortOrder: Number(p.sort_order)
    }
  })

  const religionRows = db
    .prepare('SELECT id, name FROM religions WHERE is_active = 1 ORDER BY sort_order ASC, name ASC')
    .all() as Array<{ id: string; name: string }>

  const casteRows = db
    .prepare('SELECT id, religion_id, name FROM castes WHERE is_active = 1 ORDER BY name ASC')
    .all() as Array<{ id: string; religion_id: string; name: string }>

  const castesByRelId = new Map<string, string[]>()
  for (const c of casteRows) {
    const arr = castesByRelId.get(c.religion_id) || []
    arr.push(c.name)
    castesByRelId.set(c.religion_id, arr)
  }

  const religions = religionRows.map((r) => ({
    id: r.id,
    name: r.name,
    castes: castesByRelId.get(r.id) || []
  }))

  const countryRows = db
    .prepare(
      'SELECT id, name, dial_code, currency, currency_symbol FROM countries WHERE is_active = 1 ORDER BY sort_order ASC, name ASC'
    )
    .all() as Array<{
    id: string
    name: string
    dial_code: string
    currency: string
    currency_symbol: string
  }>

  const stateRows = db
    .prepare('SELECT id, country_id, name FROM states WHERE is_active = 1 ORDER BY name ASC')
    .all() as Array<{ id: string; country_id: string; name: string }>

  const cityRows = db
    .prepare('SELECT id, state_id, name FROM cities WHERE is_active = 1 ORDER BY name ASC')
    .all() as Array<{ id: string; state_id: string; name: string }>

  const citiesByStateId = new Map<string, string[]>()
  for (const ci of cityRows) {
    const arr = citiesByStateId.get(ci.state_id) || []
    arr.push(ci.name)
    citiesByStateId.set(ci.state_id, arr)
  }

  const statesByCountryId = new Map<string, Record<string, string[]>>()
  for (const st of stateRows) {
    const map = statesByCountryId.get(st.country_id) || {}
    map[st.name] = citiesByStateId.get(st.id) || []
    statesByCountryId.set(st.country_id, map)
  }

  const countries = countryRows.map((c) => ({
    id: c.id,
    name: c.name,
    dialCode: c.dial_code,
    currency: c.currency,
    currencySymbol: c.currency_symbol,
    states: statesByCountryId.get(c.id) || {}
  }))

  const defaultPlan = plans.find((p) => p.isDefault) || plans[0] || null

  return {
    settings: {
      appName: settings.app_name || 'ShaadiPaper',
      supportEmail: settings.support_email || '',
      supportWhatsapp: settings.support_whatsapp || '',
      dailyContactLimit: Number(settings.daily_contact_limit || 15),
      defaultLanguage: settings.default_language || 'en',
      announcementBanner: settings.announcement_banner || '',
      maintenanceMode: settings.maintenance_mode === 'true'
    },
    defaultPlanPriceInr: defaultPlan?.priceInr ?? Number(useRuntimeConfig().listingPriceInr || 499),
    plans,
    religions,
    countries
  }
})
