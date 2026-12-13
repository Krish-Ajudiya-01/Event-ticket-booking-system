# Latest Verification — 2026-12-13

## Test and Coverage Results

| Suite                               | Command                                           | Test Files |  Tests | Passed | Failed | Statements / Lines | Branches | Functions |
| ----------------------------------- | ------------------------------------------------- | ---------: | -----: | -----: | -----: | -----------------: | -------: | --------: |
| Backend integration and unit        | `npm --workspace=apps/backend run test:coverage`  |          7 |     55 |     55 |      0 |             75.66% |   71.23% |    93.42% |
| Frontend component and unit         | `npm --workspace=apps/frontend run test:coverage` |          1 |     12 |     12 |      0 |             72.58% |   80.50% |    49.25% |
| **Latest backend + frontend total** |                                                   |      **8** | **67** | **67** |  **0** |                    |          |           |

Coverage was collected with Vitest's V8 provider. Backend suites: `auth.test.ts` (10), `events.test.ts` (15), `bookings.test.ts` (9), `cancellations.test.ts` (6), `adminDashboard.test.ts` (2), `security-config.test.ts` (10), and `testDatabaseSafety.test.ts` (3). The frontend suite is `app.test.tsx` (12).

## Other Verification

| Check             | Command                                                                  | Result                                                                                 |
| ----------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Prettier          | `npm run format:check` and `npx prettier --check reports/test-report.md` | PASS                                                                                   |
| ESLint            | `npm run lint`                                                           | PASS                                                                                   |
| TypeScript        | `npm run typecheck`                                                      | PASS                                                                                   |
| Production builds | `npm run build`                                                          | PASS; backend TypeScript build and frontend TypeScript/Vite production build completed |

The backend's configured test URL on port 5435 was initially unreachable. The successful run used the existing test setup's isolated local PostgreSQL startup path with a process-only `TEST_DATABASE_URL` override; it applied test-database migrations and the setup truncated only test tables. No environment configuration was changed.

The frontend run emitted React Router future-flag warnings. The backend run logged the expected foreign-key error from the test that asserts booked events cannot be deleted, and emitted non-fatal embedded-PostgreSQL connection-reset messages during shutdown; all tests still passed.

E2E was not rerun for this documentation cleanup. A previous Playwright verification recorded 2/2 passing scenarios; see the historical report below.

---

## Historical Execution Report (2026-12-12)

The following results are retained from the earlier report and are not the latest verification.

**Execution Date:** 2026-12-12  
**Environment:** Windows, Node.js v26.3.0, PostgreSQL (isolated test database on port 5435 via `embedded-postgres`)

---

## Summary

| Suite                      | Framework                      | Test Files | Total Tests | Passed | Failed |
| -------------------------- | ------------------------------ | ---------- | ----------- | ------ | ------ |
| Backend Integration & Unit | Vitest + Supertest             | 4          | 28          | 28     | 0      |
| Frontend Component & Unit  | Vitest + React Testing Library | 1          | 6           | 6      | 0      |
| End-to-End (E2E)           | Playwright (Microsoft Edge)    | 1          | 2           | 2      | 0      |
| **Total**                  |                                | **6**      | **36**      | **36** | **0**  |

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
