# Requirements Traceability Matrix – Event Ticket Booking System (Incubyte Assessment)

**Primary Sources:**
1. `Event Ticket Booking System Incubyte Assessment.pdf`
2. Project Specification & Engineering Guidelines

**Last Updated:** 2026-12-11

---

## 1. Functional Requirements – Authentication & Authorization

| ID | Requirement | Source | Implementation Target | Verification / Test Case | Status |
|---|---|---|---|---|---|
| AUTH-01 | Register user with `name`, `email`, and `password` (`POST /api/auth/register`) | PDF §1, Spec §5 | `authController.register`, `authService.register` | `auth.test.ts`: successful registration | Pending |
| AUTH-02 | Prevent duplicate email registrations with clear error | Spec §5 | `authService.register`, unique DB constraint on `users.email` | `auth.test.ts`: duplicate email rejected (409) | Pending |
| AUTH-03 | Hash passwords using `bcrypt`; never store or return plain-text passwords | Spec §5, §11 | `utils/password.ts`, `users.passwordHash` | `auth.test.ts`: password hashed in DB, omitted from responses | Pending |
| AUTH-04 | Public registration must never allow users to assign themselves `ADMIN` role | Spec §5 | `authValidator.registerSchema` ignores/forbids role, hardcodes `USER` | `auth.test.ts`: role defaults to `USER` even if `ADMIN` passed | Pending |
| AUTH-05 | Login with email & password (`POST /api/auth/login`) and return JWT token + user profile | PDF §1, Spec §5 | `authController.login`, `authService.login`, `utils/jwt.ts` | `auth.test.ts`: valid login returns JWT; invalid returns 401 | Pending |
| AUTH-06 | Validate JWT on all protected routes via authentication middleware | PDF §1, Spec §5 | `middleware/authenticate.ts` | `auth.test.ts`: missing/invalid/expired JWT returns 401 | Pending |
| AUTH-07 | Role-based authorization middleware (`USER` vs `ADMIN`) | PDF §1, Spec §5 | `middleware/authorize.ts` | `auth.test.ts` & `events.test.ts`: `USER` rejected (403) on admin endpoints | Pending |
| AUTH-08 | Secure admin bootstrap / database seed mechanism without hardcoded prod secrets | Spec §5 | `prisma/seed.ts` reading env vars (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`) | Seed script tested and documented in `.env.example` | Pending |

---

## 2. Functional Requirements – Event Management APIs

| ID | Requirement | Source | Implementation Target | Verification / Test Case | Status |
|---|---|---|---|---|---|
| EVT-01 | `POST /api/events` creates an event (Admin only) with UUID, unique `eventCode`, `name`, `venue`, `category`, `startsAt`, `ticketPrice`, `seatsAvailable` | PDF §1, Spec §6 | `eventController.create`, `eventService.create` | `events.test.ts`: admin creates event (201); user gets 403 | Pending |
| EVT-02 | Enforce unique `eventCode` on create and update; reject duplicates with clear error | PDF §2, Spec §6 | `eventService`, Prisma unique index on `events.event_code` | `events.test.ts`: duplicate eventCode returns 409 | Pending |
| EVT-03 | `GET /api/events` returns all upcoming events (protected route) | PDF §1, Spec §6 | `eventController.listUpcoming`, `eventRepository.findUpcoming` | `events.test.ts`: returns only `startsAt > now` sorted ascending | Pending |
| EVT-04 | `GET /api/events/search` filters by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` with pagination & sorting | PDF §1, Spec §6 | `eventController.search`, `eventRepository.search` | `events.test.ts`: filter by name, venue, category, date range, price range, pagination | Pending |
| EVT-05 | `PUT /api/events/:id` updates event details (Admin only) | PDF §1, Spec §6 | `eventController.update`, `eventService.update` | `events.test.ts`: admin updates event; non-admin 403; duplicate code 409 | Pending |
| EVT-06 | `DELETE /api/events/:id` deletes an event (Admin only) | PDF §1, Spec §6 | `eventController.remove`, `eventService.remove` | `events.test.ts`: admin deletes event; non-admin 403 | Pending |
| EVT-07 | `POST /api/events/:id/add-seats` adds available seats `{ "seats": N }` (Admin only) | PDF §1, Spec §6 | `eventController.addSeats`, `eventService.addSeats` | `events.test.ts`: seats increment atomically; invalid count rejected; non-admin 403 | Pending |

---

## 3. Functional Requirements – Ticket Booking & Cancellation APIs

| ID | Requirement | Source | Implementation Target | Verification / Test Case | Status |
|---|---|---|---|---|---|
| BKG-01 | `POST /api/events/:id/book` books `tickets` (protected) | PDF §1, Spec §7 | `bookingController.book`, `bookingService.bookTickets` | `bookings.test.ts`: book 1 or multiple tickets (201) | Pending |
| BKG-02 | Ticket count must be a whole integer >= 1 (reject 0, negative, fractional, non-numeric) | PDF §2, Spec §7 | `bookingValidator.bookSchema` | `bookings.test.ts`: rejects 0, -1, 1.5 without modifying seats | Pending |
| BKG-03 | Requested ticket quantity must not exceed `seatsAvailable`; failed validations leave seats unchanged | PDF §2, Spec §7 | `bookingService.bookTickets` (atomic update) | `bookings.test.ts`: exceeding seats returns 409/400 and leaves seats intact | Pending |
| BKG-04 | Past events (`startsAt <= now`) cannot be booked | PDF §2, Spec §7 | `bookingService.bookTickets` | `bookings.test.ts`: past event booking rejected | Pending |
| BKG-05 | Atomic DB transaction prevents overselling under concurrent requests | Spec §7, BR-3 | PostgreSQL `prisma.$transaction` with conditional update / row lock | `bookings.test.ts`: parallel `Promise.all` booking requests cannot oversell | Pending |
| BKG-06 | Persist booking with `userId`, `eventId`, `tickets`, `ticketPriceAtBooking`, `totalPrice`, `bookedAt`, `status = CONFIRMED` | PDF §2, Spec §7 | `bookingRepository.createInTx` | `bookings.test.ts`: exact decimal `totalPrice` and historical `ticketPriceAtBooking` preserved after event price update | Pending |
| BKG-07 | `GET /api/bookings/me` returns logged-in user's bookings with event info, tickets, prices, date, status | PDF §1, Spec §7 | `bookingController.listMine`, `bookingRepository.findByUserId` | `bookings.test.ts`: returns only current user's bookings with event metadata | Pending |
| BKG-08 | `POST /api/bookings/:id/cancel` cancels booking and restores seats atomically | PDF §1-2, Spec §7 | `bookingController.cancel`, `bookingService.cancelBooking` | `cancellations.test.ts`: status becomes `CANCELLED`, seats restored | Pending |
| BKG-09 | Only original booking owner can cancel | PDF §2, Spec §7 | `bookingService.cancelBooking` ownership check | `cancellations.test.ts`: another user gets 403 | Pending |
| BKG-10 | Cancellation allowed only before event starts (`startsAt > now`) | PDF §2, Spec §7 | `bookingService.cancelBooking` | `cancellations.test.ts`: post-start cancellation rejected | Pending |
| BKG-11 | Prevent duplicate cancellation & double seat restoration under concurrent requests | PDF §2, Spec §7 | Conditional atomic update `WHERE id = ? AND status = 'CONFIRMED'` inside transaction | `cancellations.test.ts`: second cancel rejected; concurrent cancels restore seats exactly once | Pending |

---

## 4. Database Design Requirements

| ID | Requirement | Implementation Target | Status |
|---|---|---|---|
| DB-01 | Normalized PostgreSQL schema with `Users`, `Events`, `Bookings` tables | `apps/backend/prisma/schema.prisma` | Pending |
| DB-02 | `Users`: `id` (UUID), `name`, `email` (unique), `passwordHash`, `role` (`USER`\|`ADMIN`), `createdAt`, `updatedAt` | `schema.prisma` | Pending |
| DB-03 | `Events`: `id` (UUID), `eventCode` (unique), `name`, `venue`, `category`, `startsAt` (UTC), `ticketPrice` (`Decimal(10,2)`), `seatsAvailable` (Int), `createdAt`, `updatedAt` | `schema.prisma` | Pending |
| DB-04 | `Bookings`: `id` (UUID), `userId` (FK), `eventId` (FK), `tickets` (Int), `ticketPriceAtBooking` (`Decimal(10,2)`), `totalPrice` (`Decimal(12,2)`), `bookedAt` (UTC), `status` (`CONFIRMED`\|`CANCELLED`) | `schema.prisma` | Pending |
| DB-05 | Appropriate indexes, foreign keys, check constraints, and Prisma migrations | `prisma/migrations/` | Pending |
| DB-06 | Separate test database configuration so automated tests never touch dev data | `.env.test` / Vitest setup | Pending |

---

## 5. Frontend UI/UX Requirements

| ID | Requirement | Implementation Target | Status |
|---|---|---|---|
| UI-01 | Clean light theme, deep navy text, violet/blue accent, rounded cards, Lucide icons, responsive design | `apps/frontend/src/index.css`, `tailwind.config.*` | Pending |
| UI-02 | Login Page with email, password, validation errors, loading state, link to register | `pages/LoginPage.tsx` | Pending |
| UI-03 | Registration Page with name, email, password, confirm password, validation, link to login | `pages/RegisterPage.tsx` | Pending |
| UI-04 | Events Dashboard / Homepage with hero section, upcoming events from backend API, search bar, category/date/price filters, pagination/sorting, event cards | `pages/EventsPage.tsx`, `components/EventCard.tsx` | Pending |
| UI-05 | Event Booking Interface: full details, ticket price, available seats, quantity selector, dynamic total price, confirmation & errors; disabled when sold out, started, or unauthenticated | `pages/EventDetailPage.tsx` / `components/BookingModal.tsx` | Pending |
| UI-06 | My Bookings Page: event name, venue, local-timezone date/time, tickets, total price, booking date, CONFIRMED/CANCELLED badges, Cancel button with confirmation dialog (disabled/hidden when started or cancelled) | `pages/MyBookingsPage.tsx` | Pending |
| UI-07 | Admin Dashboard (ADMIN route guard): stats (total events, upcoming, available seats, booking overview), create/edit/delete event, add seats, confirmation dialogs | `pages/AdminDashboardPage.tsx` | Pending |
| UI-08 | Display UTC timestamps in user's local timezone | `utils/formatDate.ts` | Pending |

---

## 6. Non-Functional, Testing & Deliverable Requirements

| ID | Requirement | Implementation Target | Status |
|---|---|---|---|
| NFR-01 | Clean monorepo (`apps/backend`, `apps/frontend`, `docs/`, `prompts/`, `screenshots/`, `reports/`) | Workspace structure | Pending |
| NFR-02 | Centralized error handling, Zod validation, CORS, rate limiting, Helmet/security headers | `apps/backend/src/middleware/` | Pending |
| NFR-03 | Swagger / OpenAPI API documentation | `apps/backend/src/config/swagger.ts`, `/api/docs` | Pending |
| NFR-04 | ESLint, Prettier, strict TypeScript configuration | Root & app configs | Pending |
| NFR-05 | Strict TDD Red-Green-Refactor commit history with AI co-author trailer after 2 blank lines | Git commit log | Pending |
| NFR-06 | Backend test suite (Vitest + Supertest) covering all specified auth, event, booking, concurrency, cancellation cases | `apps/backend/tests/` | Pending |
| NFR-07 | Frontend unit/component tests (Vitest + React Testing Library) covering all 10 required flows | `apps/frontend/tests/` | Pending |
| NFR-08 | End-to-End tests (Playwright) covering full user booking/cancel flow & admin management flow | `apps/frontend/e2e/` or `e2e/` | Pending |
| NFR-09 | `README.md` with all 16 required sections including `My AI Usage` and screenshots | `README.md` | Pending |
| NFR-10 | `reports/test-report.md` with real executed test counts, pass/fail, coverage, and date | `reports/test-report.md` | Pending |
| NFR-11 | `screenshots/` containing genuine application screenshots | `screenshots/` | Pending |
| NFR-12 | `prompts/` containing complete unedited AI session history (with sensitive data redacted if required) | `prompts/` | Pending |
| NFR-13 | `.env.example` without real secrets | `.env.example` | Pending |
