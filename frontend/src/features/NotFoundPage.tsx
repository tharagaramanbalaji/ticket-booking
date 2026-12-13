import { Link } from 'react-router'
import { usePageTitle } from '../lib/page'

export function NotFoundPage() {
  usePageTitle('Page not found')
  return (
    <section className="py-10">
      <h1 className="text-3xl font-bold sm:text-4xl">Page not found</h1>
      <p className="mt-2 max-w-prose text-pretty text-ink-soft">
        This address does not lead anywhere on Sabha. It may have been typed wrongly or moved.
      </p>
      <Link to="/" className="mt-6 inline-block font-semibold text-brand-dark underline">
        Go to events
      </Link>
    </section>
  )
}
