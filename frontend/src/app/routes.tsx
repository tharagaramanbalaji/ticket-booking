import type { RouteObject } from 'react-router'
import { AppShell } from '../components/layout/AppShell'
import { LoggedOutOnly, RequireLogin } from '../features/auth/guards'
import { LoginPage } from '../features/auth/LoginPage'
import { RegisterPage } from '../features/auth/RegisterPage'
import { MyBookingsPage } from '../features/bookings/MyBookingsPage'
import { EventDetailsPage } from '../features/events/EventDetailsPage'
import { EventsPage } from '../features/events/EventsPage'
import { NotFoundPage } from '../features/NotFoundPage'

export const routes: RouteObject[] = [
  {
    path: '/login',
    element: (
      <LoggedOutOnly>
        <LoginPage />
      </LoggedOutOnly>
    ),
  },
  {
    path: '/register',
    element: (
      <LoggedOutOnly>
        <RegisterPage />
      </LoggedOutOnly>
    ),
  },
  {
    element: (
      <RequireLogin>
        <AppShell />
      </RequireLogin>
    ),
    children: [
      { index: true, element: <EventsPage /> },
      { path: 'events/:eventId', element: <EventDetailsPage /> },
      { path: 'bookings', element: <MyBookingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
