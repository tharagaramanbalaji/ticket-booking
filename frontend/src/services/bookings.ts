import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from './api-client'
import type { Page } from './events'

export interface Booking {
  id: string
  event: {
    id: string
    name: string
    venue: string
    start_at: string
    timezone: string
    archived_at: string | null
  }
  section_id?: string | null
  section_name?: string | null
  tickets: number
  unit_price_at_booking: string
  total_price: string
  status: 'confirmed' | 'cancelled'
  booked_at: string
  cancelled_at: string | null
}

/** A short reference a customer can read out, taken from the booking's id. */
export function bookingReference(booking: Booking): string {
  return booking.id.replace(/-/g, '').slice(0, 8).toUpperCase()
}

export type BookTicketsInput = number | { tickets: number; section_id?: string }

export function useBookTickets(eventId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: BookTicketsInput) =>
      apiRequest<Booking>(`/api/events/${encodeURIComponent(eventId)}/book`, {
        method: 'POST',
        body: typeof input === 'number' ? { tickets: input } : input,
      }),
    // Refresh the seat counts whether the booking worked or was refused for lack of seats.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['events'] }),
        queryClient.invalidateQueries({ queryKey: ['event', eventId] }),
        queryClient.invalidateQueries({ queryKey: ['bookings'] }),
      ]),
  })
}

/** The signed-in customer's bookings, newest first. */
export function useMyBookings(page: number) {
  return useQuery({
    queryKey: ['bookings', page],
    queryFn: () => apiRequest<Page<Booking>>(`/api/bookings/me${page > 1 ? `?page=${page}` : ''}`),
    placeholderData: keepPreviousData,
  })
}

export function useCancelBooking(bookingId: string, eventId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiRequest<Booking>(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, { method: 'POST' }),
    // The seats return to the event, so its counts are refreshed too.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['bookings'] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
        queryClient.invalidateQueries({ queryKey: ['event', eventId] }),
      ]),
  })
}
