# Event Ticket Booking System — Project Specification & Task Plan

## 1. Objective
Design, build, and test a full-stack **Event Ticket Booking System** following **Test-Driven Development (TDD)**, clean coding practices (SOLID), transparent AI-assisted workflows, and disciplined Git history.

---

## 2. Core Requirements

### 2.1 Tech Stack (Finalized)
- **Backend**: Node.js + Express.js (JavaScript ESM)
- **Database**: MongoDB with Mongoose ODM (in-memory DB is **not** sufficient for the running application)
- **Redis**: Used for:
  1. **Distributed TTL Locking**: Per-event lock (`lock:event:<id>`) with a short TTL (e.g., 5s) and safe token-checked release (Lua script) around booking/cancellation operations, paired with MongoDB atomic conditional updates as defense-in-depth.
  2. **Rate Limiting**: Redis-backed rate limiting (`express-rate-limit` + `rate-limit-redis`) on auth and booking routes.
  3. **Caching**: Cache-aside pattern for `GET /api/events` (upcoming events) with short TTL and explicit invalidation on event mutations (`POST`, `PUT`, `DELETE`, `add-seats`, `book`, `cancel`).
- **Frontend**: React + Vite + Tailwind CSS (HTML5, CSS3) — Single-Page Application (SPA)
- **Security & API**: `helmet`, `cors`, `bcryptjs`, `jsonwebtoken`, pagination & sorting support

### 2.2 Backend API (RESTful)

#### Authentication & Authorization
- Users can **register** and **log in**.
- Token-based authentication (**JWT**) to protect endpoints.
- Role-based access control (**Admin** vs. **Standard User**).

