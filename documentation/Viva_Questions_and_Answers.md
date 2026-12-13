# Viva Questions and Answers — Secure Connect and Communication Platform

**Student:** Sanchit | **Course:** B.Tech CSE (AI & ML) | **Subject:** Web Development III (Lab 4) | **University:** K.R. Mangalam University

---

### 1. What is Node.js and why is it used in this project?
**Answer:** Node.js is an open-source, cross-platform JavaScript runtime built on Chrome's V8 engine. It uses an event-driven, non-blocking I/O model, making it fast and efficient for building scalable REST APIs and real-time WebSocket servers like Socket.IO in this project.

### 2. What is Express.js and what role does it play in `server.js`?
**Answer:** Express.js is a minimal web framework for Node.js. In `server.js`, it handles HTTP routing (`/api/auth`, `/api/notes`, `/api/admin`, `/api/profile`, `/api/health`), JSON body parsing (`express.json()`), serving static frontend files (`express.static`), and centralized error handling.

### 3. What is the difference between Authentication and Authorization?
**Answer:** **Authentication** verifies *who* a user is (e.g., logging in with email and password and receiving a JWT). **Authorization** determines *what* an authenticated user is allowed to do (e.g., `roleMiddleware.js` checking if `req.user.role === 'admin'` before granting access to `/api/admin`, or `notesController.js` checking `note.ownerId === req.user.userId`).

### 4. What is JSON Web Token (JWT) and what are its three parts?
**Answer:** JWT is a compact, URL-safe, stateless token standard (RFC 7519) used to securely transmit claims between client and server. It consists of three Base64Url-encoded parts separated by dots: **Header** (algorithm & token type), **Payload** (claims like `userId`, `username`, `role`, `exp`), and **Signature** (HMAC SHA-256 hash signed with `JWT_SECRET`).

### 5. Why is JWT called "stateless" authentication?
**Answer:** Because the server does not store session data in memory or a database. All required user identity claims (`userId`, `username`, `email`, `role`) and expiration (`exp`) are embedded inside the signed token itself, which `authMiddleware.js` verifies using `jwt.verify(token, process.env.JWT_SECRET)`.

### 6. How are Bearer tokens sent in HTTP requests and handled in `middleware/authMiddleware.js`?
**Answer:** Clients send the token in the `Authorization` header as `Bearer <token>`. In `authMiddleware.js`, `authenticateToken` checks that `req.headers.authorization` exists and starts with `'Bearer '`, extracts the token, verifies it with `jwt.verify()`, attaches `req.user`, and returns `401 Unauthorized` if the token is missing, invalid, or expired (`TokenExpiredError`).

### 7. Why should passwords never be stored in plain text, and how does `bcrypt` protect them?
**Answer:** Plain-text passwords would expose every user account if the database is leaked. `bcrypt` hashes passwords using a slow, adaptive Blowfish-based hashing algorithm combined with a random cryptographic **salt** (`SALT_ROUNDS = 10` in `controllers/authController.js`), making brute-force and rainbow-table attacks computationally expensive.

### 8. How does `bcrypt.compare()` verify a password during login?
**Answer:** During `login` in `controllers/authController.js`, `bcrypt.compare(password, user.password)` extracts the salt embedded inside the stored bcrypt hash, hashes the incoming plain-text password with that same salt, and performs a constant-time comparison to return `true` or `false`.

### 9. Why do we never return the `password` field in API responses?
**Answer:** Returning even a hashed password increases attack surface (offline cracking attempts) and violates the principle of least privilege. In `authController.js` and `routes/adminRoutes.js`, we use a `sanitizeUser()` helper and MongoDB projection `{ projection: { password: 0 } }` to strip the password field completely.

### 10. What is Middleware in Express.js?
**Answer:** Middleware functions have access to `(req, res, next)` and execute in sequence during the request-response cycle. They can inspect or modify requests (like `express.json()`), enforce security (`authenticateToken`, `authorizeRoles`), short-circuit invalid requests with error responses, or pass control to `next()`.

### 11. What are Protected Routes? Give examples from this project.
**Answer:** Protected routes are endpoints that require valid authentication before executing their handler. In this project, `GET /api/profile`, all `/api/notes` endpoints (`router.use(authenticateToken)`), and `GET /api/admin` are protected routes.

### 12. What is Role-Based Access Control (RBAC), and how is it implemented in `middleware/roleMiddleware.js`?
**Answer:** RBAC restricts system resources based on user roles. We implement two roles: `'user'` and `'admin'`. `authorizeRoles(...allowedRoles)` returns a middleware that checks `allowedRoles.includes(req.user.role)`. On `GET /api/admin`, only `'admin'` is allowed; a normal `'user'` receives HTTP `403 Forbidden`.

### 13. How does the application prevent privilege escalation during public signup?
**Answer:** In `controllers/authController.js`, the `signup` controller ignores any `role` property sent in `req.body` and explicitly hardcodes `role: 'user'` when inserting into MongoDB. Admin accounts can only be provisioned locally via `scripts/createAdmin.js`.

