import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../../features/auth/auth-context'
import { buttonStyles } from '../ui/button-styles'

const navLink = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm font-semibold whitespace-nowrap no-underline transition-colors duration-150 ease-snap ${
    isActive ? 'bg-stock text-ink' : 'text-ink-soft hover:bg-stock hover:text-ink'
  }`

/** The bar every signed-in page shares. */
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
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-paper focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink focus:no-underline focus:ring-2 focus:ring-ink"
      >
        Skip to content
      </a>
      <header className="border-b border-rule bg-paper">
        <div className="mx-auto flex max-w-6xl items-center gap-x-3 px-4 py-3 sm:gap-x-8 sm:px-8">
          <Link to="/" className="text-2xl font-extrabold tracking-tight text-brand no-underline">
            Sabha
          </Link>
          <nav aria-label="Main" className="flex gap-1">
            {/* An event's own pages still belong to Events. */}
            <NavLink
              to="/"
              className={() => navLink({ isActive: pathname === '/' || pathname.startsWith('/events/') })}
            >
              Events
            </NavLink>
            {user?.role === 'customer' && (
              <NavLink to="/bookings" className={navLink}>
                My bookings
              </NavLink>
            )}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-4">
            <p className="hidden max-w-44 truncate text-sm font-semibold sm:block">{user?.name}</p>
            <button
              type="button"
              onClick={logout}
              className={buttonStyles({ variant: 'quiet', size: 'sm', className: 'whitespace-nowrap' })}
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main id="main-content" ref={main} tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 outline-none sm:px-8 sm:py-10">
        <Outlet />
      </main>
    </div>
  )
}
