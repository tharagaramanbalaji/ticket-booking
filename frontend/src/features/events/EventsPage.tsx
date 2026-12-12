import { Link, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { Alert } from '../../components/ui/Alert'
import { Pagination } from '../../components/ui/Pagination'
import { apiQueryFromUrl, hasSearch, valuesFromUrl } from '../../lib/event-query'
import { useEventSearch } from '../../services/events'
import { EventSearchForm } from './EventSearchForm'
import { EventStub } from './EventStub'

export function EventsPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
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
          <h1 className="font-display text-4xl font-extrabold">What's on</h1>
          <p className="mt-1 text-ink-soft">Upcoming events, soonest first. Seat counts are live.</p>
        </div>
        {user?.role === 'admin' && (
          <Link
            to="/admin/events/new"
            className="rounded-[4px] bg-brand px-5 py-2.5 font-semibold text-stock no-underline hover:bg-brand-dark"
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
            <div aria-hidden className="grid gap-5 lg:grid-cols-2">
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className="h-44 animate-pulse rounded-md bg-rule/50 motion-reduce:animate-none" />
              ))}
            </div>
          </>
        ) : events.isError ? (
          <div className="max-w-xl space-y-4">
            <Alert>{events.error.message}</Alert>
            <button
              type="button"
              onClick={() => events.refetch()}
              className="rounded-[4px] border-2 border-ink px-4 py-2 font-semibold hover:bg-ink hover:text-stock"
            >
              Try again
            </button>
          </div>
        ) : events.data.items.length === 0 ? (
          <div className="rounded-md border-2 border-dashed border-ink/40 px-6 py-12 text-center">
            {searching ? (
              <>
                <p className="font-display text-2xl font-extrabold">No events match your search.</p>
                <p className="mt-1 text-ink-soft">Try fewer words, another place or wider dates.</p>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="mt-5 rounded-[4px] border-2 border-ink px-4 py-2 font-semibold hover:bg-ink hover:text-stock"
                >
                  Clear search
                </button>
              </>
            ) : (
              <>
                <p className="font-display text-2xl font-extrabold">No upcoming events yet.</p>
                <p className="mt-1 text-ink-soft">New shows appear here as soon as they are announced.</p>
              </>
            )}
          </div>
        ) : (
          <>
            <ul className="grid gap-5 lg:grid-cols-2">
              {events.data.items.map((event) => (
                <li key={event.id}>
                  <EventStub event={event} />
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
