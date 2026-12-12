import type { ReactNode } from 'react'

/**
 * The frame of the sign-in pages: one admission ticket on the stock, the form on its
 * body and the brand on a stub behind a perforation.
 */
export function AdmissionTicket({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="flex w-full max-w-[52rem] flex-col overflow-hidden rounded-md bg-rose sm:flex-row-reverse">
        <aside className="perforation flex items-center justify-between border-b-2 px-6 py-4 sm:w-56 sm:flex-col sm:items-stretch sm:justify-between sm:border-b-0 sm:border-l-2 sm:px-6 sm:py-8">
          <p className="font-display text-3xl font-extrabold text-brand">Sabha</p>
          <p className="font-stamp text-sm tracking-[0.14em] sm:text-base">ADMIT ONE</p>
        </aside>
        <div className="flex-1 bg-stock/70 px-6 py-8 sm:px-10 sm:py-10">
          <h1 className="font-display text-3xl font-extrabold text-balance">{title}</h1>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
  )
}
