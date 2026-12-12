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
