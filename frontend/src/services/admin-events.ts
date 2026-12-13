import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { requestFromValues } from '../lib/event-form'
import { apiRequest } from './api-client'
import type { EventData } from './events'

export type EventRequest = ReturnType<typeof requestFromValues>

export function useCreateEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: EventRequest) => apiRequest<EventData>('/api/events', { method: 'POST', body }),
    onSuccess: (event) => {
      queryClient.setQueryData(['event', event.id], event)
      return queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}

export function useUpdateEvent(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: EventRequest) =>
      apiRequest<EventData>(`/api/events/${encodeURIComponent(id)}`, { method: 'PUT', body }),
    onSuccess: (event) => {
      queryClient.setQueryData(['event', id], event)
      return queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}

export type AddSeatsInput = number | { seats: number; section_id?: string }

export function useAddSeats(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: AddSeatsInput) =>
      apiRequest<EventData>(`/api/events/${encodeURIComponent(id)}/add-seats`, {
        method: 'POST',
        body: typeof input === 'number' ? { seats: input } : input,
      }),
    onSuccess: (event) => {
      queryClient.setQueryData(['event', id], event)
      return queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}

export function useArchiveEvent(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiRequest<void>(`/api/events/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['event', id] })
      return queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}
