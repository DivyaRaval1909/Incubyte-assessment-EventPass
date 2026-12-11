# EventPass - Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **Test-Driven Development (TDD)**, clean layered architecture (SOLID), **Node.js + Express (ESM)**, **MongoDB**, **Redis**, and a **React + Vite + Tailwind CSS** single-page application.

## Live Deployment

- **Frontend (Vercel)**: https://incubyte-assessment-event-pass.vercel.app/
- **Backend API (Render)**: https://incubyte-assessment-eventpass.onrender.com/
- **Health Check**: https://incubyte-assessment-eventpass.onrender.com/api/health

---

## Architecture Overview

- **Backend (`backend/`)**:
  - **Express.js (ESM)** RESTful API organized into `routes/`, `controllers/`, `services/`, `models/`, `middleware/`, and `config/`.
  - **MongoDB + Mongoose**: Persistent storage for `User`, `Event`, and `Booking` models with indexes on `eventCode`, `dateTime`, `category`, `ticketPrice`, and `user`.
  - **Redis (`ioredis`)**:
    - **Distributed TTL Locking**: Per-event `SET NX PX` lock with unique owner token and Lua-script safe release (`lock.service.js`), paired with MongoDB atomic conditional updates (`$gte` + `$inc`) to prevent overselling and double-cancellation under concurrency.
    - **Caching**: Cache-aside pattern for `GET /api/events` with TTL and automatic invalidation on event/seat/booking mutations.
    - **Rate Limiting**: Redis-backed `express-rate-limit` on authentication and booking endpoints.
  - **Security**: `helmet`, `cors`, `bcryptjs` password hashing, JWT authentication, strict RBAC (`admin` vs `user`), NoSQL-injection safe search query escaping.
- **Frontend (`frontend/`)**:
  - **React 19 + Vite + Tailwind CSS v4** SPA.
  - Authentication (Login/Register), Upcoming Events Dashboard with multi-criteria Search & Filter, interactive Booking Modal with disabled states for sold-out/past events, My Bookings page with conditional Cancellation, and an Admin Panel for Event CRUD + adding seats.

---

## Local Setup & Running

### Prerequisites
- **Node.js** v20+ (tested on v24)
- **MongoDB** (local `mongod` or MongoDB Atlas URI)
- **Redis** (local `redis-server` or Docker `docker run -p 6379:6379 redis:alpine`; optional in dev—if Redis is offline, locking/caching degrade gracefully to MongoDB atomic operations)

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
# Update .env with your MONGODB_URI, REDIS_URL, JWT_SECRET, and ADMIN_* credentials
npm install

# Seed the initial Admin user
npm run seed:admin

# Start development server (port 5001)
npm run dev
```

### 2. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install

# Start Vite dev server (port 5173)
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Running Tests (TDD Suite)

Backend tests use **Vitest**, **Supertest**, **mongodb-memory-server**, and **ioredis-mock** for fast, isolated execution:

```bash
cd backend
npm test
npm run test:coverage
```

See [TEST_REPORT.md](./TEST_REPORT.md) for the full test results and coverage summary.

---

## API Endpoints

| Group | Method & Path | Access | Description |
| :--- | :--- | :--- | :--- |
| Health | `GET /api/health` | Public | API, MongoDB, and Redis health status |
| Auth | `POST /api/auth/register` | Public | Register a new standard user |
| Auth | `POST /api/auth/login` | Public | Authenticate user and return JWT |
| Auth | `GET /api/auth/me` | Protected | Get logged-in user profile |
| Events | `GET /api/events` | Protected | List upcoming events (paginated, Redis-cached) |
| Events | `GET /api/events/search` | Protected | Search by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| Events | `POST /api/events` | Admin | Create a new event (unique `eventCode`) |
| Events | `PUT /api/events/:id` | Admin | Update event details |
| Events | `DELETE /api/events/:id` | Admin | Delete an event |
| Events | `POST /api/events/:id/add-seats` | Admin | Atomically add seats to an event |
| Bookings | `POST /api/events/:id/book` | Protected | Book tickets (`{ "tickets": N }`) |
| Bookings | `GET /api/bookings/me` | Protected | View logged-in user's bookings |
| Bookings | `POST /api/bookings/:id/cancel` | Owner | Cancel booking before event starts & restore seats |

---

## Screenshots

### 1. Authentication (Sign In)
![Sign In](./docs/screenshots/1.png)

### 2. Upcoming Events Dashboard (Night Mode)
![Upcoming Events Dashboard](./docs/screenshots/2.png)

### 3. Cinema & Hall Seat Picker
![Cinema & Hall Seat Picker](./docs/screenshots/3.png)

### 4. Stadium & Arena Stand + Seat Picker
![Stadium & Arena Seat Picker](./docs/screenshots/4.png)

### 5. Razorpay Checkout & 2-Minute Seat Lock Timer
![Razorpay Checkout & 2-Minute Seat Lock](./docs/screenshots/5.png)

### 6. Admin View-Only Events List (Light Mode)
![Admin Events View](./docs/screenshots/6.png)

### 7. Admin Event Creation & Seat Inventory Management
![Admin Manage Events](./docs/screenshots/7.png)

---

## My AI Usage

- **AI Tools Used**: Antigravity (Google DeepMind coding agent).
- **How I Used AI**:
  - Collaborated on requirements breakdown, architectural trade-off analysis (React + Vite vs. Next.js, JavaScript ESM vs. TypeScript, Redis distributed TTL locking + MongoDB atomic conditional updates), and creating `TASK.md`.
  - Followed a strict **Red → Green → Refactor** TDD workflow: wrote failing Vitest + Supertest integration tests first for Auth, Events, and Bookings/Locks, verified the RED state, and then implemented the services, models, controllers, and routes to turn tests GREEN.
  - Generated the React + Tailwind CSS SPA components and pages aligned with the backend API contract.
  - All AI-assisted commits include the `Co-authored-by` trailer, and full session exports are stored in `prompts/`.
- **Reflection on Impact**:
  - Having an explicit design discussion before writing code prevented overengineering while ensuring production-grade concurrency safety (Redis `SET NX PX` + Lua release + MongoDB `$gte`/`$inc`).
  - Writing tests before implementation kept edge cases (e.g., privilege escalation on registration, double cancellation, past-event booking, concurrent last-seat race conditions) front and center throughout development.
