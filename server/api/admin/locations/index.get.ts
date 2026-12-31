import { requireAdmin } from '../../../utils/adminAuth'
import { getDb } from '../../../utils/db'

export default defineEventHandler((event) => {
  requireAdmin(event)
  const db = getDb()

  const countries = db
    .prepare(
      'SELECT id, name, dial_code, currency, currency_symbol, sort_order, is_active FROM countries ORDER BY sort_order ASC, name ASC'
    )
    .all() as Array<Record<string, any>>

  const states = db
    .prepare('SELECT id, country_id, name, is_active FROM states ORDER BY name ASC')
    .all() as Array<{ id: string; country_id: string; name: string; is_active: number }>

  const cities = db
    .prepare('SELECT id, state_id, name, is_active FROM cities ORDER BY name ASC')
    .all() as Array<{ id: string; state_id: string; name: string; is_active: number }>

  const citiesByState = new Map<string, Array<{ id: string; name: string; isActive: boolean }>>()
  for (const ci of cities) {
    const arr = citiesByState.get(ci.state_id) || []
    arr.push({ id: ci.id, name: ci.name, isActive: Boolean(ci.is_active) })
    citiesByState.set(ci.state_id, arr)
  }

  const statesByCountry = new Map<
    string,
    Array<{ id: string; name: string; isActive: boolean; cities: Array<{ id: string; name: string; isActive: boolean }> }>
  >()
  for (const st of states) {
    const arr = statesByCountry.get(st.country_id) || []
    arr.push({
      id: st.id,
      name: st.name,
      isActive: Boolean(st.is_active),
      cities: citiesByState.get(st.id) || []
    })
    statesByCountry.set(st.country_id, arr)
  }

  return {
    items: countries.map((c) => ({
      id: c.id,
      name: c.name,
      dialCode: c.dial_code,
      currency: c.currency,
      currencySymbol: c.currency_symbol,
      sortOrder: Number(c.sort_order),
      isActive: Boolean(c.is_active),
      states: statesByCountry.get(c.id) || []
    }))
  }
})
