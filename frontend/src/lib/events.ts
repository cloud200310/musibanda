export const popularEvents = [
  'Wedding',
  'Birthday Party',
  'Private Party',
  'Corporate Event',
  'Anniversary',
  'Baptism',
  'Engagement Party',
  'Graduation Party',
  'Club Night',
  'Concert',
  'Holiday Party',
  "New Year's Eve",
] as const

export const moreEvents = [
  'Art Exhibition',
  'Awards Ceremony',
  'Baby Shower',
  'Block Party',
  'Brunch Event',
  'Cocktail Party',
  'Festival',
  'Family Reunion',
  'School Event',
  'Religious Event',
  'Charity Event',
  'Product Launch',
  'Other Events',
] as const

export const eventCategories = [...popularEvents, ...moreEvents] as const
export type EventCategory = (typeof eventCategories)[number]

export function getBrowseMusiciansUrl(filters: Record<string, string | undefined> = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value?.trim()) params.set(key, value.trim())
  }
  const query = params.toString()
  return `/musicians${query ? `?${query}` : ''}`
}
