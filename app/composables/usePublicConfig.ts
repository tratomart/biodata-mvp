export interface PublicPlan {
  id: string
  code: string
  name: string
  description: string
  priceInr: number
  durationDays: number
  dailyContactLimit: number
  features: string[]
  isDefault: boolean
  sortOrder: number
}

export interface PublicConfig {
  settings: {
    appName: string
    supportEmail: string
    supportWhatsapp: string
    dailyContactLimit: number
    defaultLanguage: string
    announcementBanner: string
    maintenanceMode: boolean
  }
  defaultPlanPriceInr: number
  plans: PublicPlan[]
  religions: Array<{ id: string; name: string; castes: string[] }>
  countries: Array<{
    id: string
    name: string
    dialCode: string
    currency: string
    currencySymbol: string
    states: Record<string, string[]>
  }>
}

export function usePublicConfig() {
  return useFetch<PublicConfig>('/api/config/public', {
    key: 'biodata-public-config'
  })
}
