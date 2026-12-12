import type { ReactNode } from 'react'

/** A message that screen readers announce as soon as it appears. */
export function Alert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-[4px] border-2 border-brand bg-rose/60 px-4 py-3 font-semibold text-ink"
    >
      {children}
    </div>
  )
}
