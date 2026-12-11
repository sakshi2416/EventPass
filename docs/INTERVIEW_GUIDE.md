# Technical Interview Preparation Guide

Use this guide to explain your Event Ticket Booking System clearly and confidently in a technical interview.

---

## 1. High-Level Architecture (How the Pieces Fit Together)

- **Frontend (React + Vite):** Runs in the browser, displays events, search filters, booking modals, user booking history, and the Admin Dashboard. It communicates with the backend over HTTP (`fetch`) using JSON.
- **Backend (Node.js + Express):** Receives API requests, checks authentication/permissions via middleware, validates input, runs business logic in service functions, and returns JSON with proper HTTP status codes.
- **Database (SQLite via `sql.js`):** Stores `users`, `events`, and `bookings` in relational tables with foreign keys and constraints.

Think of the backend layers like a restaurant:
- **Routes** = the menu & host stand (decides which URL goes where, and checks your ticket/ID at the door via middleware).
- **Controllers** = the waiters (read your order from `req.body`/`req.params` and bring back the JSON response).
- **Services** = the kitchen (do the real work: validate rules, run SQL transactions, calculate totals).
- **Database** = the pantry/ledger (permanently stores the records).

---

## 2. Why `sql.js` Instead of `better-sqlite3`, and How Persistence Works

- `better-sqlite3` uses native C++ bindings that sometimes fail to compile or crash on Windows environments.
- `sql.js` is SQLite compiled to WebAssembly (pure JS/WASM), so it works reliably on Windows without C++ build tools.
- Because `sql.js` runs SQLite in memory during a request, **`db.save()`** is called after every write (`INSERT`, `UPDATE`, `DELETE`) to export the database bytes and write them to `./database.sqlite` on disk. When the server restarts, `createDatabase()` reads that file back from disk.
- In automated tests, we pass `':memory:'` so each test gets a fast, completely isolated database that cleans up automatically.

---

## 3. Authentication & Role-Based Authorization (JWT + `bcryptjs`)

- **Password Security:** We never store plain-text passwords. During registration, `bcrypt.hash(password, 10)` creates a salted one-way hash stored in `password_hash`. We never select or return `password_hash` in API responses.
- **Login & JWT:** On login, `bcrypt.compare()` verifies the password. If valid, `jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET)` creates a digitally signed token.
- **Middleware Protection:**
  - `authenticate(db)` reads the `Authorization: Bearer <token>` header, verifies the signature with `JWT_SECRET`, fetches the live user from the database, and attaches `req.user`.
  - `requireAdmin` checks `req.user.role === 'admin'`. Ordinary users receive `403 Forbidden`.
- **Preventing Privilege Escalation:** `POST /api/auth/register` always hardcodes `'user'` and ignores any `role` field sent by the client. Admin accounts are created only server-side via environment variables (`ADMIN_EMAIL` / `ADMIN_PASSWORD`) or `npm run seed:admin`.

---

## 4. Atomic Booking & Cancellation Logic (Preventing Overbooking)

The trickiest bug in ticket booking systems is **double-booking** when two users click "Book" at the exact same moment for the last few seats.

How we solved it in `backend/src/services/booking.service.js`:
1. **Database Transaction (`BEGIN TRANSACTION` ... `COMMIT` / `ROLLBACK`):** Either both the seat reduction and the booking insert succeed, or neither does.
2. **Atomic Conditional Update:**
   ```sql
   UPDATE events
   SET available_seats = available_seats - ?
   WHERE id = ? AND available_seats >= ?
   ```
   We check `db.raw.getRowsModified() === 1`. If two users both ask for 3 seats when only 5 are left, the first request succeeds (leaving 2 seats), and the second request sees `available_seats >= 3` is false (`getRowsModified() === 0`) and returns `400 Bad Request`.
3. **Atomic Cancellation:**
   ```sql
   UPDATE bookings
   SET status = 'CANCELLED'
   WHERE id = ? AND status = 'CONFIRMED'
   ```
   Only if `getRowsModified() === 1` do we add the tickets back to `events.available_seats`. That makes it impossible to cancel twice and restore seats twice!
4. **Price Snapshot:** We store `unit_price` and `total_amount` on the `bookings` row at booking time so later price edits by an admin never alter historical receipts.

---

## 5. How Test-Driven Development (TDD) Helped

For each feature, we followed **RED → GREEN → REFACTOR**:
1. **RED:** Write automated Supertest/Vitest tests first and verify they fail for the right reason.
2. **GREEN:** Write the cleanest implementation that makes the tests pass.
3. **REFACTOR:** Extract reusable helpers (`queryOne`, `queryAll`, `AppError`, `runInTransaction`) without breaking any passing tests.

Because `createApp(db)` accepts a database instance instead of binding a port directly inside `app.js`, Supertest can test every HTTP endpoint cleanly without port conflicts!

---

## 6. Common Interview Questions & Quick Answers

- **Q: Why separate `app.js` and `server.js`?**  
  A: `app.js` exports `createApp(db)` so tests can pass `:memory:` databases to Supertest without starting a real network server, while `server.js` handles `.env`, disk database startup, and `app.listen()`.
- **Q: What HTTP status codes did you use and why?**  
  A: `200` (OK), `201` (Created), `400` (Bad Request / validation or insufficient seats), `401` (Unauthorized / missing or invalid JWT), `403` (Forbidden / wrong role or not booking owner), `404` (Not Found), `409` (Conflict / duplicate email or event code), `500` (unexpected server error).
- **Q: What would you change for high-traffic production scale?**  
  A: Move from single-file `sql.js` to PostgreSQL with connection pooling, add rate limiting on login/register, and add pagination on `GET /api/events`.
