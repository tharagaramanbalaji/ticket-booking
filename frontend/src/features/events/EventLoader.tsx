import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { usePageTitle } from '../../lib/page'
import { ApiError } from '../../services/api-client'
import { useEvent, type EventData } from '../../services/events'

/** Loads one event and shows its loading, missing and failed states; the page draws the rest. */
export function EventLoader({
  eventId,
  title,
  children,
}: {
  eventId: string
  title: (event: EventData) => string
  children: (event: EventData) => ReactNode
}) {
  const event = useEvent(eventId)
  usePageTitle(event.data ? title(event.data) : event.isError ? 'Event not found' : undefined)

  if (event.isPending) {
    return (
      <>
        <p role="status" className="sr-only">
          Loading event…
        </p>
        <div aria-hidden className="space-y-6">
          <div className="aspect-[21/9] animate-pulse rounded-2xl bg-rule/60 motion-reduce:animate-none" />
          <div className="h-10 w-2/3 animate-pulse rounded-lg bg-rule/60 motion-reduce:animate-none" />
        </div>
      </>
    )
  }

  if (event.isError) {
    if (event.error instanceof ApiError && event.error.status === 404) {
      return (
        <section className="py-10">
          <h1 className="text-3xl font-bold sm:text-4xl">Event not found</h1>
          <p className="mt-2 max-w-prose text-ink-soft">This event does not exist or is no longer listed.</p>
          <Link to="/" className="mt-6 inline-block font-semibold text-brand-dark underline">
            See all events
          </Link>
        </section>
      )
    }
    return (
      <div className="max-w-xl space-y-4">
        <Alert>{event.error.message}</Alert>
        <Button type="button" variant="quiet" onClick={() => event.refetch()}>
          Try again
        </Button>
      </div>
    )
  }

  return children(event.data)
}

/** A plain statement in place of an action that is not available. */
export function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-stock px-4 py-3 text-sm font-semibold">{children}</p>
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft no-underline hover:text-ink"
    >
      <svg aria-hidden viewBox="0 0 16 16" className="size-4">
        <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {children}
    </Link>
  )
}
