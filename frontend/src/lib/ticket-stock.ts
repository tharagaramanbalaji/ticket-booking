const STOCKS = ['bg-rose', 'bg-blue', 'bg-yellow'] as const

// The usual kinds of event get fixed colours, so a page of them reads like a cinema's classes.
const KNOWN: Record<string, (typeof STOCKS)[number]> = {
  concert: 'bg-rose',
  music: 'bg-rose',
  talk: 'bg-blue',
  workshop: 'bg-blue',
  conference: 'bg-blue',
  theatre: 'bg-yellow',
  comedy: 'bg-yellow',
  dance: 'bg-rose',
  film: 'bg-yellow',
}

/** Each category keeps its own ticket colour, like the classes of a cinema. */
export function stockFor(category: string): string {
  const key = category.trim().toLowerCase()
  if (KNOWN[key]) return KNOWN[key]
  let hash = 0
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return STOCKS[hash % STOCKS.length]
}
