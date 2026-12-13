# Event Ticket Booking System

A full-stack application for discovering events and booking tickets, built with test-driven development for the Incubyte assessment.

Customers can search upcoming events, book tickets (including interactive venue zone selection for multi-tier events), and view or cancel their bookings. Admins can create, update and archive events, configure optional ticket sections, and add seats. Bookings stay correct when several people compete for the last ticket.

## Status

**Phase 8: delivery (complete).** Every feature works in the API and the web app: customers register, log in, browse, search and filter upcoming events, choose a venue zone when an event uses tiered sections, book tickets on a booking page, see their bookings and cancel them before the event starts; admins create, edit and archive events, configure optional ticket sections with presets, and add seats. Both test suites pass (see the [test report](TEST_REPORT.md)), and the redacted AI conversation histories are recorded in [prompts/](prompts/README.md).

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

## Deploying (Managed PaaS Split)

To host the database, API, and web app separately on managed platforms:

1. **PostgreSQL 17 (Neon, Supabase, or Render Postgres):** Create a database and copy its direct connection string (`postgres://` and `postgresql://` URLs automatically use the `psycopg` driver).
2. **Backend (Render via [render.yaml](render.yaml), or Railway / Fly.io):** Deploy `./backend` from [backend/Dockerfile](backend/Dockerfile). Migrations and `seed_admin` run automatically on boot and bind `$PORT`. Set `DATABASE_URL`, `JWT_SECRET_KEY`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `CORS_ORIGINS` (your frontend origin, e.g. `https://your-app.vercel.app`). Health check path: `/api/health`.
3. **Frontend (Vercel, Netlify, or Cloudflare Pages):** Deploy `./frontend` (`npm run build`, output `dist`). Set `VITE_API_BASE_URL` to your deployed backend URL. [frontend/vercel.json](frontend/vercel.json) and [frontend/public/_redirects](frontend/public/_redirects) handle client-side React Router paths on refresh.

## Testing

```sh
cd backend && pytest --cov=app        # 246 tests, 98% coverage
cd frontend && npm run test:coverage  # 122 tests, 96.3% line coverage
```

The [test report](TEST_REPORT.md) lists the results by area, the concurrency tests and what is not covered.

## My AI Usage

This project was developed with AI assistance across the full delivery lifecycle:

- **ChatGPT** was used for initial requirements specification, database and API architecture design, and mid-project review.
- **Claude Code** was used for test-driven implementation across Phases 1–7, code/design review subagents, and initial Phase 8 verification.
- **Antigravity (Gemini)** continued Phase 8 from Claude Code's handoff: finishing frontend polish and accessibility refinements, designing and building optional section-based booking with the centered Stage & Venue Zone map, verifying Docker/PostgreSQL/Vitest suites, and preparing the final delivery docs.

Commits that AI contributed to carry `Co-authored-by` trailers matching the active assistant (`Claude` or `Gemini`), and redacted conversation histories are kept in [prompts/](prompts/README.md).
