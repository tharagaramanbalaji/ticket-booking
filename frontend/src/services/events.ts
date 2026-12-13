import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { apiRequest } from './api-client'

export interface EventSection {
  id: string
  name: string
  ticket_price: string
  total_seats: number
  available_seats: number
  sort_order: number
}

export interface EventData {
  id: string
  event_code: string
  name: string
  description: string | null
  venue: string
  category: string
  start_at: string
  timezone: string
  ticket_price: string
  total_seats: number
  available_seats: number
  sections?: EventSection[]
  archived_at: string | null
  created_at: string
  updated_at: string
}

export interface Page<T> {
  items: T[]
  page: number
  page_size: number
  total: number
  total_pages: number
}

/** Upcoming events matching the query string, which the page keeps in its URL. */
export function useEventSearch(query: string) {
  return useQuery({
    queryKey: ['events', query],
    queryFn: () => apiRequest<Page<EventData>>(`/api/events/search${query ? `?${query}` : ''}`),
    // The old page stays on screen while the next one loads, so the list does not jump.
    placeholderData: keepPreviousData,
  })
}

export function useEvent(id: string) {
  return useQuery({
    queryKey: ['event', id],
    queryFn: () => apiRequest<EventData>(`/api/events/${encodeURIComponent(id)}`),
  })
}

export function hasStarted(event: EventData): boolean {
  return new Date(event.start_at).getTime() <= Date.now()
}
