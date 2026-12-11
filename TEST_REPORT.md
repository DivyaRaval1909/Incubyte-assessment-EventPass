# Test Suite & Coverage Report

**Runner**: Vitest v3.2.7 (`vitest run --coverage`)  
**Environment**: `mongodb-memory-server` + `ioredis-mock` + `supertest`

## Test Execution Summary
- **Test Files**: 5 passed (5)
- **Total Tests**: 47 passed (47)
  - `tests/health.test.js`: 2 passed
  - `tests/auth.test.js`: 13 passed (registration, privilege escalation prevention, duplicate email, login, JWT expiry/validation, RBAC)
  - `tests/events.test.js`: 13 passed (admin CRUD, unique `eventCode`, search filters, Redis cache hit & invalidation, `add-seats` validation)
  - `tests/bookings.test.js`: 11 passed (Redis distributed TTL lock acquire/release, booking + price snapshot, invalid ticket counts, past events, concurrent race-condition oversell prevention, `GET /api/bookings/me`, cancellation & double-cancel prevention)
  - `tests/paymentAndVenue.test.js`: 8 passed (admin booking restriction, `stadium_arena` & `cinema_hall` capacity tiers, 2-min Redis seat hold & Razorpay dummy checkout, hold release/expiry seat restoration, `GET /api/events/:id/occupied-seats` & duplicate seat booking/locking prevention)

## Coverage Summary (`v8`)
- **All files**: 87.05% Statements | 65.58% Branches | 95.52% Functions | 87.05% Lines
- `src/app.js`: 100% Statements | 100% Functions
- `src/models/`: 99.18% Statements | 100% Functions
- `src/controllers/`: 91.71% Statements | 100% Functions
- `src/services/`: 87.13% Statements | 100% Functions
- `src/routes/`: 96.77% Statements | 100% Functions