### 14. What is `scripts/createAdmin.js` and why is it separate from the public API?
**Answer:** `scripts/createAdmin.js` is a standalone local CLI script that connects to MongoDB, hashes an admin password with `bcrypt`, and inserts or promotes a user with `role: 'admin'`. Keeping it outside public HTTP routes ensures attackers cannot self-register as administrators.

### 15. What does CRUD stand for, and which endpoints implement it for Notes?
**Answer:** CRUD stands for **Create, Read, Update, Delete**:
- **Create:** `POST /api/notes` (`201 Created`)
- **Read:** `GET /api/notes` (`200 OK`)
- **Update:** `PUT /api/notes/:id` (`200 OK`)
- **Delete:** `DELETE /api/notes/:id` (`200 OK`)

### 16. How do you ensure a user cannot read, update, or delete another user's notes?
**Answer:** Every note stores `ownerId: req.user.userId`. `GET /api/notes` filters with `{ ownerId: req.user.userId }`. For `PUT` and `DELETE`, the shared `findOwnedNote()` helper in `controllers/notesController.js` checks `note.ownerId !== req.user.userId` and returns HTTP `403 Forbidden` if another user attempts modification.

### 17. Why did we use the native MongoDB driver (`mongodb`) instead of Mongoose?
**Answer:** The Lab 4 assignment restricts dependencies to the core listed libraries without extra ORMs or starter kits. Using the official `mongodb` driver (`MongoClient`, `ObjectId`, `collection().findOne()`, `insertOne()`, `updateOne()`, `deleteOne()`) gives direct, transparent control over database queries, projections, and indexes (`users.email` unique index in `config/db.js`).

### 18. Why is `ObjectId.isValid(id)` checked before querying MongoDB by `_id`?
**Answer:** Passing a malformed string to `new ObjectId(id)` throws a `BSONError` exception. Checking `ObjectId.isValid(id)` first in `notesController.js` and `authController.js` lets us return a clean `400 Bad Request` JSON response instead of crashing or returning a `500` error.

### 19. What is the difference between HTTP and WebSockets?
**Answer:** HTTP is a stateless request-response protocol where the client must always initiate communication. WebSockets provide a persistent, full-duplex (bidirectional) TCP connection allowing both the server and client to push messages instantly with low overhead.

### 20. What is Socket.IO and how is it authenticated in `sockets/chatHandler.js`?
**Answer:** Socket.IO is a library built on WebSockets (with automatic reconnection, rooms, and fallback support). In `sockets/chatHandler.js`, `io.use()` intercepts the connection handshake, extracts the JWT from `socket.handshake.auth.token` (or `Authorization` header), verifies it via `jwt.verify()`, and rejects unauthenticated connections with `next(new Error(...))`.

### 21. How do Socket.IO rooms work in our real-time chat?
**Answer:** When a client emits `joinRoom` (e.g., `'general'`), the server calls `socket.join(targetRoom)` (leaving any previous room). When a user sends `chatMessage`, the server broadcasts `receiveMessage` only to sockets inside that room using `io.to(room).emit('receiveMessage', messageData)`.

### 22. Why does the frontend use `sessionStorage` instead of `localStorage` for storing the JWT?
**Answer:** `localStorage` is shared across all tabs of the same origin (`http://localhost:5000`), which would overwrite User 1's token when User 2 logs in from a second tab. `sessionStorage` is isolated per browser tab/window, making it easy to test real-time two-user chat simultaneously on one machine.

### 23. What is `EventEmitter` in Node.js and how is it used in `events/eventHandler.js`?
**Answer:** `EventEmitter` (from Node's built-in `events` module) implements the Observer / Publish-Subscribe pattern. In `events/eventHandler.js`, an `AppEventEmitter` instance listens for `'user:registered'`, `'user:login'`, `'note:created'`, `'chat:message'`, `'user:connected'`, and `'user:disconnected'` events, decoupling controllers and sockets from terminal audit logging.

### 24. Why is `dotenv` used, and why should `.env` never be committed to Git?
**Answer:** `dotenv` loads configuration values from a local `.env` file into `process.env` at startup (`require('dotenv').config()` in `server.js`). Keeping `.env` in `.gitignore` prevents leaking `JWT_SECRET` and database credentials (`MONGODB_URI`) into version control, while `.env.example` documents the required keys safely.

### 25. Explain the key HTTP status codes used across this project's API.
**Answer:**
- **200 OK:** Successful login, profile fetch, note read/update/delete, admin access, or health check.
- **201 Created:** Successful user signup or note creation.
- **400 Bad Request:** Missing/invalid input fields or malformed MongoDB ObjectId.
- **401 Unauthorized:** Incorrect login credentials, or missing, invalid, or expired JWT token.
- **403 Forbidden:** Valid JWT, but insufficient role (`user` accessing `/api/admin`) or accessing another user's note.
- **404 Not Found:** Note ID or API endpoint does not exist.
- **409 Conflict:** Attempting to register with an email that already exists.
- **500 Internal Server Error:** Unexpected server or database failure.
