const STOCKS = ['bg-rose', 'bg-blue', 'bg-yellow'] as const

/** Each category keeps its own ticket colour, like the classes of a cinema. */
export function stockFor(category: string): string {
  let hash = 0
  for (const char of category.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return STOCKS[hash % STOCKS.length]
}
