import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../../features/auth/auth-context'

const navLink = ({ isActive }: { isActive: boolean }) =>
  `font-semibold underline-offset-[6px] ${isActive ? 'underline decoration-brand decoration-2' : 'text-ink-soft hover:text-ink'}`

/** The bar every signed-in page shares, torn from the page below by a perforation. */
export function AppShell() {
  const { user, logout } = useAuth()
  return (
    <div className="min-h-dvh">
      <header className="border-dashed border-ink/55 border-b-2">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-4 sm:px-8">
          <Link to="/" className="font-display text-3xl font-extrabold text-brand no-underline">
            Sabha
          </Link>
          <nav aria-label="Main" className="flex gap-6">
            <NavLink to="/" end className={navLink}>
              Events
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-4">
            <p className="font-semibold">{user?.name}</p>
            <button
              type="button"
              onClick={logout}
              className="rounded-[4px] px-2 py-1 font-semibold text-ink-soft underline underline-offset-4 hover:text-ink"
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
        <Outlet />
      </main>
    </div>
  )
}
