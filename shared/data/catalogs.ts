export interface LanguageOption {
  code: string
  nativeName: string
  englishName: string
  primary?: boolean
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', primary: true },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', primary: true },
  { code: 'en', nativeName: 'English', englishName: 'English', primary: true },
  { code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu' }
]

export const RELIGIONS = [
  'Hindu',
  'Sikh',
  'Muslim',
  'Christian',
  'Jain',
  'Buddhist',
  'Parsi',
  'No Religion / Open'
] as const

export const CASTES_BY_RELIGION: Record<string, string[]> = {
  Hindu: [
    'Brahmin',
    'Khatri',
    'Rajput',
    'Bania / Agarwal',
    'Kayastha',
    'Maratha',
    'Patel / Patidar',
    'Jat',
    'Arora',
    'Kamma',
    'Reddy',
    'Nair',
    'Iyer / Iyengar',
    'Yadav',
    'Vaishya',
    'No Caste Bar'
  ],
  Sikh: [
    'Jatt',
    'Khatri',
    'Arora',
    'Ramgarhia',
    'Saini',
    'Ahluwalia',
    'Gursikh',
    'Kamboj',
    'Labana',
    'No Caste Bar'
  ],
  Muslim: [
    'Sunni',
    'Shia',
    'Syed',
    'Sheikh',
    'Pathan',
    'Ansari',
    'Qureshi',
    'Bohra',
    'No Caste Bar'
  ],
  Christian: [
    'Roman Catholic',
    'Protestant',
    'Syrian Christian',
    'Orthodox',
    'Pentecostal',
    'No Caste Bar'
  ],
  Jain: [
    'Digambar',
    'Shwetambar',
    'Oswal',
    'Agarwal Jain',
    'Porwal',
    'No Caste Bar'
  ],
  Buddhist: ['Neo-Buddhist', 'Mahayana', 'Theravada', 'No Caste Bar'],
  Parsi: ['Parsi', 'Irani', 'No Caste Bar'],
  'No Religion / Open': ['No Caste Bar']
}

export interface CountryInfo {
  name: string
  dialCode: string
  currency: string
  currencySymbol: string
  states: Record<string, string[]>
}

export const COUNTRIES: CountryInfo[] = [
  {
    name: 'India',
    dialCode: '+91',
    currency: 'INR',
    currencySymbol: '₹',
    states: {
      Punjab: ['Ludhiana', 'Patiala', 'Amritsar', 'Jalandhar', 'Mohali', 'Bathinda', 'Chandigarh'],
      Delhi: ['New Delhi', 'South Delhi', 'Dwarka', 'Rohini'],
      Haryana: ['Gurugram', 'Faridabad', 'Panchkula', 'Karnal', 'Ambala', 'Hisar'],
      Rajasthan: ['Jaipur', 'Udaipur', 'Jodhpur', 'Kota', 'Ajmer'],
      Maharashtra: ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane'],
      Gujarat: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar'],
      Karnataka: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi'],
      'Uttar Pradesh': ['Noida', 'Lucknow', 'Kanpur', 'Ghaziabad', 'Varanasi', 'Agra'],
      'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Salem'],
      Telangana: ['Hyderabad', 'Warangal', 'Secunderabad'],
      'West Bengal': ['Kolkata', 'Siliguri', 'Durgapur'],
      'Himachal Pradesh': ['Shimla', 'Dharamshala', 'Solan', 'Mandi'],
      'Madhya Pradesh': ['Indore', 'Bhopal', 'Gwalior', 'Jabalpur'],
      Kerala: ['Kochi', 'Thiruvananthapuram', 'Kozhikode']
    }
  },
  {
    name: 'Canada',
    dialCode: '+1',
    currency: 'CAD',
    currencySymbol: 'CA$',
    states: {
      Ontario: ['Brampton', 'Mississauga', 'Toronto', 'Ottawa', 'Kitchener'],
      'British Columbia': ['Surrey', 'Vancouver', 'Abbotsford', 'Burnaby'],
      Alberta: ['Calgary', 'Edmonton']
    }
  },
  {
    name: 'United Kingdom',
    dialCode: '+44',
    currency: 'GBP',
    currencySymbol: '£',
    states: {
      England: ['London', 'Birmingham', 'Leicester', 'Manchester', 'Leeds', 'Slough'],
      Scotland: ['Glasgow', 'Edinburgh']
    }
  },
  {
    name: 'United States',
    dialCode: '+1',
    currency: 'USD',
    currencySymbol: '$',
    states: {
      California: ['San Jose', 'Fremont', 'San Francisco', 'Los Angeles', 'Sacramento'],
      Texas: ['Dallas', 'Houston', 'Austin'],
      'New Jersey': ['Edison', 'Jersey City', 'Princeton'],
      'New York': ['New York City', 'Queens', 'Buffalo'],
      Illinois: ['Chicago', 'Naperville']
    }
  },
  {
    name: 'Australia',
    dialCode: '+61',
    currency: 'AUD',
    currencySymbol: 'A$',
    states: {
      Victoria: ['Melbourne', 'Geelong'],
      'New South Wales': ['Sydney', 'Parramatta'],
      Queensland: ['Brisbane', 'Gold Coast']
    }
  },
  {
    name: 'UAE',
    dialCode: '+971',
    currency: 'AED',
    currencySymbol: 'AED ',
    states: {
      Dubai: ['Dubai'],
      'Abu Dhabi': ['Abu Dhabi'],
      Sharjah: ['Sharjah']
    }
  }
]