#### API Endpoints
| Group | Method & Path | Access | Description |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/auth/register` | Public | Register a new user |
| **Auth** | `POST /api/auth/login` | Public | Authenticate user and return JWT |
| **Events** | `POST /api/events` | Protected (Admin only) | Add a new event |
| **Events** | `GET /api/events` | Protected | View a list of all upcoming events |
| **Events** | `GET /api/events/search` | Protected | Search events by name, venue, category, date range, or price range |
| **Events** | `PUT /api/events/:id` | Protected (Admin only) | Update an event's details |
| **Events** | `DELETE /api/events/:id` | Protected (Admin only) | Delete an event |
| **Bookings** | `POST /api/events/:id/book` | Protected | Book tickets (`{ "tickets": 2 }`); decreases `seatsAvailable` |
| **Bookings** | `POST /api/events/:id/add-seats` | Protected (Admin only) | Add seats to an event (`{ "seats": 50 }`) |
| **Bookings** | `GET /api/bookings/me` | Protected | View the logged-in user's bookings |
| **Bookings** | `POST /api/bookings/:id/cancel` | Protected (Owner only) | Cancel a booking and restore seats |

#### Event Data Model
Every event must include:
- Unique ID (`_id`)
- Event code (`eventCode` — unique across all events)
- Name (`name`)
- Venue (`venue`)
- Category (`category`, e.g., `concert`, `conference`, `sports`, `theatre`)
- Date and time (`dateTime`)
- Ticket price (`ticketPrice`)
- Number of seats available (`seatsAvailable`)

#### Booking Data Model
Every booking record must store:
- User reference (`user`)
- Event reference (`event`)
- Number of tickets (`tickets`)
- Total price (`totalPrice` = ticket price at time of booking × number of tickets)
- Date and time of booking (`bookedAt`)
- Status (`status`: `confirmed` or `cancelled`)

### 2.3 Business Rules
1. **Unique Event Code**: No two events may share an `eventCode`. Adding or updating an event with an existing code must be rejected with a clear error.
2. **Ticket Count Validation**: Number of tickets must be a whole number $\ge 1$ and $\le$ `seatsAvailable`. Invalid requests (0, negative, decimal, non-numeric, exceeding available seats) must be rejected with a clear error, and `seatsAvailable` must remain unchanged.
3. **No Past Events**: Events whose `dateTime` has already passed cannot be booked.
4. **Price Snapshot**: `totalPrice` is calculated using the event's `ticketPrice` **at the time of booking** (subsequent admin price edits must not alter existing booking totals).
5. **Cancellation Rules**:
   - Only the user who created the booking can cancel it.
   - Cancellation is only allowed **before** the event starts (`now < event.dateTime`).
   - Cancelling marks the booking status as `cancelled` and returns the booked tickets back to `event.seatsAvailable`.
   - A booking cannot be cancelled twice.

### 2.4 Frontend Application (SPA)
- **Tech**: HTML5, CSS3, Tailwind CSS, React.
- **Required Pages & Features**:
  - **Registration & Login Forms**: Clear validation, error feedback, JWT persistence.
  - **Dashboard / Homepage**: Display all upcoming events.
  - **Search & Filter**: Filter/search events by name, venue, category, date range, and price range.
  - **Book Action**: "Book" button on each event allowing the user to select ticket count; **disabled** if sold out (`seatsAvailable === 0`) or already started (`dateTime <= now`).
  - **My Bookings Page**: List logged-in user's bookings with a "Cancel" button on bookings that are still cancellable (`confirmed` and event hasn't started).
  - **Admin UI**: Forms/controls (visible to Admin users) to add, update, and delete events, and to add seats to an event.
  - **Design**: Visually appealing, responsive, intuitive UX.

---

## 3. Process, Testing & Submission Requirements

### 3.1 Test-Driven Development (TDD)
- Write tests **before** implementing functionality.
- Commit history must reflect a clear **Red → Green → Refactor** cycle, especially for backend business logic.
- Aim for high test coverage with meaningful unit and integration test cases.

### 3.2 Clean Coding Practices
- Follow SOLID principles and clean architecture (separation of routes, controllers, services, models, and middleware).
- Clear naming conventions and meaningful comments/docstrings.

### 3.3 Git & AI Transparency Policy
- **Fresh Repository**: Start a fresh Git repo; first commit must be dated after receiving the assessment.
- **Frequent Descriptive Commits**: Narrate the development journey.
- **AI Co-authorship**: Every commit assisted by AI must end with two blank lines followed by:
  ```text
  Co-authored-by: AI Tool Name <AI@users.noreply.github.com>
  ```
- **Raw AI Chat History**: Save complete, unedited/unsummarized exports (or public share links) of every AI session in a `prompts/` folder at the repository root.

### 3.4 Deliverables Checklist
- [ ] Public GitHub repo link or verified Git bundle (`git bundle create <your-full-name>.bundle --all` & `git bundle verify`)
- [ ] Comprehensive `README.md`:
  - [ ] Project overview
  - [ ] Local setup & run instructions (backend & frontend)
  - [ ] Application screenshots
  - [ ] Mandatory **"My AI Usage"** section (tools used, how used, workflow reflection)
- [ ] Test report showing test suite results and coverage
- [ ] `prompts/` folder containing raw AI conversation logs
- [ ] *(Optional)* Deployed live application URL (Vercel, Netlify, Render, Railway, AWS, etc.)

---

## 4. Phased Implementation Plan

> **Status**: Architecture finalized. Ready to begin Phase 1 upon confirmation.

### Phase 1: Project Foundation & Tooling Setup
- Initialize Git repository and project folder structure (`backend/`, `frontend/`, `prompts/`).
- Set up Node.js + Express (ESM) backend with ESLint/Prettier, `helmet`, `cors`, environment config (`.env.example`), MongoDB connection, and Redis client wrapper (with graceful fallback/mocking in test env).
- Set up testing framework (Jest + Supertest + `mongodb-memory-server` + Redis mock/test client) and verify TDD Red-Green-Refactor workflow.
- Set up Admin seed script (`npm run seed:admin`).
- Set up React + Vite + Tailwind CSS frontend scaffold.

### Phase 2: Authentication & User Management (TDD)
- Design `User` schema (name, email, hashed password, role: `user` | `admin`).
- **Red-Green-Refactor**:
  - `POST /api/auth/register` (validation, duplicate email check, password hashing).
  - `POST /api/auth/login` (credential verification, JWT generation).
  - Auth middleware (`authenticate`) & Role middleware (`authorizeAdmin`).

### Phase 3: Event Management (TDD)
- Design `Event` schema with indexes (`eventCode` unique, `dateTime`, `category`, `ticketPrice`).
- **Red-Green-Refactor**:
  - `POST /api/events` (Admin only, unique `eventCode`, field validation, invalidate events cache).
  - `GET /api/events` (Upcoming events only, sorted by date, pagination support, Redis cache-aside).
  - `GET /api/events/search` (Dynamic filtering: name, venue, category, date range, price range, NoSQL-injection safe).
  - `PUT /api/events/:id` (Admin only, unique `eventCode` check on update, invalidate cache).
  - `DELETE /api/events/:id` (Admin only; prevent hard-delete if confirmed bookings exist or soft-delete to preserve booking history, invalidate cache).
  - `POST /api/events/:id/add-seats` (Admin only, positive integer validation, invalidate cache).

### Phase 4: Ticket Booking, Cancellation & Redis Hardening (TDD)
- Design `Booking` schema (`user`, `event`, `tickets`, `totalPrice`, `bookedAt`, `status`).
- **Red-Green-Refactor**:
  - Redis Distributed TTL Lock helper (`acquireLock` / `releaseLock` using `SET NX PX` + Lua token check).
  - `POST /api/events/:id/book` (Acquire per-event Redis lock + MongoDB atomic seat decrement `$gte`/`$inc`, whole number $\ge 1$, no past events, price snapshot, invalidate events cache).
  - `GET /api/bookings/me` (Populate event details, sort by newest, pagination support).
  - `POST /api/bookings/:id/cancel` (Acquire per-event Redis lock, owner verification, pre-event check, idempotency / prevent double cancellation, atomic seat restoration, invalidate events cache).
  - Redis-backed rate limiting middleware on auth & booking endpoints.

### Phase 5: Frontend SPA Implementation
- Set up routing, API client (Axios/Fetch with JWT interceptor), and Auth Context.
- Build Auth pages (Login / Register).
- Build Upcoming Events Dashboard with Search & Filter bar.
- Build Booking modal/flow with disabled states for sold-out/past events.
- Build "My Bookings" page with status badges and conditional "Cancel" action.
- Build Admin Dashboard/Controls (Create, Edit, Delete Event, Add Seats).
- Polish responsive UI, loading states, empty states, and toast notifications.

### Phase 6: Integration, Hardening & Deliverables
- End-to-end verification and edge-case testing (concurrency tests, invalid IDs, expired tokens).
- Generate test report / coverage summary.
- Capture screenshots and write comprehensive `README.md` (including `"My AI Usage"`).
- Export raw AI chat logs to `prompts/`.
- *(Optional)* Deploy backend, frontend, and MongoDB Atlas.
