# Test Results — Secure Connect and Communication Platform

**Student:** Sanchit | **Course:** B.Tech CSE (AI & ML) | **Subject:** Web Development III (Lab 4) | **University:** K.R. Mangalam University  
**Test Environment:** Node.js v24.14.0, Express.js v4.21.2, MongoDB 9.0 (Native Driver v6.12.0), Socket.IO v4.8.1, `http://127.0.0.1:5000`

---

## 1. Automated API, RBAC, and Socket.IO Test Suite (`npm test`)

Executed `node tests/runTests.js` against the live running server and MongoDB database `secure_connect_lab4`.  
**Summary:** **19 / 19 Passed**, **0 Failed**

| # | Test Scenario | Expected Outcome | Observed Result | Status |
|---|---|---|---|---|
| 1 | Server Health Check (`GET /api/health`) | HTTP 200, database connected | `HTTP 200, database=connected` (49ms) | PASS |
| 2 | Successful User Signup (`POST /api/auth/signup`) | HTTP 201, role forced to `user`, no password returned | `HTTP 201, assigned role=user, password excluded` (106ms) | PASS |
| 3 | Duplicate Email Registration (`POST /api/auth/signup`) | HTTP 409 Conflict | `HTTP 409, message="Email is already registered."` (5ms) | PASS |
| 4 | Second User Signup (for isolation & chat tests) | HTTP 201 Created | `HTTP 201, username=UserTwo_...` (107ms) | PASS |
| 5 | Successful Login & JWT Generation (`POST /api/auth/login`) | HTTP 200, signed JWT with `expiresIn=1h` | `HTTP 200, JWT issued with expiresIn=1h` (205ms) | PASS |
| 6 | Incorrect Password Login (`POST /api/auth/login`) | HTTP 401 Unauthorized | `HTTP 401, message="Invalid email or password."` (100ms) | PASS |
| 7 | Protected Route Without Token (`GET /api/profile`) | HTTP 401 Unauthorized | `HTTP 401, message="Access denied. No Bearer token provided."` (2ms) | PASS |
| 8 | Protected Route With Valid Token (`GET /api/profile`) | HTTP 200 OK, user profile without password | `HTTP 200, user=UserOne_...` (3ms) | PASS |
| 9 | Protected Route With Invalid JWT (`GET /api/profile`) | HTTP 401 Unauthorized | `HTTP 401, message="Invalid authentication token."` (2ms) | PASS |
| 10 | Protected Route With Expired JWT (`GET /api/profile`) | HTTP 401 Unauthorized (TokenExpiredError) | `HTTP 401, message="Token has expired. Please log in again."` (4ms) | PASS |
| 11 | Create Note (`POST /api/notes`) | HTTP 201 Created with `id`, `ownerId`, `createdAt`, `updatedAt` | `HTTP 201, noteId=6b1eaa3cf893213eaa10b7d2` (4ms) | PASS |
| 12 | Read Personal Notes (`GET /api/notes`) | HTTP 200 OK, returns caller's notes only | `HTTP 200, count=1` (3ms) | PASS |
| 13 | Update Own Note (`PUT /api/notes/:id`) | HTTP 200 OK, updated title/content/timestamp | `HTTP 200, updatedTitle="Lab 4 Security Note (Updated)"` (4ms) | PASS |
| 14 | Cross-User Note Access Attempt (`GET`/`PUT`/`DELETE`) | User 2 list isolated; `PUT`/`DELETE` rejected with HTTP 403 | `HTTP 403 on PUT & DELETE; User 2 list isolated` (8ms) | PASS |
| 15 | Delete Own Note (`DELETE /api/notes/:id`) | HTTP 200 OK, note removed | `HTTP 200, deletedId=6b1eaa3cf893213eaa10b7d2` (5ms) | PASS |
| 16 | Normal User Accessing Admin Route (`GET /api/admin`) | HTTP 403 Forbidden | `HTTP 403, message="Access denied. Insufficient permissions for this resource."` (3ms) | PASS |
| 17 | Admin Accessing Admin Route (`GET /api/admin`) | HTTP 200 OK with stats and sanitized user list | `HTTP 200, totalUsers=7, totalNotes=2` (105ms) | PASS |
| 18 | Unauthenticated Socket.IO Connection | Handshake rejected by `io.use()` middleware | `Rejected with error: "Authentication error: No JWT token provided."` (6ms) | PASS |
| 19 | Real-Time Chat Between Two Authenticated Users | Message delivered in room `lab4-room` with sender & timestamp | `Delivered in room="lab4-room" from "UserOne_..."` (224ms) | PASS |

---

## 2. Browser UI & Two-User Chat Verification (Headless Chrome)

Verified end-to-end in Google Chrome against `http://localhost:5000`:

1. **Login & Signup UI (`index.html`):** Registered user `Sanchit`, logged in, and verified `sessionStorage` per-tab session isolation.
2. **Profile & RBAC Dashboard:** Clicked *Verify Protected Profile (`/api/profile`)* (green confirmation banner) and *Test Admin Endpoint (`/api/admin`)* (returned `HTTP 403` JSON box for standard user).
3. **Notes CRUD UI:** Created two notes (`Web Dev III Lab 4 Architecture` and `Viva Preparation Summary`) and verified note ID, owner ID, and timestamps render cleanly.
4. **Two-Window Real-Time Chat (`chat.html`):** Opened two independent browser tabs logged in as `Sanchit` (role: `user`) and `SystemAdmin` (role: `admin`), joined `#general`, exchanged bidirectional messages in real time, and confirmed sender usernames, roles, and timestamps appeared in both tabs immediately.

---

## 3. EventEmitter & Server Terminal Verification

Confirmed in the live `node server.js` output that `events/eventHandler.js` emitted and logged all required events without exposing passwords or JWT secrets:
- `[EVENT] user:registered`
- `[EVENT] user:login`
- `[EVENT] note:created`
- `[EVENT] user:connected`
- `[EVENT] chat:message`
- `[EVENT] user:disconnected`
