import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../../features/auth/auth-context'

const navLink = ({ isActive }: { isActive: boolean }) =>
  `font-semibold underline-offset-[6px] ${isActive ? 'underline decoration-brand decoration-2' : 'text-ink-soft hover:text-ink'}`

/** The bar every signed-in page shares, torn from the page below by a perforation. */
export function AppShell() {
  const { user } = useAuth()
  return (
    <div className="min-h-dvh">
      <header className="perforation border-b-2">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-4 sm:px-8">
          <Link to="/" className="font-display text-3xl font-extrabold text-brand no-underline">
            Sabha
          </Link>
          <nav aria-label="Main" className="flex gap-6">
            <NavLink to="/" end className={navLink}>
              Events
            </NavLink>
          </nav>
          {user && <p className="ml-auto font-semibold">{user.name}</p>}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
        <Outlet />
      </main>
    </div>
  )
}
