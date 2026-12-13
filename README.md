# EventHub — Event Ticket Booking System

A full-stack, production-quality **Event Ticket Booking System** built with **Node.js, Express, TypeScript, PostgreSQL, Prisma ORM, React, and Tailwind CSS**, developed using strict **Test-Driven Development (Red-Green-Refactor)**.

---

## 1. Project Overview

EventHub enables users to discover upcoming live events, filter by category/venue/date/price, reserve tickets with real-time seat availability, and manage or cancel their bookings. Administrators have a dedicated console to create, edit, delete events, and manage seat inventory.

## 2. Main Features

- **User Authentication & RBAC**: Secure registration and login with `bcrypt` password hashing, JWT authentication, and `USER` / `ADMIN` role-based access control.
- **Event Discovery & Search**: Browse upcoming events, search by name or venue, filter by category, date range, and price range, with sorting and pagination.
- **Transactional Ticket Booking**: Atomic PostgreSQL transactions prevent overselling under concurrent requests, validate integer ticket counts, block past-event bookings, and preserve historical ticket prices (`ticketPriceAtBooking`).
- **Booking Cancellation**: Owners can cancel confirmed bookings before the event starts; atomic conditional updates prevent duplicate cancellations and double seat restoration.
- **Booking History Retention**: Events with bookings cannot be deleted; admins can archive them while keeping bookings available in user history.
- **Inventory Accounting**: While confirmed bookings exist, administrators cannot replace an event's available seat count; they can add inventory with the dedicated endpoint, and cancellations restore only the seats booked.
- **Admin Dashboard**: Live event statistics, event creation/editing/deletion, and seat inventory management.
- **API Documentation**: Interactive Swagger/OpenAPI documentation served at `/api/docs`.

## 3. Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, React Hook Form, Zod, Lucide React
- **Backend**: Node.js, Express.js, TypeScript, JWT (`jsonwebtoken`), `bcryptjs`, Zod, Helmet, CORS, Express Rate Limit, Swagger/OpenAPI
- **Database**: PostgreSQL, Prisma ORM, Prisma Migrations
- **Testing**: Vitest, Supertest, React Testing Library, Playwright (E2E)
- **Tooling**: Git, ESLint, Prettier

## 4. Architecture Overview

The repository is structured as a clean npm workspaces monorepo:

- `apps/backend/src/`: Layered Express API (`routes` → `middleware` → `controllers` → `services` → `repositories` → `prisma`).
- `apps/frontend/src/`: React SPA (`pages`, `components`, `layouts`, `context`, `services`, `utils`, `types`).
- `docs/`: [requirements-traceability.md](docs/requirements-traceability.md) and [architecture.md](docs/architecture.md).
- `reports/`: Actual test execution results in [test-report.md](reports/test-report.md).
- `prompts/`: Preserved Antigravity session export. Later Copilot sessions are not included; no conversation history has been reconstructed.
- `screenshots/`: Application screenshots captured from the live running app.

## 5. Database Schema Overview

Normalized PostgreSQL schema managed via Prisma (`apps/backend/prisma/schema.prisma`):

- **Users (`users`)**: `id` (UUID), `name`, `email` (unique), `password_hash`, `role` (`USER` | `ADMIN`), `created_at`, `updated_at`
- **Events (`events`)**: `id` (UUID), `event_code` (unique), `name`, `description`, `venue`, `category`, `image_url`, `starts_at` (UTC), `ticket_price` (`DECIMAL(10,2)`), `seats_available` (INT ≥ 0), `created_at`, `updated_at`
- **Bookings (`bookings`)**: `id` (UUID), `user_id` (FK), `event_id` (FK), `tickets` (INT ≥ 1), `ticket_price_at_booking` (`DECIMAL(10,2)`), `total_price` (`DECIMAL(12,2)`), `booked_at` (UTC), `status` (`CONFIRMED` | `CANCELLED`)

## 6. API Endpoint Documentation

Interactive OpenAPI docs are available at `http://localhost:4000/api/docs` when the backend is running.

| Method   | Endpoint                    | Access    | Description                                       |
| -------- | --------------------------- | --------- | ------------------------------------------------- |
| `POST`   | `/api/auth/register`        | Public    | Register a new `USER` account                     |
| `POST`   | `/api/auth/login`           | Public    | Authenticate and receive JWT                      |
| `GET`    | `/api/auth/me`              | Protected | Get current authenticated user                    |
| `GET`    | `/api/events`               | Protected | List all upcoming events                          |
| `GET`    | `/api/events/search`        | Protected | Search/filter/paginate events                     |
| `GET`    | `/api/events/:id`           | Protected | Get single event details                          |
| `POST`   | `/api/events`               | Admin     | Create a new event                                |
| `PUT`    | `/api/events/:id`           | Admin     | Update event details                              |
| `DELETE` | `/api/events/:id`           | Admin     | Delete an event                                   |
| `POST`   | `/api/events/:id/archive`   | Admin     | Archive an event without removing booking history |
| `POST`   | `/api/events/:id/add-seats` | Admin     | Add available seats                               |
| `POST`   | `/api/events/:id/book`      | Protected | Book tickets atomically                           |
| `GET`    | `/api/bookings/me`          | Protected | List logged-in user's bookings                    |
| `POST`   | `/api/bookings/:id/cancel`  | Protected | Cancel own booking before start                   |

