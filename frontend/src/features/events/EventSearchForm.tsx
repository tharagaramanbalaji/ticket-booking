import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import {
  checkSearch,
  urlForSearch,
  type SearchErrors,
  type SearchField,
  type SearchValues,
} from '../../lib/event-query'

export function EventSearchForm({ initial }: { initial: SearchValues }) {
  const navigate = useNavigate()
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<SearchErrors>({})
  const moreOpen = Boolean(initial.category || initial.min_price || initial.max_price)

  const field = (name: SearchField) => ({
    value: values[name],
    onChange: (e: { target: { value: string } }) => setValues({ ...values, [name]: e.target.value }),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkSearch(values)
    setErrors(found)
    if (found.to || found.max_price) return
    navigate(urlForSearch(values))
  }

  return (
    <form
      role="search"
      noValidate
      onSubmit={submit}
      className="rounded-md border-2 border-ink bg-paper p-4 sm:p-5"
    >
      <div className="grid gap-4 md:grid-cols-[2fr_1.5fr_1fr_1fr_auto] md:items-start">
        <TextField label="Search" placeholder="Concerts, talks, shows…" {...field('name')} />
        <TextField label="Location" placeholder="Venue or city" {...field('venue')} />
        <TextField label="From" type="date" {...field('from')} />
        <TextField label="To" type="date" error={errors.to} {...field('to')} />
        <Button type="submit" className="md:mt-[1.85rem]">
          Search
        </Button>
      </div>
      <details open={moreOpen} className="group mt-3">
        <summary className="w-fit cursor-pointer font-semibold text-ink-soft underline underline-offset-4 hover:text-ink">
          More filters
        </summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <TextField label="Category" placeholder="concert, talk…" {...field('category')} />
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
    </form>
  )
}
