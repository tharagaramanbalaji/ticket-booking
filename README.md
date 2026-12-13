# Event Ticket Booking System

A full-stack application for discovering events and booking tickets, built with test-driven development for the Incubyte assessment.

Customers can search upcoming events, book tickets, and view or cancel their bookings. Admins can create, update and archive events, and add seats. Bookings stay correct when several people compete for the last ticket.

## Status

**Phase 8: delivery.** Every feature works in the API and the web app: customers register, log in, browse, search and filter upcoming events, book tickets on a booking page, see their bookings and cancel them before the event starts; admins create, edit and archive events and add seats. Both test suites pass (see the [test report](TEST_REPORT.md)). The AI conversation histories come next.

## Technology

- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2.0, Alembic, PostgreSQL
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, TanStack Query
- **Tests:** pytest, HTTPX2, Vitest, React Testing Library
- **Local environment:** Docker Compose

## Design

The backend is a modular monolith with three features: `auth`, `events` and `bookings`. In each one, routers handle HTTP, services hold the business rules, and SQLAlchemy models map the PostgreSQL tables.

Booking and cancellation lock the event row and run in a single transaction. That prevents overselling and stops a cancellation from returning seats twice.

FastAPI serves interactive API documentation at `/docs`.

The web app is a React single-page app. TanStack Query keeps server data, React Router handles the pages, and every request goes through one API client that attaches the token and turns error responses into messages. Each event category has its own picture, drawn as SVG for this project.

## Screenshots

| | |
|---|---|
| ![Upcoming events, one per row with a picture](screenshots/02-events.png) | ![An event's page](screenshots/03-event-details.png) |
| Upcoming events, with search and filters | An event's page |
| ![Choosing tickets on the booking page](screenshots/04-booking.png) | ![A confirmed booking with its reference](screenshots/05-booking-confirmed.png) |
| Booking page with an order summary | A confirmed booking |
| ![My bookings](screenshots/06-my-bookings.png) | ![An admin managing an event](screenshots/07-admin-event.png) |
| My bookings, where tickets can be cancelled | Admins edit, add seats or archive |
| ![Creating an event](screenshots/08-admin-new-event.png) | ![Logging in](screenshots/01-login.png) |
| Admins create events | Log in |

## Development setup

Prerequisites: Git, Docker with Docker Compose, Python 3.12, and Node.js 22.12 or later.

1. Clone the repository and open its folder.

   ```sh
   git clone https://github.com/tharagaramanbalaji/ticket-booking.git
   cd ticket-booking
   ```

2. Create your local configuration, then replace every `change-me` value in `.env`. Use the same database password in `POSTGRES_PASSWORD`, `DATABASE_URL` and `TEST_DATABASE_URL`. If port 5432 is already in use, change `POSTGRES_PORT` and the port in both URLs.

   ```sh
   cp .env.example .env
   ```

3. Start PostgreSQL and the API. Migrations run and the admin account is created automatically. The API documentation is at http://127.0.0.1:8000/docs.

   ```sh
   docker compose up -d --build
   ```

4. To start the web app as well, add the `app` profile. It opens at http://127.0.0.1:5173.

   ```sh
   docker compose --profile app up -d --build
   ```

### Admin account

Registration only creates customers. The admin is created from `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` when the backend container starts. An existing admin is never changed, so editing `ADMIN_PASSWORD` later does not change the password.

### Working on the backend

To run the backend outside Docker, start only the database with `docker compose up -d db`. Then, from the `backend` folder:

```sh
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt

pytest                           # creates and migrates its own test database
alembic upgrade head             # applies migrations to the development database
python -m app.auth.seed_admin    # creates the admin account
uvicorn app.main:app --reload
```

After changing a model, generate a migration and review it before committing:

```sh
alembic revision --autogenerate -m "describe the change"
```

### Working on the frontend

With the backend running, from the `frontend` folder:

```sh
npm install
npm run dev      # http://127.0.0.1:5173, with /api passed to the backend
npm test         # Vitest and React Testing Library
npm run test:coverage  # the same, with coverage
npm run lint     # oxlint
npm run build    # type-checks and builds for production
```

The development server passes every `/api` request to `API_PROXY_TARGET`, or to http://127.0.0.1:8000 when it is not set, so the browser only ever talks to one address.

## Testing

```sh
cd backend && pytest --cov=app        # 236 tests, 99% coverage
cd frontend && npm run test:coverage  # 113 tests, 97% line coverage
```

The [test report](TEST_REPORT.md) lists the results by area, the concurrency tests and what is not covered.

## My AI Usage

This project is developed with AI assistance:

- **ChatGPT** was used for the specification and architecture, and is used for review.
- **Claude Code** is used for implementation.

Commits that AI contributed to carry a co-author trailer, and complete conversation histories are kept in [prompts/](prompts/README.md). This section will be completed before submission.
