# Test report

Every figure below comes from an actual run on 12 December 2026, at commit `fc9c181` plus the coverage tooling added with this report.

| Suite | Tests | Result | Line coverage |
|---|---|---|---|
| Backend (pytest, PostgreSQL 17) | 236 | 236 passed | 99% (594 of 597 statements) |
| Frontend (Vitest, React Testing Library) | 113 | 113 passed | 97% (496 of 511 lines) |

## How to reproduce

Start the database with `docker compose up -d db`, then:

```sh
cd backend
pytest --cov=app --cov-report=term       # 236 passed in about 35 seconds

cd ../frontend
npm run test:coverage                     # 113 passed
```

Environment of the run: Windows 11, Python 3.12.9, Node.js 22.24.0, PostgreSQL 17.12 in Docker.

## Backend

The tests run against a dedicated PostgreSQL database that is built by the Alembic migrations, so the migrations are tested too. SQLite is never used, because it cannot lock rows with `SELECT ... FOR UPDATE`.

| Area | File | Tests |
|---|---|---|
| Auth | `tests/auth/test_registration.py` | 16 |
| | `tests/auth/test_login.py` | 8 |
| | `tests/auth/test_seed_admin.py` | 6 |
| Events | `tests/events/test_create_event.py` | 28 |
| | `tests/events/test_search_events.py` | 32 |
| | `tests/events/test_update_event.py` | 17 |
| | `tests/events/test_add_seats.py` | 13 |
| | `tests/events/test_list_events.py` | 12 |
| | `tests/events/test_archive_event.py` | 6 |
| | `tests/events/test_event_details.py` | 5 |
| | `tests/events/test_event_constraints.py` | 3 |
| Bookings | `tests/bookings/test_book_tickets.py` | 24 |
| | `tests/bookings/test_my_bookings.py` | 13 |
| | `tests/bookings/test_cancel_booking.py` | 11 |
| | `tests/bookings/test_booking_constraints.py` | 9 |
| Core | `tests/core/test_dependencies.py` | 15 |
| | `tests/core/test_errors.py` | 7 |
| | `tests/core/test_config.py` | 5 |
| | `tests/core/test_database.py` | 2 |
| | `tests/core/test_security.py` | 2 |
| App | `tests/test_health.py`, `tests/test_migrations.py` | 2 |

### Concurrency

These tests send simultaneous requests over separate database connections and commit real transactions:

- `test_two_customers_racing_for_the_last_ticket_get_one_booking`: exactly one booking succeeds and the seat count never goes below zero.
- `test_simultaneous_registrations_create_one_account`: two registrations with the same email create one account.
- `test_simultaneous_requests_cannot_share_an_event_code`: two events cannot be created with the same code.

Cancelling a booking twice returns its seats only once (`test_a_booking_cannot_be_cancelled_twice`).

### Not covered

Three statements: one branch each in `auth/seed_admin.py`, `auth/service.py` and `events/service.py`.

## Frontend

The tests use the app as a person would: they find elements by role and label, type and click with `user-event`, and replace the network at the API boundary with Mock Service Worker. Dates are tested in the Asia/Kolkata timezone.

| Area | File | Tests |
|---|---|---|
| Access and navigation | `app/access.test.tsx` | 7 |
| Page titles and focus | `app/page-focus.test.tsx` | 7 |
| Login | `features/auth/LoginPage.test.tsx` | 7 |
| Registration | `features/auth/RegisterPage.test.tsx` | 10 |
| Event list | `features/events/EventsPage.test.tsx` | 11 |
| Search and filters | `features/events/EventSearch.test.tsx` | 7 |
| Event page | `features/events/EventDetailsPage.test.tsx` | 5 |
| Booking | `features/bookings/BookTickets.test.tsx` | 10 |
| My bookings | `features/bookings/MyBookings.test.tsx` | 7 |
| Cancelling | `features/bookings/CancelBooking.test.tsx` | 6 |
| Creating events (admin) | `features/admin/CreateEvent.test.tsx` | 5 |
| Managing events (admin) | `features/admin/ManageEvent.test.tsx` | 8 |
| API client | `services/api-client.test.ts` | 12 |
| Formatting, timezones, pictures | `lib/*.test.ts` | 11 |

Coverage: 96.6% of statements, 86.8% of branches, 97.7% of functions and 97.1% of lines.

### Not covered

- `lib/event-form.ts`, lines 107–117: placing a server `VALIDATION_ERROR` on individual form fields. The form checks the same rules before sending, so the server's field list is not reached in any test.
- `features/bookings/BookingPanel.tsx`, lines 74–75 and 101: the "Book more tickets" button after a booking, and one disabled state of the ticket stepper.

## Test-driven history

Each feature was committed as a failing test first and the code that makes it pass second; 31 of the 82 commits so far are `test:` commits. For the frontend phases 6 and 7 and the redesign, every commit was also checked from a clean export: each test commit fails and the commit after it passes.
