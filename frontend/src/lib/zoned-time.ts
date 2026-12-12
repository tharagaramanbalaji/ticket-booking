/** Minutes and seconds aside, how far a timezone is ahead of UTC at a given moment, in ms. */
function offsetAt(moment: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(new Date(moment))
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, Number(p.value)]),
  )
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  return asUtc - Math.floor(moment / 1000) * 1000
}

/** The moment, as an ISO string, when a wall-clock date and time ("2099-01-20", "19:00") occur in a timezone. */
export function fromZonedTime(date: string, time: string, timeZone: string): string {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  const wall = Date.UTC(year, month - 1, day, hour, minute)
  // Correct once more, in case the first guess fell on the other side of a clock change.
  const first = wall - offsetAt(wall, timeZone)
  return new Date(wall - offsetAt(first, timeZone)).toISOString()
}

/** The wall-clock date and time of a moment in a timezone, as form fields hold them. */
export function toZonedParts(iso: string, timeZone: string): { date: string; time: string } {
  const shifted = new Date(new Date(iso).getTime() + offsetAt(new Date(iso).getTime(), timeZone))
  const text = shifted.toISOString()
  return { date: text.slice(0, 10), time: text.slice(11, 16) }
}
