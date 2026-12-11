# EventPass — Event Ticket Booking System

A full-stack Event Ticket Booking System built with **Node.js**, **Express**, **SQLite (`sql.js`)**, and **React + Vite**, developed using **Test-Driven Development (TDD)** with **Vitest** and **Supertest**.

---

## Main Features

- **Authentication & Authorization**
  - User registration (`POST /api/auth/register`) with email format validation, duplicate-email prevention, and `bcryptjs` password hashing.
  - User login (`POST /api/auth/login`) issuing signed JSON Web Tokens (JWT).
  - Role-based access control (`user` and `admin` roles); public registration always assigns `'user'`.
  - Secure admin bootstrap via environment variables or `npm run seed:admin`.
- **Event Management (Admin)**
  - Create, edit, and delete events (`POST`, `PUT`, `DELETE /api/events`).
  - Add capacity (`POST /api/events/:id/add-seats`).
  - Protects against duplicate event codes, invalid prices/seats, past event dates, and reducing seats below already-booked tickets.
- **Event Browsing & Multi-Filter Search**
  - Browse upcoming events ordered by date (`GET /api/events`).
  - Combine filters across name, venue, category, date range, and price range (`GET /api/events/search`).
- **Ticket Booking & Cancellation**
  - Transactional ticket booking (`POST /api/events/:id/book`) that atomically decrements available seats and stores price at booking time.
  - User booking history (`GET /api/bookings/me`) with event details.
  - Owner-only cancellation before event start (`POST /api/bookings/:id/cancel`) that atomically prevents double cancellation and restores seats.
- **Responsive React Frontend**
  - Home / Events catalog with multi-filter search and sold-out/past-event protection.
  - Registration, Login, My Bookings (with confirmation dialog before cancelling), and Admin Dashboard (create/edit/delete/add-seats).

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Backend Runtime & Framework | Node.js 22 (ESM), Express 5 |
| Database | SQLite via `sql.js` (persisted to disk) |
| Auth & Security | `bcryptjs`, `jsonwebtoken`, `dotenv`, `cors` |
| Frontend | React 19, React Router 7, Vite 6, Tailwind CSS v4, custom CSS3 |
| Testing | Vitest, Supertest, React Testing Library, jsdom |
| CI | GitHub Actions (`.github/workflows/ci.yml`) |

---

## Architecture

The backend follows a clean **Routes → Controllers → Services → SQLite (`sql.js`)** layered structure:
- **Routes (`backend/src/routes/`)**: Define HTTP endpoints and attach authentication/admin middleware.
- **Middleware (`backend/src/middleware/`)**: Handle JWT verification (`authenticate`), role checks (`requireAdmin`), 404s, and centralized error formatting (`errorHandler`).
- **Controllers (`backend/src/controllers/`)**: Parse HTTP requests and return structured JSON responses.
- **Services (`backend/src/services/`)**: Contain validation, business rules, and atomic SQLite transactions.
- **Config & Utils (`backend/src/config/`, `backend/src/utils/`)**: Manage environment configuration, `sql.js` persistence (`save()` / `close()`), and safe parameterized query helpers.

The frontend uses a centralized API client (`frontend/src/services/api.js`), an `AuthContext` for JWT session restoration, protected routes for user/admin views, and reusable UI components (`EventCard`, `BookModal`, `ConfirmDialog`, `Navbar`).

---

## Folder Structure

```text
Event-Ticekt-Booking/
├── .github/workflows/ci.yml        # Automated backend & frontend CI checks
├── .gitignore                      # Excludes node_modules, .env, *.sqlite, dist, coverage
├── backend/
│   ├── .env.example                # Backend environment template
│   ├── package.json
│   ├── vitest.config.js
│   ├── src/
│   │   ├── app.js                  # Express app factory (testable without starting port)
│   │   ├── server.js               # Server entry point, DB startup, optional admin seed
│   │   ├── config/
│   │   │   ├── database.js         # sql.js schema creation and file persistence
│   │   │   └── env.js              # JWT configuration helpers
│   │   ├── controllers/            # auth, event, booking controllers
│   │   ├── middleware/             # auth.middleware.js, error.middleware.js
│   │   ├── routes/                 # auth, event, booking route definitions
│   │   ├── scripts/seedAdmin.js    # CLI one-time admin bootstrap script
│   │   ├── services/               # adminSeed, event, booking services
│   │   └── utils/dbHelpers.js      # Safe prepared-statement wrappers
│   └── tests/                      # smoke, auth, events, bookings, persistence tests
├── frontend/
│   ├── .env.example                # Frontend environment template
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js              # Includes /api dev proxy and Vitest jsdom config
│   ├── src/
│   │   ├── App.jsx                 # Routes & ProtectedRoute guards
│   │   ├── main.jsx
│   │   ├── components/             # Navbar, EventCard, BookModal, ConfirmDialog
│   │   ├── context/AuthContext.jsx # Auth state and token lifecycle
│   │   ├── pages/                  # Home, Register, Login, MyBookings, AdminDashboard
│   │   ├── services/api.js         # Fetch wrapper
│   │   └── styles/app.css          # Responsive design system
│   └── tests/App.test.jsx          # Frontend interaction tests
├── docs/
│   ├── API.md                      # Detailed REST API documentation
│   ├── DEPLOYMENT.md               # Production build and deployment guide
│   └── INTERVIEW_GUIDE.md          # Beginner-friendly technical interview guide
├── prompts/README.md               # Notes on AI prompts and conversation exports
└── screenshots/                    # Application and test execution screenshots
```