## 7. Environment Setup

Copy `.env.example` to `.env` at the repository root and configure your values:

```bash
cp .env.example .env
```

Never commit `.env` or real production secrets.

Production deployments must set `NODE_ENV=production`, an explicit `DATABASE_URL`, and a unique, random `JWT_SECRET` of at least 32 bytes. The known local PostgreSQL credentials and development JWT fallback are rejected in production. Admin seeding in production also requires explicit `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` values; the development-only seed defaults and example placeholders are rejected.

## 8. PostgreSQL Setup

The application connects to PostgreSQL using `DATABASE_URL` in `.env`.
In local development (`NODE_ENV=development`), if no external PostgreSQL server is listening on port `5432`, the backend automatically starts a local PostgreSQL instance (`embedded-postgres`) backed by `.postgres-data/`.

## 9. Backend Installation & Startup

```bash
npm install
npm --workspace=apps/backend run db:generate
npm run dev:backend
```

Backend runs on `http://localhost:4000`.

## 10. Frontend Installation & Startup

```bash
npm run dev:frontend
```

Frontend runs on `http://localhost:5173` and proxies `/api` requests to `http://localhost:4000`.

## 11. Prisma Migration Instructions

```bash
npm --workspace=apps/backend tsx src/utils/runWithLocalPg.ts "npx prisma migrate deploy"
```

Or against an already-running PostgreSQL server:

```bash
npm run db:migrate
```

## 12. Database Seed Instructions

```bash
npm --workspace=apps/backend tsx src/utils/runWithLocalPg.ts "npx tsx prisma/seed.ts"
```

This seeds 6 upcoming sample events and creates the bootstrap admin account. Development may use local-only seed defaults; production requires explicit admin email and password values and does not print credentials.

## 13. Testing Commands

```bash
npm run test:backend     # Vitest + Supertest against isolated test PostgreSQL
npm run test:frontend    # Vitest + React Testing Library
npm run test:e2e         # Playwright end-to-end tests
npm run typecheck        # TypeScript strict checks
npm run lint             # ESLint across backend and frontend
npm run build            # Production builds for backend and frontend
```

## 14. Test Coverage Information

See [reports/test-report.md](reports/test-report.md) for the complete executed test results and coverage summary.

## 15. Application Screenshots

| Login                              | Events Dashboard                                         |
| ---------------------------------- | -------------------------------------------------------- |
| ![Login](screenshots/01-login.png) | ![Events Dashboard](screenshots/02-events-dashboard.png) |

| Event Booking                                      | My Bookings                                    |
| -------------------------------------------------- | ---------------------------------------------- |
| ![Event Booking](screenshots/03-event-booking.png) | ![My Bookings](screenshots/04-my-bookings.png) |

| Admin Dashboard                                        |
| ------------------------------------------------------ |
| ![Admin Dashboard](screenshots/05-admin-dashboard.png) |

## 16. My AI Usage

### AI Tools Used

- **Antigravity** (Google DeepMind agentic AI coding assistant) was used throughout the project lifecycle.
- **GitHub Copilot Agent in VS Code** was used for later audit fixes, test-harness verification, and this documentation cleanup.

### How AI Was Used

- **Architecture & Requirements**: Analyzed the assessment PDF and structured the requirements traceability matrix (`docs/requirements-traceability.md`) and layered monorepo architecture (`docs/architecture.md`).
- **TDD Workflow**: Wrote failing Vitest/Supertest tests first (Red) for Authentication, Event Management, Transactional Booking, and Cancellation before implementing the corresponding services and repositories (Green).
- **Frontend & E2E**: Built the React + Tailwind CSS pages, React Hook Form + Zod validations, React Testing Library unit tests, and Playwright E2E scenarios.
- **Debugging**: Diagnosed a local port `5433` collision on Windows and updated the test harness to dynamically allocate a free PostgreSQL port, plus added a `localStorage` polyfill for Node 26 + jsdom in frontend tests.

### Manual Review & Verification

- Reviewed business rules, SQL/Prisma transaction boundaries, decimal monetary calculations, and commit history. The AI-assisted commits have co-author trailers, but currently have one blank line before each trailer instead of the two required by the assessment. The trailer-less README-only commit could not be attributed to AI from the available history.

### Reflection

- Using Antigravity accelerated boilerplate setup, test scaffolding, and end-to-end verification. Copilot Agent supported later audit fixes and verification. The preserved prompt export does not include every later Copilot session; no transcript has been recreated.

# event-ticket-booking-system
