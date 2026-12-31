export interface MeResponse {
  authenticated: boolean
  user: {
    id: string
    email: string
    language: string
    paid: boolean
    payment_id: string | null
    payment_method: string | null
    paid_at: string | null
  } | null
  biodata: {
    id: string
    firstName: string
    surname: string
    initials: string
    gender: 'Female' | 'Male'
    dob: string
    age: number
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
    incomeDisplay: string
    preference: string
    phoneCode: string
    phone: string
    contactEmail: string
    contactPrivacy: 'direct' | 'request'
    isActive: boolean
    updatedAt: string
  } | null
  stats: {
    totalActive: number
    dailyViewsUsed: number
    dailyViewsLimit: number
    pendingIncomingRequests: number
  }
}

export function useAuth() {
  const me = useState<MeResponse | null>('biodata_me', () => null)
  const loading = useState<boolean>('biodata_me_loading', () => false)
  const { setLocale } = useI18n()

  async function fetchMe(force = false): Promise<MeResponse> {
    if (me.value && !force) return me.value
    loading.value = true
    try {
      const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined
      const data = await $fetch<MeResponse>('/api/auth/me', { headers })
      me.value = data
      if (data.user?.language) {
        setLocale(data.user.language)
      }
      return data
    } finally {
      loading.value = false
    }
  }

  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' })
    me.value = null
    await fetchMe(true)
  }

  return {
    me,
    loading,
    fetchMe,
    logout
  }
}