---

## Prerequisites

- **Node.js** v20+ (developed and verified on Node.js 22)
- **npm** v10+
- **Git**

---

## Installation Instructions

1. Clone the repository and open the project root:
   ```bash
   git clone <your-repo-url>
   cd Event-Ticekt-Booking
   ```
2. Install backend dependencies:
   ```bash
   cd backend
   npm install
   ```
3. Install frontend dependencies:
   ```bash
   cd ../frontend
   npm install
   ```

---

## Environment Configuration

Create `backend/.env` by copying `backend/.env.example`:

```env
PORT=5000
NODE_ENV=development
DATABASE_PATH=./database.sqlite
JWT_SECRET=replace-with-a-strong-random-secret
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173

# Optional one-time admin bootstrap credentials
ADMIN_NAME=System Admin
ADMIN_EMAIL=admin@eventbook.local
ADMIN_PASSWORD=ChangeMeAdmin123!
```

> **Important:** `JWT_SECRET` has no hardcoded fallback in source code. In `NODE_ENV=production`, the backend also enforces a non-placeholder `JWT_SECRET` of at least 32 characters and an explicit non-wildcard `CORS_ORIGIN` (no `*`).

For production frontend builds when the API is hosted on a separate origin, configure `frontend/.env` from `frontend/.env.example`:
```env
VITE_API_URL=https://your-backend-domain.com
```

---

## Running the Application

### Start the Backend
```bash
cd backend
npm run dev   # or: npm start
```
The API runs at `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

### Start the Frontend
```bash
cd frontend
npm run dev
```
The React app runs at `http://localhost:5173` and proxies `/api/*` requests to `http://localhost:5000`.

### Production Frontend Build
```bash
cd frontend
npm run build
```
Outputs static production assets to `frontend/dist/`.

---

## Running Tests

### Backend Tests (Vitest + Supertest)
```bash
cd backend
npm test
```

### Frontend Tests (Vitest + React Testing Library)
```bash
cd frontend
npm test
```

---

## Test Results

- **Backend (`cd backend && npm test`):** **6 test files passed, 42 tests passed, 0 failed** (`auth.test.js` 16, `bookings.test.js` 11, `events.test.js` 10, `env.test.js` 3, `persistence.test.js` 1, `smoke.test.js` 1).
- **Frontend (`cd frontend && npm test`):** **1 test file passed, 6 tests passed, 0 failed** (`App.test.jsx` using mocked `fetch` responses).
- **Production Frontend Build (`cd frontend && npm run build`):** Builds cleanly into `frontend/dist/`.

---

## Admin Setup Instructions

Public registration (`POST /api/auth/register`) **always** creates accounts with `role: 'user'` and ignores any `role` field in the request body.

To create an admin account securely, use **either** method:
1. **Automatic startup bootstrap:** Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `backend/.env`. When `server.js` starts, `ensureAdminUser()` idempotently creates the admin account if it does not already exist.
2. **One-time CLI script:** Run:
   ```bash
   cd backend
   npm run seed:admin
   ```

---

## API Endpoint Summary

