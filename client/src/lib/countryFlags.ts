/**
 * Map country names (as used in onboarding) to ISO 3166-1 alpha-2 codes for flag emoji.
 */
const COUNTRY_TO_ISO: Record<string, string> = {
  Afghanistan: 'AF',
  Albania: 'AL',
  Algeria: 'DZ',
  Argentina: 'AR',
  Australia: 'AU',
  Austria: 'AT',
  Bangladesh: 'BD',
  Belgium: 'BE',
  Brazil: 'BR',
  Canada: 'CA',
  Chile: 'CL',
  China: 'CN',
  Colombia: 'CO',
  Croatia: 'HR',
  'Czech Republic': 'CZ',
  Denmark: 'DK',
  Egypt: 'EG',
  Ethiopia: 'ET',
  Finland: 'FI',
  France: 'FR',
  Germany: 'DE',
  Ghana: 'GH',
  Greece: 'GR',
  Hungary: 'HU',
  India: 'IN',
  Indonesia: 'ID',
  Iran: 'IR',
  Iraq: 'IQ',
  Ireland: 'IE',
  Israel: 'IL',
  Italy: 'IT',
  Japan: 'JP',
  Jordan: 'JO',
  Kenya: 'KE',
  Malaysia: 'MY',
  Mexico: 'MX',
  Morocco: 'MA',
  Netherlands: 'NL',
  'New Zealand': 'NZ',
  Nigeria: 'NG',
  Norway: 'NO',
  Pakistan: 'PK',
  Peru: 'PE',
  Philippines: 'PH',
  Poland: 'PL',
  Portugal: 'PT',
  Romania: 'RO',
  Russia: 'RU',
  'Saudi Arabia': 'SA',
  'South Africa': 'ZA',
  'South Korea': 'KR',
  Spain: 'ES',
  'Sri Lanka': 'LK',
  Sweden: 'SE',
  Switzerland: 'CH',
  Tanzania: 'TZ',
  Thailand: 'TH',
  Turkey: 'TR',
  Uganda: 'UG',
  Ukraine: 'UA',
  'United Arab Emirates': 'AE',
  'United Kingdom': 'GB',
  'United States': 'US',
  Venezuela: 'VE',
  Vietnam: 'VN',
  Zimbabwe: 'ZW',
}

/**
 * Returns the flag emoji for a country name (e.g. "United States" -> "🇺🇸").
 * Falls back to the country name only if no mapping exists.
 */
export function getCountryFlag(countryName: string | null | undefined): string {
  if (!countryName || !countryName.trim()) return ''
  const code = COUNTRY_TO_ISO[countryName.trim()]
  if (!code) return ''
  // Regional indicator symbols: A = U+1F1E6, so letter N = U+1F1E6 + (N - A)
  return String.fromCodePoint(
    ...code.toUpperCase().split('').map((c) => 0x1f1e6 + (c.charCodeAt(0) - 65))
  )
}

/**
 * Returns display string: "🇺🇸 United States" or just country name if no flag.
 */
export function getCountryFlagAndName(countryName: string | null | undefined): string {
  if (!countryName || !countryName.trim()) return ''
  const flag = getCountryFlag(countryName)
  return flag ? `${flag} ${countryName.trim()}` : countryName.trim()
}
