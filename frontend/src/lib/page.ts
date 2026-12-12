import { useEffect, useRef } from 'react'

/** Name the page in the browser tab and history, as "My bookings · Sabha". */
export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Sabha` : 'Sabha'
  }, [title])
}

/**
 * Returns a ref for a form. Each time its errors change, focus moves to the first field
 * marked invalid, so keyboard and screen reader users land on the problem.
 */
export function useFocusFirstInvalid(errors: unknown) {
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [errors])
  return form
}
