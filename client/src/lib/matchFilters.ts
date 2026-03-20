export type MatchFilters = {
  matchGender: string | null
  matchCountry: string | null
}

const MATCH_GENDER_KEY = 'oolo_match_gender'
const MATCH_COUNTRY_KEY = 'oolo_match_country'

function normalizePref(value: string | null | undefined): string | null {
  const v = value?.trim()
  if (!v) return null // treat missing/empty as "Any"
  return v
}

export function getMatchFilters(): MatchFilters {
  try {
    if (typeof window === 'undefined') return { matchGender: null, matchCountry: null }
    return {
      matchGender: normalizePref(window.localStorage.getItem(MATCH_GENDER_KEY)),
      matchCountry: normalizePref(window.localStorage.getItem(MATCH_COUNTRY_KEY)),
    }
  } catch {
    return { matchGender: null, matchCountry: null }
  }
}

export function setMatchFilters(filters: Partial<MatchFilters>): void {
  try {
    if (typeof window === 'undefined') return

    if (filters.matchGender !== undefined) {
      const genderToStore = filters.matchGender?.trim() || ''
      window.localStorage.setItem(MATCH_GENDER_KEY, genderToStore)
    }

    if (filters.matchCountry !== undefined) {
      const countryToStore = filters.matchCountry?.trim() || ''
      window.localStorage.setItem(MATCH_COUNTRY_KEY, countryToStore)
    }
  } catch {
    // ignore storage failures
  }
}