See [docs/API.md](docs/API.md) for complete request/response examples and status codes.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API health check |
| `POST` | `/api/auth/register` | Public | Register a new `'user'` account |
| `POST` | `/api/auth/login` | Public | Authenticate and receive a JWT |
| `GET` | `/api/auth/me` | Authenticated | Return current logged-in user |
| `GET` | `/api/events` | Public | List upcoming events (`?includePast=true` for all) |
| `GET` | `/api/events/search` | Public | Multi-filter event search |
| `GET` | `/api/events/:id` | Public | Fetch single event details |
| `POST` | `/api/events` | Admin | Create a new event |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Add seats to an event |
| `POST` | `/api/events/:id/book` | Authenticated | Book tickets atomically |
| `GET` | `/api/bookings/me` | Authenticated | View current user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel booking and restore seats |

---

## Database Information

- Uses **`sql.js`** (WebAssembly SQLite) instead of `better-sqlite3` to avoid Windows native C++ build/runtime crashes while preserving full SQLite compatibility.
- Every write operation invokes `db.save()` which exports the SQLite binary buffer and writes it to `DATABASE_PATH` (`./database.sqlite`), ensuring data survives server restarts.
- Schema tables:
  - `users` (`id`, `name`, `email` `UNIQUE COLLATE NOCASE`, `password_hash`, `role`, `created_at`)
  - `events` (`id`, `event_code` `UNIQUE COLLATE NOCASE`, `name`, `venue`, `category`, `event_date`, `price`, `available_seats`, `created_at`)
  - `bookings` (`id`, `user_id`, `event_id`, `tickets`, `unit_price`, `total_amount`, `status`, `created_at`) with foreign keys enabled (`PRAGMA foreign_keys = ON`).

---

## Screenshots

- **Home & Upcoming Events** — [screenshots/01-home-events.png](screenshots/01-home-events.png)
- **Multi-Filter Search** — [screenshots/02-event-search.png](screenshots/02-event-search.png)
- **User Registration** — [screenshots/03-register.png](screenshots/03-register.png)
- **User Login** — [screenshots/04-login.png](screenshots/04-login.png)
- **Ticket Booking Modal** — [screenshots/05-booking-modal.png](screenshots/05-booking-modal.png)
- **My Bookings Page** — [screenshots/06-my-bookings.png](screenshots/06-my-bookings.png)
- **Admin Dashboard** — [screenshots/07-admin-dashboard.png](screenshots/07-admin-dashboard.png)
- **Automated Test Execution** — [screenshots/08-test-results.png](screenshots/08-test-results.png)

---

## Known Limitations & Security Notes

- **No authentication rate limiting:** `POST /api/auth/login` and `POST /api/auth/register` do not currently include rate-limiting middleware (such as `express-rate-limit`) to throttle brute-force attempts. Add rate limiting before public production exposure.
- **Single-process SQLite file writes (`sql.js`):** Because `sql.js` exports the whole database buffer to disk on `save()`, it is well-suited for small-to-medium single-instance deployments rather than multi-instance horizontal scaling (for multi-server scaling, migrate the service layer to PostgreSQL).
- **Frontend tests mock network calls:** `frontend/tests/App.test.jsx` uses mocked `fetch` responses for fast isolated component testing; live full-stack behavior is verified separately via Supertest backend tests and live browser runs.
- **No payment gateway or email delivery:** Ticket booking records prices and totals immediately as `CONFIRMED` without third-party Stripe/email integration.
- **Not deployed to a live cloud host:** Production build and deployment instructions are provided in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), without a live hosted URL.

---

## My AI Usage

- **AI Tools Used:** Google Antigravity (AI coding assistant inside the IDE).
- **How It Was Used:** After setting up the initial Express + `sql.js` user registration endpoint and tests, I used Google Antigravity to plan feature slices, follow Red → Green → Refactor TDD cycles, scaffold the React frontend, write Supertest/Vitest tests, set up `.gitignore` and Git commits, and draft documentation.
- **Tasks Helped With:** JWT authentication and role-based middleware, event CRUD and multi-filter search queries, transactional booking/cancellation logic, React UI components, automated test suites, and technical documentation.
- **What I Reviewed and Tested:** I reviewed the database schema, authentication guards, seat validation rules, and frontend flows; ran the full backend and frontend test suites; verified the production Vite build; and confirmed database persistence across a backend restart.
- **What I Learned:** How TDD catches edge cases early (such as concurrent booking/cancellation race conditions and preventing seat reductions below booked counts), how JWT middleware protects private and admin routes, and how `sql.js` persists SQLite databases to disk.
- **What I Would Improve:** Add pagination for large event catalogs, add rate limiting on authentication endpoints, expand end-to-end Playwright browser tests in CI, and migrate to PostgreSQL if deploying across multiple backend instances.
