import { Link, useSearchParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Pagination } from '../../components/ui/Pagination'
import { usePageTitle } from '../../lib/page'
import { useMyBookings } from '../../services/bookings'
import { BookingStub } from './BookingStub'

export function MyBookingsPage() {
  const [params] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const bookings = useMyBookings(page)
  usePageTitle('My bookings')
  const hrefFor = (target: number) => (target === 1 ? '/bookings' : `/bookings?page=${target}`)

  return (
    <section>
      <h1 className="text-3xl font-bold sm:text-4xl">My bookings</h1>
      <p className="mt-1.5 text-ink-soft">Newest first. Keep the reference to hand at the venue.</p>

      <div className="mt-8">
        {bookings.isPending ? (
          <>
            <p role="status" className="sr-only">
              Loading your bookings…
            </p>
            <div aria-hidden className="space-y-5">
              {[0, 1].map((n) => (
                <div key={n} className="h-40 animate-pulse rounded-xl bg-rule/60 motion-reduce:animate-none" />
              ))}
            </div>
          </>
        ) : bookings.isError ? (
          <div className="max-w-xl space-y-4">
            <Alert>{bookings.error.message}</Alert>
            <Button type="button" variant="quiet" onClick={() => bookings.refetch()}>
              Try again
            </Button>
          </div>
        ) : bookings.data.items.length === 0 ? (
          <div className="rounded-xl border border-rule bg-paper px-6 py-14 text-center">
            <p className="text-xl font-bold">You have no bookings yet.</p>
            <p className="mt-1 text-ink-soft">Tickets you book show up here.</p>
            <Link
              to="/"
              className="mt-5 inline-block rounded-lg bg-brand px-5 py-2.5 font-semibold text-white no-underline hover:bg-brand-dark"
            >
              Browse events
            </Link>
          </div>
        ) : (
          <>
            <ul className="max-w-4xl space-y-5">
              {bookings.data.items.map((booking) => (
                <li key={booking.id}>
                  <BookingStub booking={booking} />
                </li>
              ))}
            </ul>
            <Pagination page={bookings.data.page} totalPages={bookings.data.total_pages} hrefFor={hrefFor} />
          </>
        )}
      </div>
    </section>
  )
}
