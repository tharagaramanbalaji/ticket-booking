# Event Ticket Booking System

A full-stack application for discovering events and booking tickets, built with test-driven development for the Incubyte assessment.

Customers can search upcoming events, book tickets, and view or cancel their bookings. Admins can create, update and archive events, and add seats. Bookings stay correct when several people compete for the last ticket.

## Status

**Phase 4: booking and cancellation are complete, so the backend API is finished.** Customers can register, log in, browse, search and filter upcoming events, book tickets, see their bookings and cancel them before the event starts. Admins can create, update and archive events, and add seats. The frontend comes next.

## Technology

- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2.0, Alembic, PostgreSQL
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, TanStack Query
- **Tests:** pytest, HTTPX2, Vitest, React Testing Library
- **Local environment:** Docker Compose

## Design

The backend is a modular monolith with three features: `auth`, `events` and `bookings`. In each one, routers handle HTTP, services hold the business rules, and SQLAlchemy models map the PostgreSQL tables.

Booking and cancellation lock the event row and run in a single transaction. That prevents overselling and stops a cancellation from returning seats twice.

FastAPI serves interactive API documentation at `/docs`.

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

Instructions for the frontend will be added with the phase that introduces it.

## My AI Usage

This project is developed with AI assistance:

- **ChatGPT** was used for the specification and architecture, and is used for review.
- **Claude Code** is used for implementation.

Commits that AI contributed to carry a co-author trailer, and complete conversation histories are kept in [prompts/](prompts/README.md). This section will be completed before submission.
