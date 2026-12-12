import type { ReactNode } from 'react'

/**
 * The frame of the sign-in pages: one admission ticket on the stock, the form on its
 * body and the brand on a stub behind a perforation.
 */
export function AdmissionTicket({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="relative flex w-full max-w-[54rem] flex-col rounded-md bg-rose sm:flex-row-reverse">
        <aside className="relative flex items-center justify-between border-b-2 border-dashed border-ink/55 px-6 py-5 sm:w-60 sm:flex-col sm:items-start sm:border-b-0 sm:border-l-2 sm:px-7 sm:py-9">
          {/* On a phone the perforation runs across, so its notches sit on the sides. */}
          <span aria-hidden className="absolute bottom-0 left-0 size-6 -translate-x-1/2 translate-y-1/2 rounded-full bg-stock sm:hidden" />
          <span aria-hidden className="absolute right-0 bottom-0 size-6 translate-x-1/2 translate-y-1/2 rounded-full bg-stock sm:hidden" />
          <p className="font-stamp text-sm tracking-[0.18em] sm:text-base">ADMIT ONE</p>
          <p className="font-display text-4xl leading-none font-extrabold text-brand sm:text-6xl">
            Sabha
          </p>
          <p className="hidden text-sm leading-snug text-ink-soft sm:block">
            Concerts, talks and shows near you, with seats you can count on.
          </p>
        </aside>
        {/* Notches punched where the perforation meets the edges, as on a real ticket. */}
        <span
          aria-hidden
          className="absolute top-0 right-60 hidden size-7 translate-x-1/2 -translate-y-1/2 rounded-full bg-stock sm:block"
        />
        <span
          aria-hidden
          className="absolute right-60 bottom-0 hidden size-7 translate-x-1/2 translate-y-1/2 rounded-full bg-stock sm:block"
        />
        <div className="flex-1 px-6 py-8 sm:px-12 sm:py-11">
          <h1 className="font-display text-3xl font-extrabold text-balance sm:text-4xl">{title}</h1>
          <div className="mt-7">{children}</div>
        </div>
      </div>
    </main>
  )
}
