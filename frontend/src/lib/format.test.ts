import { expect, test } from 'vitest'
import { formatEventTime, formatMoney, stampLine, totalPrice } from './format'

test.each([
  ['499.00', '₹499'],
  ['0.00', 'Free'],
  ['1250.50', '₹1,250.50'],
  ['123456.00', '₹1,23,456'],
])('%s rupees is shown as %s', (amount, shown) => {
  expect(formatMoney(amount)).toBe(shown)
})

test('totals are worked out in paise, so they never pick up rounding errors', () => {
  expect(totalPrice('0.10', 3)).toBe('0.30')
  expect(totalPrice('499.00', 2)).toBe('998.00')
  expect(totalPrice('333.33', 3)).toBe('999.99')
})

test("times are shown in the event's own timezone", () => {
  expect(formatEventTime('2099-01-20T13:30:00Z', 'Asia/Kolkata')).toBe('Tue 20 Jan 2099 · 7:00 pm IST')
  expect(formatEventTime('2099-01-20T13:30:00Z', 'Europe/London')).toBe('Tue 20 Jan 2099 · 1:30 pm GMT')
})

test('the year is left out for events this year', () => {
  const year = new Date().getFullYear()

  expect(formatEventTime(`${year}-06-15T06:30:00Z`, 'Asia/Kolkata')).not.toContain(String(year))
})

test('a stamped line only breaks between its parts', () => {
  expect(stampLine('concert', 'Tue 20 Jan · 7:00 pm IST')).toBe(
    'concert · Tue 20 Jan · 7:00 pm IST',
  )
})
