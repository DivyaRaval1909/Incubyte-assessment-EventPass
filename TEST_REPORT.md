# Test Suite & Coverage Report

**Runner**: Vitest v3.2.7 (`vitest run --coverage`)  
**Environment**: `mongodb-memory-server` + `ioredis-mock` + `supertest`

## Test Execution Summary
- **Test Files**: 4 passed (4)
- **Total Tests**: 39 passed (39)
  - `tests/health.test.js`: 2 passed
  - `tests/auth.test.js`: 13 passed (registration, privilege escalation prevention, duplicate email, login, JWT expiry/validation, RBAC)
  - `tests/events.test.js`: 13 passed (admin CRUD, unique `eventCode`, search filters, Redis cache hit & invalidation, `add-seats` validation)
  - `tests/bookings.test.js`: 11 passed (Redis distributed TTL lock acquire/release, booking + price snapshot, invalid ticket counts, past events, concurrent race-condition oversell prevention, `GET /api/bookings/me`, cancellation & double-cancel prevention)

## Coverage Summary (`v8`)
- **All files**: 87.85% Statements | 67.81% Branches | 94.54% Functions | 87.85% Lines
- `src/app.js`: 100% Statements | 100% Functions
- `src/models/`: 98.83% Statements | 100% Functions
- `src/controllers/`: 91.73% Statements | 100% Functions
- `src/services/`: 87.76% Statements | 100% Functions
- `src/routes/`: 96.55% Statements | 100% Functions
