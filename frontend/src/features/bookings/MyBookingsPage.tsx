import { Link, useSearchParams } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Pagination } from '../../components/ui/Pagination'
import { useMyBookings } from '../../services/bookings'
import { BookingStub } from './BookingStub'

export function MyBookingsPage() {
  const [params] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const bookings = useMyBookings(page)
  const hrefFor = (target: number) => (target === 1 ? '/bookings' : `/bookings?page=${target}`)

  return (
    <section>
      <h1 className="font-display text-4xl font-extrabold">My bookings</h1>
      <p className="mt-1 text-ink-soft">Newest first. Keep the reference to hand at the venue.</p>

      <div className="mt-8">
        {bookings.isPending ? (
          <>
            <p role="status" className="sr-only">
              Loading your bookings…
            </p>
            <div aria-hidden className="grid gap-5 lg:grid-cols-2">
              {[0, 1].map((n) => (
                <div key={n} className="h-40 animate-pulse rounded-md bg-rule/50 motion-reduce:animate-none" />
              ))}
            </div>
          </>
        ) : bookings.isError ? (
          <div className="max-w-xl space-y-4">
            <Alert>{bookings.error.message}</Alert>
            <button
              type="button"
              onClick={() => bookings.refetch()}
              className="rounded-[4px] border-2 border-ink px-4 py-2 font-semibold hover:bg-ink hover:text-stock"
            >
              Try again
            </button>
          </div>
        ) : bookings.data.items.length === 0 ? (
          <div className="rounded-md border-2 border-dashed border-ink/40 px-6 py-12 text-center">
            <p className="font-display text-2xl font-extrabold">You have no bookings yet.</p>
            <p className="mt-1 text-ink-soft">Tickets you book show up here.</p>
            <Link
              to="/"
              className="mt-5 inline-block rounded-[4px] border-2 border-ink px-4 py-2 font-semibold hover:bg-ink hover:text-stock"
            >
              Browse events
            </Link>
          </div>
        ) : (
          <>
            <ul className="grid gap-5 lg:grid-cols-2">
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
