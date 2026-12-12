import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="py-10">
      <p className="font-stamp text-sm tracking-[0.14em] text-brand">ERROR 404</p>
      <h1 className="mt-2 font-display text-4xl font-extrabold">Page not found</h1>
      <p className="mt-2 max-w-prose text-ink-soft">
        This address does not lead anywhere on Sabha. It may have been typed wrongly or moved.
      </p>
      <Link to="/" className="mt-6 inline-block font-semibold underline">
        Go to events
      </Link>
    </section>
  )
}
