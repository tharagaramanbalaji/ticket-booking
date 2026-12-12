import { expect, test } from 'vitest'
import { fromZonedTime, toZonedParts } from './zoned-time'

test('a local date and time in a timezone becomes the right moment', () => {
  expect(fromZonedTime('2099-01-20', '19:00', 'Asia/Kolkata')).toBe('2099-01-20T13:30:00.000Z')
  expect(fromZonedTime('2099-07-04', '20:00', 'America/New_York')).toBe('2099-07-05T00:00:00.000Z')
  expect(fromZonedTime('2099-01-04', '20:00', 'America/New_York')).toBe('2099-01-05T01:00:00.000Z')
})

test('a moment splits back into the local date and time of a timezone', () => {
  expect(toZonedParts('2099-01-20T13:30:00Z', 'Asia/Kolkata')).toEqual({ date: '2099-01-20', time: '19:00' })
  expect(toZonedParts('2099-07-05T00:00:00Z', 'America/New_York')).toEqual({ date: '2099-07-04', time: '20:00' })
})
