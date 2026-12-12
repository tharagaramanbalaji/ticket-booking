/**
 * The events page keeps its search in the URL with friendly names (from=2099-01-20).
 * The API wants exact moments, so dates become the start and end of those days in the
 * visitor's timezone.
 */

export const SEARCH_FIELDS = ['name', 'venue', 'from', 'to', 'category', 'min_price', 'max_price'] as const
export type SearchField = (typeof SEARCH_FIELDS)[number]
export type SearchValues = Record<SearchField, string>

export function valuesFromUrl(params: URLSearchParams): SearchValues {
  return Object.fromEntries(SEARCH_FIELDS.map((field) => [field, params.get(field) ?? ''])) as SearchValues
}

export function hasSearch(params: URLSearchParams): boolean {
  return SEARCH_FIELDS.some((field) => params.get(field))
}

/** The URL for a new search, which always starts again from the first page. */
export function urlForSearch(values: SearchValues): string {
  const params = new URLSearchParams()
  for (const field of SEARCH_FIELDS) {
    const value = values[field].trim()
    if (value) params.set(field, value)
  }
  const query = params.toString()
  return query ? `/?${query}` : '/'
}

export function apiQueryFromUrl(params: URLSearchParams): string {
  const query = new URLSearchParams()
  for (const field of ['name', 'venue', 'category', 'min_price', 'max_price', 'page']) {
    const value = params.get(field)
    if (value) query.set(field, value)
  }
  const from = params.get('from')
  const to = params.get('to')
  if (from) query.set('start_date', new Date(`${from}T00:00:00`).toISOString())
  if (to) query.set('end_date', new Date(`${to}T23:59:59.999`).toISOString())
  return query.toString()
}

export interface SearchErrors {
  to?: string
  max_price?: string
}

export function checkSearch(values: SearchValues): SearchErrors {
  const errors: SearchErrors = {}
  if (values.from && values.to && values.to < values.from) {
    errors.to = 'Choose a date on or after the From date.'
  }
  if (values.min_price && values.max_price && Number(values.max_price) < Number(values.min_price)) {
    errors.max_price = 'Enter an amount no lower than the lowest price.'
  }
  return errors
}
