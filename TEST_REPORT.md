# Test report

Every figure below comes from an actual run on 13 December 2026, at commit `c884508`.

| Suite | Tests | Result | Line / statement coverage |
|---|---|---|---|
| Backend (pytest, PostgreSQL 17) | 246 | 246 passed | 98% (741 of 758 statements) |
| Frontend (Vitest, React Testing Library) | 122 | 122 passed | 96.3% lines (625 of 649 lines) |

## How to reproduce

Start the database with `docker compose up -d db`, then:

```sh
cd backend
pytest --cov=app --cov-report=term       # 246 passed in about 35 seconds

cd ../frontend
npm run test:coverage                     # 122 passed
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
| | `tests/events/test_event_sections.py` | 8 |
| | `tests/events/test_archive_event.py` | 6 |
| | `tests/events/test_event_details.py` | 5 |
| | `tests/events/test_event_constraints.py` | 3 |
| Bookings | `tests/bookings/test_book_tickets.py` | 24 |
| | `tests/bookings/test_my_bookings.py` | 13 |
| | `tests/bookings/test_cancel_booking.py` | 11 |
| | `tests/bookings/test_booking_constraints.py` | 9 |
| | `tests/bookings/test_section_bookings.py` | 2 |
| Core | `tests/core/test_dependencies.py` | 15 |
| | `tests/core/test_errors.py` | 7 |
| | `tests/core/test_config.py` | 5 |
| | `tests/core/test_database.py` | 2 |
| | `tests/core/test_security.py` | 2 |
| App | `tests/test_health.py`, `tests/test_migrations.py` | 2 |

### Concurrency

These tests send simultaneous requests over separate database connections and commit real transactions:

- `test_two_customers_racing_for_the_last_ticket_get_one_booking`: exactly one booking succeeds and the seat count never goes below zero.
- `test_two_customers_racing_for_last_section_ticket_get_one_booking`: two customers racing for the last seat in a ticket section produce one booking and zero available seats in that section.
- `test_simultaneous_registrations_create_one_account`: two registrations with the same email create one account.
- `test_simultaneous_requests_cannot_share_an_event_code`: two events cannot be created with the same code.

Cancelling a booking twice returns its seats only once (`test_a_booking_cannot_be_cancelled_twice`).

### Not covered

Seventeen statements across five modules:

- `auth/seed_admin.py` (line 63), `auth/service.py` (line 29), `bookings/service.py` (line 47), `events/schemas.py` (line 53): one guard branch each.
- `events/service.py` (13 statements across lines 110, 118, 161, 163, 170, 206, 227–229, 250, 264–273, 328): defensive fallback/repricing edge branches in section updates and queries.

## Frontend

The tests use the app as a person would: they find elements by role and label, type and click with `user-event`, and replace the network at the API boundary with Mock Service Worker. Dates are tested in the Asia/Kolkata timezone.

| Area | File | Tests |
|---|---|---|
| Access and navigation | `app/access.test.tsx` | 7 |
| Page titles, skip link, and focus | `app/page-focus.test.tsx` | 8 |
| Login | `features/auth/LoginPage.test.tsx` | 7 |
| Registration | `features/auth/RegisterPage.test.tsx` | 10 |
| Event list | `features/events/EventsPage.test.tsx` | 11 |
| Search and filters | `features/events/EventSearch.test.tsx` | 8 |
| Event page | `features/events/EventDetailsPage.test.tsx` | 5 |
| Booking | `features/bookings/BookTickets.test.tsx` | 10 |
| Venue zone booking | `features/bookings/SectionBooking.test.tsx` | 5 |
| My bookings | `features/bookings/MyBookings.test.tsx` | 7 |
| Cancelling | `features/bookings/CancelBooking.test.tsx` | 6 |
| Creating events (admin) | `features/admin/CreateEvent.test.tsx` | 5 |
| Sectioned event form (admin) | `features/admin/SectionEventForm.test.tsx` | 2 |
| Managing events (admin) | `features/admin/ManageEvent.test.tsx` | 8 |
| API client | `services/api-client.test.ts` | 12 |
| Formatting, timezones, pictures | `lib/*.test.ts` | 11 |

Coverage: 95.13% of statements (684/719), 86.64% of branches (584/674), 95.96% of functions (214/223) and 96.3% of lines (625/649).

### Not covered

- `features/bookings/BookingPanel.tsx` (lines 111–112, 151 and adjacent branches): the "Book more tickets" reset path after a booking and disabled stepper boundary branch.
- `lib/event-form.ts` (lines 133, 168, 232–242) and `features/admin/EventForm.tsx` (lines 89, 146, 179): server `VALIDATION_ERROR` field-mapping fallback and editing branches covered client-side before submission.
- Minor empty/fallback UI guards in `features/bookings/SectionZoneMap.tsx` and helper inputs.

## Test-driven history

Each feature was committed as a failing test first and the code that makes it pass second; 34 of the 90 commits before this documentation update are `test:` commits. For the frontend phases 6 and 7, the redesign, polish improvements, and optional section-based booking, each commit was verified from a clean run with tests written before the implementation that turns them green.
