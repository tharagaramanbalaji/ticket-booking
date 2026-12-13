import { useState, useSyncExternalStore, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import { buttonStyles } from '../../components/ui/button-styles'
import { TextField } from '../../components/ui/TextField'
import {
  checkSearch,
  urlForSearch,
  type SearchErrors,
  type SearchField,
  type SearchValues,
} from '../../lib/event-query'
import { useFocusFirstInvalid } from '../../lib/page'

// Laptop-wide screens keep the dates in the main row; narrower screens keep them under
// "More filters", so the five fields never squeeze their placeholders.
const WIDE = '(min-width: 64rem)'
function subscribeToWidth(onChange: () => void) {
  if (!window.matchMedia) return () => {}
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
const isWide = () => window.matchMedia?.(WIDE).matches ?? false

export function EventSearchForm({ initial }: { initial: SearchValues }) {
  const navigate = useNavigate()
  const wide = useSyncExternalStore(subscribeToWidth, isWide)
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<SearchErrors>({})
  const form = useFocusFirstInvalid(errors)
  // The extra filters start open when the search already uses them.
  const [moreOpen, setMoreOpen] = useState(
    Boolean(
      (!wide && (initial.from || initial.to)) || initial.category || initial.min_price || initial.max_price,
    ),
  )

  const field = (name: SearchField) => ({
    value: values[name],
    onChange: (e: { target: { value: string } }) => setValues({ ...values, [name]: e.target.value }),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkSearch(values)
    setErrors(found)
    if (found.to || found.max_price) {
      // Open the extra filters only when the problem is hidden inside them.
      if ((found.to && !wide) || found.max_price) setMoreOpen(true)
      return
    }
    navigate(urlForSearch(values))
  }

  const dates = (
    <>
      <TextField label="From" type="date" {...field('from')} />
      <TextField label="To" type="date" error={errors.to} {...field('to')} />
    </>
  )

  const active = Boolean(
    initial.name ||
      initial.venue ||
      initial.from ||
      initial.to ||
      initial.category ||
      initial.min_price ||
      initial.max_price,
  )

  return (
    <form
      ref={form}
      role="search"
      noValidate
      onSubmit={submit}
      className="rounded-xl border border-rule bg-paper p-4 sm:p-5"
    >
      {/* Name and place lead, so on a phone the first tickets still show above the fold. */}
      <div className="grid gap-4 md:grid-cols-[2fr_1.5fr_auto] md:items-start lg:grid-cols-[2fr_1.5fr_1fr_1fr_auto]">
        <TextField label="Search" placeholder="Concerts, talks, shows…" {...field('name')} />
        <TextField label="Location" placeholder="Venue or city" {...field('venue')} />
        {wide && dates}
        <Button type="submit" className="md:mt-[1.625rem]">
          Search
        </Button>
      </div>
      <details
        open={moreOpen}
        onToggle={(e) => setMoreOpen(e.currentTarget.open)}
        className="group mt-3"
      >
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
          <svg
            aria-hidden
            viewBox="0 0 16 16"
            className="size-3.5 transition-transform duration-150 ease-snap group-open:rotate-90 motion-reduce:transition-none"
          >
            <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
          <span>More filters</span>
        </summary>
        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3">
          {!wide && dates}
          <TextField label="Category" placeholder="concert, talk…" className="col-span-2 md:col-span-1" {...field('category')} />
          <TextField label="Lowest price (₹)" type="number" min={0} step="0.01" inputMode="decimal" {...field('min_price')} />
          <TextField
            label="Highest price (₹)"
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            error={errors.max_price}
            {...field('max_price')}
          />
        </div>
      </details>
      {active && (
        <div className="mt-3 flex justify-end border-t border-rule pt-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className={buttonStyles({ variant: 'quiet', size: 'sm' })}
          >
            Clear filters
          </button>
        </div>
      )}
    </form>
  )
}
