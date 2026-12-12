/** Categories with their own picture, and the words organisers use for them. */
const PICTURES: Record<string, string[]> = {
  concert: ['concert', 'gig', 'live music', 'rock', 'band'],
  music: ['music', 'orchestra', 'classical', 'recital', 'carnatic', 'jazz'],
  theatre: ['theatre', 'theater', 'play', 'drama', 'musical'],
  comedy: ['comedy', 'stand-up', 'standup', 'improv'],
  talk: ['talk', 'lecture', 'meetup', 'panel'],
  conference: ['conference', 'summit', 'expo', 'convention'],
  workshop: ['workshop', 'class', 'course', 'bootcamp'],
  film: ['film', 'movie', 'cinema', 'screening'],
  dance: ['dance', 'ballet'],
}

/** The picture shown for an event, chosen by its category; anything else gets a general one. */
export function imageFor(category: string): string {
  const name = category.trim().toLowerCase()
  const match = Object.entries(PICTURES).find(([, words]) => words.includes(name))
  return `/events/${match ? match[0] : 'event'}.svg`
}
