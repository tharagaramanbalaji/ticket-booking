/** Money arrives from the API as decimal strings such as "499.00". */

const rupees = (fractionDigits: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })

function toPaise(amount: string): number {
  const [whole, fraction = ''] = amount.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2))
}

export function formatMoney(amount: string): string {
  const paise = toPaise(amount)
  if (paise === 0) return 'Free'
  return rupees(paise % 100 === 0 ? 0 : 2).format(paise / 100)
}

/** Price times tickets, worked out in whole paise so no rounding error can creep in. */
export function totalPrice(unitPrice: string, tickets: number): string {
  const paise = toPaise(unitPrice) * tickets
  return `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`
}

/**
 * An event's start, in the event's own timezone, such as "Tue 20 Jan 2099 · 7:00 pm IST".
 * The year is left out when it is the current year there.
 */
export function formatEventTime(startAt: string, timeZone: string): string {
  const moment = new Date(startAt)
  const part = (when: Date, options: Intl.DateTimeFormatOptions, type: Intl.DateTimeFormatPartTypes) =>
    new Intl.DateTimeFormat('en-IN', { timeZone, ...options })
      .formatToParts(when)
      .find((p) => p.type === type)?.value ?? ''
  const thisYear = part(new Date(), { year: 'numeric' }, 'year') === part(moment, { year: 'numeric' }, 'year')
  const date = new Intl.DateTimeFormat('en-IN', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: thisYear ? undefined : 'numeric',
  })
    .formatToParts(moment)
    .filter((p) => p.type !== 'literal')
    .map((p) => p.value)
    .join(' ')
  const time = new Intl.DateTimeFormat('en-IN', { timeZone, hour: 'numeric', minute: '2-digit' })
    .format(moment)
    .replace(/\s?(am|pm)$/i, (period) => ` ${period.trim().toLowerCase()}`)
  return `${date} · ${time} ${part(moment, { timeZoneName: 'short' }, 'timeZoneName')}`
}

/**
 * A stamped ticket line, such as "CONCERT · Tue 20 Jan · 7:00 pm IST". Spaces inside each
 * part do not break, so a narrow ticket wraps only between parts, never mid-time.
 */
export function stampLine(...parts: string[]): string {
  return parts
    .flatMap((part) => part.split(' · '))
    .map((part) => part.replace(/ /g, ' '))
    .join(' · ')
}

/** Whether a moment, such as an event's start, has already passed. */
export function isPast(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now()
}
