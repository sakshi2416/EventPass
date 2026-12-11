# REST API Documentation

Base URL (local): `http://localhost:5000/api`

All authenticated routes require the HTTP header:
```text
Authorization: Bearer <jwt_token>
```

---

## 1. Health Check

### `GET /api/health`
Returns server health status.
- **Response `200 OK`:**
  ```json
  {
    "status": "ok",
    "message": "Event Ticket Booking API is running"
  }
  ```

---

## 2. Authentication & Authorization

### `POST /api/auth/register`
Registers a new standard user (`role` is always `'user'`).
- **Body:**
  ```json
  {
    "name": "Sakshi Shinde",
    "email": "sakshi@example.com",
    "password": "Password123!"
  }
  ```
- **Responses:**
  - `201 Created`: `{ "message": "User registered successfully", "user": { "id": 1, "name": "...", "email": "...", "role": "user" } }`
  - `400 Bad Request`: Missing/invalid name, invalid email, or password shorter than 8 characters
  - `409 Conflict`: Email already registered

### `POST /api/auth/login`
Verifies credentials and issues a signed JWT.
- **Body:**
  ```json
  {
    "email": "sakshi@example.com",
    "password": "Password123!"
  }
  ```
- **Responses:**
  - `200 OK`: `{ "message": "Login successful", "token": "<jwt>", "user": { "id": 1, "name": "...", "email": "...", "role": "user" } }`
  - `400 Bad Request`: Missing email or password
  - `401 Unauthorized`: Invalid email or password

### `GET /api/auth/me`
Returns the authenticated user's profile.
- **Auth:** Bearer token required
- **Responses:**
  - `200 OK`: `{ "user": { "id": 1, "name": "...", "email": "...", "role": "user" } }`
  - `401 Unauthorized`: Missing, invalid, or expired token

---

## 3. Events

### `GET /api/events`
Lists upcoming events sorted by `event_date` ascending.
- **Query Params:** `includePast=true` (optional, returns past events as well)
- **Response `200 OK`:** `{ "events": [ ... ] }`

### `GET /api/events/search`
Filters events using one or more optional query parameters combined with `AND`.
- **Query Params:**
  - `name` — partial case-insensitive match
  - `venue` — partial case-insensitive match
  - `category` — partial case-insensitive match
  - `startDate` — ISO date/datetime lower bound
  - `endDate` — ISO date/datetime upper bound (`YYYY-MM-DD` includes the whole day)
  - `minPrice` — minimum ticket price (`>= 0`)
  - `maxPrice` — maximum ticket price (`>= 0`)
  - `includePast` — `'true'` to include past events
- **Response `200 OK`:** `{ "events": [ ... ] }`

### `GET /api/events/:id`
Returns a single event by ID.
- **Responses:** `200 OK` (`{ "event": { ... } }`), `400 Bad Request`, `404 Not Found`

### `POST /api/events` *(Admin only)*
Creates a new upcoming event.
- **Body:**
  ```json
  {
    "event_code": "JAZZ-2027",
    "name": "Midnight Jazz Live",
    "venue": "Blue Note Hall",
    "category": "Music",
    "event_date": "2027-06-15T19:30:00.000Z",
    "price": 45,
    "available_seats": 50
  }
  ```
- **Responses:** `201 Created`, `400 Bad Request` (invalid price/seats/past date), `401 Unauthorized`, `403 Forbidden`, `409 Conflict` (duplicate `event_code`)

### `PUT /api/events/:id` *(Admin only)*
Updates event fields. Rejects reducing `available_seats` below the number of `CONFIRMED` booked tickets.
- **Responses:** `200 OK`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`

### `DELETE /api/events/:id` *(Admin only)*
Deletes an event.
- **Responses:** `200 OK`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

### `POST /api/events/:id/add-seats` *(Admin only)*
Adds seats to `available_seats`.
- **Body:** `{ "seats": 25 }` (whole integer `>= 1`)
- **Responses:** `200 OK`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

---

## 4. Ticket Bookings

### `POST /api/events/:id/book` *(Authenticated)*
Atomically books tickets for an upcoming event and reduces `available_seats`.
- **Body:** `{ "tickets": 2 }` (whole integer `>= 1`)
- **Responses:**
  - `201 Created`:
    ```json
    {
      "message": "Tickets booked successfully",
      "booking": {
        "id": 1,
        "user_id": 2,
        "event_id": 1,
        "tickets": 2,
        "unit_price": 45,
        "total_amount": 90,
        "status": "CONFIRMED",
        "created_at": "2026-12-11 15:40:00"
      }
    }
    ```
  - `400 Bad Request`: Invalid ticket count, insufficient seats, or past event
  - `401 Unauthorized`: Not logged in
  - `404 Not Found`: Event does not exist

### `GET /api/bookings/me` *(Authenticated)*
Returns the logged-in user's booking history joined with event details.
- **Responses:** `200 OK` (`{ "bookings": [ ... ] }`), `401 Unauthorized`

### `POST /api/bookings/:id/cancel` *(Booking Owner)*
Cancels a `CONFIRMED` booking before the event starts and restores `tickets` back to `events.available_seats`.
- **Responses:**
  - `200 OK`: `{ "message": "Booking cancelled successfully", "booking": { ... "status": "CANCELLED" } }`
  - `400 Bad Request`: Already cancelled or event has already started
  - `401 Unauthorized`: Not logged in
  - `403 Forbidden`: Authenticated user is not the booking owner
  - `404 Not Found`: Booking does not exist
