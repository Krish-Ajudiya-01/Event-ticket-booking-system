# System Architecture – Event Ticket Booking System

## 1. Monorepo Architecture

```
event-ticket-booking-system/
├── apps/
│   ├── backend/        # Express + TypeScript REST API + Prisma ORM
│   └── frontend/       # React + TypeScript + Vite + Tailwind CSS SPA
├── docs/               # Requirements traceability & architecture docs
├── prompts/            # Preserved AI session exports (see traceability limitations)
├── reports/            # Actual automated test & coverage reports
├── screenshots/        # Application UI screenshots
├── .env.example        # Safe environment template
└── package.json        # Workspace scripts, ESLint & Prettier config
```

## 2. Backend Layered Design (SOLID)

Request lifecycle follows strict unidirectional layering:

1. **Routes (`src/routes/`)**: Maps HTTP paths and verbs to middleware and controllers.
2. **Middleware (`src/middleware/`)**:
   - `authenticate`: Verifies `Authorization: Bearer <token>` JWT, attaches `req.user`.
   - `authorize`: Enforces role-based access (`ADMIN`, `USER`).
   - `validate`: Parses `body`, `query`, and `params` with Zod schemas.
   - `errorHandler`: Centralizes `AppError`, `ZodError`, and Prisma errors into uniform JSON payloads.
3. **Controllers (`src/controllers/`)**: Extracts validated inputs and delegates to services; formats HTTP responses.
4. **Services (`src/services/`)**: Enforces business rules (unique event codes, positive integer tickets, no past-event bookings, ownership checks, transactional concurrency control).
5. **Repositories (`src/repositories/`)**: Encapsulates Prisma database queries and atomic SQL/transaction operations.

## 3. Database & Concurrency Design

### Entities

- **Users** (`users`): `id` (UUID), `name`, `email` (unique), `password_hash`, `role` (`USER` | `ADMIN`), `created_at`, `updated_at`
- **Events** (`events`): `id` (UUID), `event_code` (unique), `name`, `description`, `venue`, `category`, `image_url`, `starts_at` (UTC), `ticket_price` (`DECIMAL(10,2)`), `seats_available` (INT >= 0), `created_at`, `updated_at`
- **Bookings** (`bookings`): `id` (UUID), `user_id` (FK), `event_id` (FK), `tickets` (INT >= 1), `ticket_price_at_booking` (`DECIMAL(10,2)`), `total_price` (`DECIMAL(12,2)`), `booked_at` (UTC), `status` (`CONFIRMED` | `CANCELLED`)

### Concurrency Safety

- **Booking oversell prevention**: Inside `prisma.$transaction`, the event row is locked or conditionally updated atomically (`UPDATE events SET seats_available = seats_available - $tickets WHERE id = $eventId AND seats_available >= $tickets AND starts_at > NOW()`), guaranteeing zero overselling even under parallel requests.
- **Duplicate cancellation prevention**: Inside `prisma.$transaction`, the booking status is transitioned atomically (`UPDATE bookings SET status = 'CANCELLED' WHERE id = $bookingId AND status = 'CONFIRMED'`), ensuring seats are restored at most once.
- **Historical pricing**: `ticket_price_at_booking` snapshots `event.ticketPrice` at the moment of booking; `total_price` is computed using exact decimal arithmetic (`Prisma.Decimal`).

## 4. Frontend Architecture

- **Auth Context (`context/AuthContext.tsx`)**: Persists JWT & user session cleanly, exposes `login`, `register`, `logout`, and role helpers.
- **API Client (`services/api.ts`)**: Configured Axios instance attaching Bearer tokens and normalizing backend errors.
- **Pages & Components**:
  - `LoginPage` & `RegisterPage`: React Hook Form + Zod client validation + API error display.
  - `EventsPage`: Hero section, search & multi-filter toolbar (category, date range, price range, sorting, pagination), responsive event cards.
  - `EventDetailPage` / Booking modal: Quantity selector, live total calculation, disabled states for sold-out/past/unauthenticated users.
  - `MyBookingsPage`: Local-timezone display, status badges, confirmation modal before cancellation.
  - `AdminDashboardPage`: Guarded by `ADMIN` role; live metrics, event CRUD modals, and add-seats modal.
