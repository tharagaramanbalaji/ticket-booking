import type { ReactNode } from 'react'

/** The sign-in pages: one centred card under the brand, as on most booking sites. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-12 sm:py-20">
      <p className="text-3xl font-extrabold tracking-tight text-brand">Sabha</p>
      <p className="mt-2 text-center text-ink-soft">Concerts, talks and shows near you.</p>
      <div className="mt-8 w-full max-w-md rounded-2xl border border-rule bg-paper p-6 sm:p-10">
        <h1 className="text-2xl font-bold text-balance">{title}</h1>
        <div className="mt-6">{children}</div>
      </div>
    </main>
  )
}
