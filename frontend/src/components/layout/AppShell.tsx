import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../../features/auth/auth-context'

const navLink = ({ isActive }: { isActive: boolean }) =>
  `font-semibold whitespace-nowrap underline-offset-[6px] ${isActive ? 'underline decoration-brand decoration-2' : 'text-ink-soft hover:text-ink'}`

/** The bar every signed-in page shares, torn from the page below by a perforation. */
export function AppShell() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const shownPath = useRef(pathname)

  // A new page in a single-page app announces nothing by itself, so focus moves to its
  // heading, or to the page while that is still loading. The first page keeps the default.
  useEffect(() => {
    if (shownPath.current === pathname) return
    shownPath.current = pathname
    const heading = main.current?.querySelector<HTMLElement>('h1')
    if (heading) {
      heading.tabIndex = -1
      heading.focus()
    } else {
      main.current?.focus()
    }
  }, [pathname])
  return (
    <div className="min-h-dvh">
      <header className="border-dashed border-ink/55 border-b-2">
        <div className="mx-auto flex max-w-6xl items-center gap-x-4 px-4 py-4 sm:gap-x-8 sm:px-8">
          <Link to="/" className="font-display text-3xl font-extrabold text-brand no-underline">
            Sabha
          </Link>
          <nav aria-label="Main" className="flex gap-4 sm:gap-6">
            {/* An event's own page still belongs to Events. */}
            {/* On a phone the Sabha logo already leads to the events, which leaves room for the rest. */}
            <NavLink
              to="/"
              className={() =>
                `hidden sm:inline ${navLink({ isActive: pathname === '/' || pathname.startsWith('/events/') })}`
              }
            >
              Events
            </NavLink>
            {user?.role === 'customer' && (
              <NavLink to="/bookings" className={navLink}>
                My bookings
              </NavLink>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-4">
            {/* On a phone the bar keeps to one row, so the name gives way to Log out. */}
            <p className="hidden font-semibold sm:block">{user?.name}</p>
            <button
              type="button"
              onClick={logout}
              className="rounded-[4px] px-2 py-1 font-semibold whitespace-nowrap text-ink-soft underline underline-offset-4 hover:text-ink"
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main ref={main} tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
        <Outlet />
      </main>
    </div>
  )
}