export const MARITAL_STATUSES = [
  'Never married',
  'Divorced',
  'Widowed',
  'Awaiting divorce'
] as const

export const MANAGED_BY_OPTIONS = [
  'Self',
  'Parents',
  'Sibling',
  'Relative'
] as const

export const HEIGHTS = [
  `4'10" (147 cm)`,
  `4'11" (150 cm)`,
  `5'0" (152 cm)`,
  `5'1" (155 cm)`,
  `5'2" (157 cm)`,
  `5'3" (160 cm)`,
  `5'4" (163 cm)`,
  `5'5" (165 cm)`,
  `5'6" (168 cm)`,
  `5'7" (170 cm)`,
  `5'8" (173 cm)`,
  `5'9" (175 cm)`,
  `5'10" (178 cm)`,
  `5'11" (180 cm)`,
  `6'0" (183 cm)`,
  `6'1" (185 cm)`,
  `6'2" (188 cm)`,
  `6'3" (191 cm)`,
  `6'4" (193 cm)`
] as const

export function getCountryInfo(countryName: string): CountryInfo {
  return COUNTRIES.find(c => c.name === countryName) ?? COUNTRIES[0]!
}

export function formatIncomeDisplay(amount: number, countryName: string): string {
  const country = getCountryInfo(countryName)
  if (!amount || amount <= 0) {
    return 'Not specified'
  }
  if (country.currency === 'INR') {
    if (amount < 10000) {
      return `₹ ${amount.toLocaleString('en-IN')}`
    }
    const lpa = amount / 100000
    const formatted = Number.isInteger(lpa) ? lpa.toString() : lpa.toFixed(1).replace(/\.0$/, '')
    return `₹ ${formatted} LPA`
  }
  return `${country.currencySymbol}${amount.toLocaleString('en-US')}/yr`
}

export function calculateAge(dob: string): number {
  const parts = dob.split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0
  const [year, month, day] = parts as [number, number, number]
  const today = new Date()
  let age = today.getFullYear() - year
  const monthDiff = today.getMonth() + 1 - month
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age--
  }
  return Math.max(18, age)
}

export function getInitials(firstName: string, surname: string): string {
  const f = (firstName || '').trim().charAt(0).toUpperCase()
  const s = (surname || '').trim().charAt(0).toUpperCase()
  return `${f}${s}` || 'BD'
}
