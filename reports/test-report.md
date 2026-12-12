# Test Execution Report – Event Ticket Booking System

**Execution Date:** 2026-12-12  
**Environment:** Windows, Node.js v26.3.0, PostgreSQL (isolated test database on port 5435 via `embedded-postgres`)

---

## Summary

| Suite | Framework | Test Files | Total Tests | Passed | Failed |
|---|---|---|---|---|---|
| Backend Integration & Unit | Vitest + Supertest | 4 | 28 | 28 | 0 |
| Frontend Component & Unit | Vitest + React Testing Library | 1 | 6 | 6 | 0 |
| End-to-End (E2E) | Playwright (Microsoft Edge) | 1 | 2 | 2 | 0 |
| **Total** | | **6** | **36** | **36** | **0** |

---

## Backend Test Suites (`npm run test:backend`)

1. **`tests/auth.test.ts`** — 10/10 passed
   - User registration, `bcrypt` password hashing, JWT issuance
   - Duplicate email rejection (`409`), case-insensitive email normalization
   - Prevention of `ADMIN` role self-assignment during public registration
   - Input validation (`400`), login success (`200`) & invalid credentials (`401`)
   - JWT middleware (`401` on missing/invalid token) & RBAC (`403` for `USER` on `ADMIN` routes)
2. **`tests/events.test.ts`** — 7/7 passed
   - Admin event creation (`201`), non-admin rejection (`403`), duplicate `eventCode` rejection (`409`)
   - Upcoming events listing (`GET /api/events`)
   - Multi-filter search (`name`, `venue`, `category`, `startDate`/`endDate`, `minPrice`/`maxPrice`), pagination, and sorting
   - Event update, duplicate `eventCode` update rejection, `add-seats`, and event deletion
3. **`tests/bookings.test.ts`** — 7/7 passed
   - Single and multi-ticket booking with accurate `seatsAvailable` deduction and decimal `totalPrice`
   - Rejection of `0`, negative, and fractional ticket counts (`400`) without modifying seats
   - Rejection of over-capacity and past-event bookings without modifying seats
   - Historical `ticketPriceAtBooking` preservation after admin price updates
   - Concurrent booking oversell prevention (`Promise.all` parallel requests)
   - `GET /api/bookings/me` user isolation
4. **`tests/cancellations.test.ts`** — 4/4 passed
   - Atomic booking cancellation and seat restoration
   - Ownership enforcement (`403` for another user)
   - Pre-event-start enforcement (`400` after start)
   - Duplicate and concurrent cancellation safety (seats restored at most once)

## Frontend Test Suite (`npm run test:frontend`)

- **`tests/app.test.tsx`** — 6/6 passed
  - Login form validation & submission
  - Registration form validation & password confirmation mismatch check
  - Events display, category filtering, and sold-out disabled button state
  - Ticket quantity selector, dynamic total price calculation, and booking confirmation
  - My Bookings display & cancellation confirmation modal
  - `/admin` route protection for non-`ADMIN` users

## End-to-End Test Suite (`npm run test:e2e`)

- **`e2e/app.spec.ts`** — 2/2 passed
  - Full user journey: Register → Browse → Search → Book tickets → Confirm → My Bookings → Cancel booking
  - Admin journey: Login → Admin Dashboard → Create event → Delete event
