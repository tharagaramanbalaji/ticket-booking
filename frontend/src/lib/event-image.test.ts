import { expect, test } from 'vitest'
import { imageFor } from './event-image'

test('each known category has its own picture', () => {
  expect(imageFor('concert')).toBe('/events/concert.svg')
  expect(imageFor('Stand-up')).toBe('/events/comedy.svg')
  expect(imageFor(' Theater ')).toBe('/events/theatre.svg')
})

test('anything else gets the general picture', () => {
  expect(imageFor('poetry reading')).toBe('/events/event.svg')
})
