# Event Ticket Booking System

A full-stack application for discovering events and booking tickets, built with test-driven development for the Incubyte assessment.

Customers can search upcoming events, book tickets, and view or cancel their bookings. Admins can create, update and archive events, and add seats. Bookings stay correct when several people compete for the last ticket.

## Status

**Phase 1: backend foundation.** The API has a health endpoint, a shared error format and a database connection. This README grows with each phase.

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

3. Start PostgreSQL.

   ```sh
   docker compose up -d db
   ```

4. Install the backend and run its tests. The test database is created automatically.

   ```sh
   cd backend
   python -m venv .venv
   source .venv/bin/activate   # Windows: .venv\Scripts\activate
   pip install -r requirements-dev.txt
   pytest
   ```

5. Start the API, then open http://127.0.0.1:8000/docs.

   ```sh
   uvicorn app.main:app --reload
   ```

Instructions for migrations, the admin account and the frontend will be added with the phases that introduce them.

## My AI Usage

This project is developed with AI assistance:

- **ChatGPT** was used for the specification and architecture, and is used for review.
- **Claude Code** is used for implementation.

Commits that AI contributed to carry a co-author trailer, and complete conversation histories are kept in [prompts/](prompts/README.md). This section will be completed before submission.
