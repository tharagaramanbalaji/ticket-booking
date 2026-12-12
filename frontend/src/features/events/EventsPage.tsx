import { Link, useNavigate, useSearchParams } from 'react-router'
import { usePageTitle } from '../../lib/page'
import { useAuth } from '../auth/auth-context'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Pagination } from '../../components/ui/Pagination'
import { apiQueryFromUrl, hasSearch, valuesFromUrl } from '../../lib/event-query'
import { useEventSearch } from '../../services/events'
import { EventSearchForm } from './EventSearchForm'
import { EventCard } from './EventCard'

export function EventsPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  usePageTitle("What's on")
  const events = useEventSearch(apiQueryFromUrl(params))
  const searching = hasSearch(params)
  const initial = valuesFromUrl(params)

  const hrefFor = (target: number) => {
    const next = new URLSearchParams(params)
    if (target === 1) next.delete('page')
    else next.set('page', String(target))
    const query = next.toString()
    return query ? `/?${query}` : '/'
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">What's on</h1>
          <p className="mt-1.5 text-ink-soft">Upcoming events, soonest first. Seat counts are live.</p>
        </div>
        {user?.role === 'admin' && (
          <Link
            to="/admin/events/new"
            className="rounded-lg bg-brand px-5 py-2.5 font-semibold text-white no-underline hover:bg-brand-dark"
          >
            New event
          </Link>
        )}
      </div>

      <div className="mt-6">
        {/* Remounted for each new URL, so the form always shows the search on screen. */}
        <EventSearchForm key={params.toString()} initial={initial} />
      </div>

      <div className="mt-8">
        {events.isPending ? (
          <>
            <p role="status" className="sr-only">
              Loading events…
            </p>
            <div aria-hidden className="space-y-5">
              {[0, 1, 2].map((n) => (
                <div key={n} className="h-48 animate-pulse rounded-xl bg-rule/60 motion-reduce:animate-none" />
              ))}
            </div>
          </>
        ) : events.isError ? (
          <div className="max-w-xl space-y-4">
            <Alert>{events.error.message}</Alert>
            <Button type="button" variant="quiet" onClick={() => events.refetch()}>
              Try again
            </Button>
          </div>
        ) : events.data.items.length === 0 ? (
          <div className="rounded-xl border border-rule bg-paper px-6 py-14 text-center">
            {searching ? (
              <>
                <p className="text-xl font-bold">No events match your search.</p>
                <p className="mt-1 text-ink-soft">Try fewer words, another place or wider dates.</p>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="mt-5 rounded-lg border border-field bg-paper px-4 py-2 font-semibold hover:border-ink"
                >
                  Clear search
                </button>
              </>
            ) : (
              <>
                <p className="text-xl font-bold">No upcoming events yet.</p>
                <p className="mt-1 text-ink-soft">New shows appear here as soon as they are announced.</p>
              </>
            )}
          </div>
        ) : (
          <>
            <ul className="space-y-5">
              {events.data.items.map((event) => (
                <li key={event.id}>
                  <EventCard event={event} />
                </li>
              ))}
            </ul>
            <Pagination page={events.data.page} totalPages={events.data.total_pages} hrefFor={hrefFor} />
          </>
        )}
      </div>
    </section>
  )
}
