# Secure Connect and Communication Platform

**Web Development III — Lab Assignment 4 (Unit 4)**  
**Student:** Sanchit | **Course:** B.Tech CSE (AI & ML) | **University:** K.R. Mangalam University

---

## 1. Project Overview

**Secure Connect and Communication Platform** is a Node.js and Express.js backend and lightweight web application built from scratch without pre-built authentication boilerplates or external chat frameworks. It demonstrates end-to-end backend security and real-time event-driven communication using **bcrypt** password hashing, **JSON Web Tokens (JWT)**, **Role-Based Access Control (RBAC)**, **MongoDB (native driver)**, **Socket.IO**, and **Node.js EventEmitter**.

---

## 2. Features

- **User Registration & Login:** Input validation, duplicate email protection (application + unique DB index), `bcrypt` password hashing (`10` salt rounds), and JWT token issuance with expiration.
- **Protected Routes & Bearer Auth:** Custom Express middleware (`authenticateToken`) verifying `Authorization: Bearer <token>` headers and rejecting missing, invalid, and expired tokens (`401 Unauthorized`).
- **Role-Based Access Control (RBAC):** Supports `user` and `admin` roles. Public signup always assigns `user` (preventing role escalation), while `scripts/createAdmin.js` provisions admin accounts locally.
- **Secure Notes CRUD API:** Create, Read, Update, and Delete personal notes with strict ownership verification (`ownerId === req.user.userId`) so users cannot view or modify another user's notes.
- **Real-Time Authenticated Chat:** Socket.IO server middleware verifies JWT during the handshake, supports chat rooms (`joinRoom`), broadcasts messages with sender username and ISO timestamps, and logs activity in the server console.
- **Event-Driven Architecture:** Custom `EventEmitter` (`events/eventHandler.js`) logs `user:registered`, `user:login`, `note:created`, `chat:message`, `user:connected`, and `user:disconnected` without exposing secrets or passwords.
- **Lightweight Frontend:** Responsive HTML, CSS, and vanilla JavaScript dashboard (`index.html`) and real-time chat room (`chat.html`) using `sessionStorage` so two browser tabs can log in as different users simultaneously.

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| Web Framework | Express.js |
| Database | MongoDB (Native `mongodb` driver) |
| Authentication | `jsonwebtoken` (JWT) |
| Password Hashing | `bcrypt` |
| Environment Config | `dotenv` |
| Real-Time Communication | `socket.io` |
| Event-Driven Logging | Node.js `EventEmitter` (`events`) |
| Frontend | HTML5, CSS3, Vanilla JavaScript |

---

## 4. Folder Structure

```text
Secure-Connect-Lab-4/
├── config/
│   └── db.js                   # Native MongoDB connection & unique email index
├── controllers/
│   ├── authController.js       # Signup, login, and protected profile handlers
│   └── notesController.js      # Notes CRUD with ownership verification
├── middleware/
│   ├── authMiddleware.js       # JWT Bearer verification middleware
│   └── roleMiddleware.js       # RBAC role authorization middleware
├── routes/
│   ├── authRoutes.js           # /api/auth/signup, /api/auth/login
│   ├── notesRoutes.js          # /api/notes CRUD routes
│   └── adminRoutes.js          # /api/admin RBAC-protected route
├── events/
│   └── eventHandler.js         # Node.js EventEmitter audit listeners
├── sockets/
│   └── chatHandler.js          # Authenticated Socket.IO chat handler
├── scripts/
│   └── createAdmin.js          # Local CLI script to create/promote an admin
├── public/
│   ├── index.html              # Login, Signup, Dashboard & Notes UI
│   ├── chat.html               # Real-Time Chat UI
│   ├── style.css               # Responsive styles
│   └── script.js               # Frontend fetch & Socket.IO client logic
├── tests/
│   └── runTests.js             # 19-case automated API, RBAC & Socket.IO suite
├── screenshots/                # Genuine application & test screenshots (01-20)
├── documentation/
│   ├── Test_Results.md
│   └── Viva_Questions_and_Answers.md
├── postman/
│   ├── Postman_Collection.json
│   └── Postman_Environment.json
├── server.js                   # Application entry point
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

---

## 5. Prerequisites

- **Node.js** (v18+ recommended; verified on v24.14.0)
- **npm** (verified on v11.9.0)
- **MongoDB Community Server** running locally on `127.0.0.1:27017` (or a MongoDB Atlas URI)
- Modern web browser (Chrome / Edge) and optionally **Postman**

---

## 6. Installation Instructions

1. Open a terminal inside the `Secure-Connect-Lab-4` directory:
   ```bash
   cd Secure-Connect-Lab-4
   ```
2. Install dependencies:
   ```bash
   npm install
   ```

---

## 7. MongoDB Setup Instructions

1. Ensure MongoDB Server is installed and running locally on port `27017`.
2. On Windows, verify MongoDB is reachable using:
   ```bash
   mongosh --quiet --eval "db.runCommand({ ping: 1 })"
   ```
   Expected output: `{ ok: 1 }`.
3. The application automatically connects to the database specified in `MONGODB_URI` (`secure_connect_lab4` by default) and creates a unique index on `users.email`.

---

## 8. Environment Variable Configuration

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Edit `.env` with your local development settings:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/secure_connect_lab4
JWT_SECRET=replace_with_a_strong_local_secret
JWT_EXPIRES_IN=1h
```

> **Security Note:** Never commit `.env` or `node_modules/` to version control. Both are listed in `.gitignore`.

---

## 9. How to Run the Project

1. **(Optional) Provision a local Admin account for RBAC testing:**
   ```bash
   npm run create-admin
   ```
   *(You can also pass custom values: `node scripts/createAdmin.js --username Admin --email admin@example.com --password YourPassword`)*

2. **Start the server:**
   ```bash
   npm start
   ```
   You should see:
   ```text
   [DB] MongoDB connected successfully to database: secure_connect_lab4
   [SERVER] Listening on http://localhost:5000
   ```

3. **Open the web interface:**  
   Visit `http://localhost:5000` in your browser.

4. **Run the automated test suite (while server is running):**
   ```bash
   npm test
   ```

---

## 10. API Endpoints

| Method | Endpoint | Auth Required | Role | Purpose |
|---|---|---|---|---|
| `GET` | `/api/health` | No | Public | Server and MongoDB health status |
| `POST` | `/api/auth/signup` | No | Public | Register a new standard user (`role: "user"`) |
| `POST` | `/api/auth/login` | No | Public | Authenticate user & receive JWT |
| `GET` | `/api/profile` | Yes (JWT) | Any | Retrieve authenticated user profile |
| `GET` | `/api/admin` | Yes (JWT) | `admin` | Admin-only stats and user directory |
| `GET` | `/api/notes` | Yes (JWT) | Owner | List notes owned by logged-in user |
| `POST` | `/api/notes` | Yes (JWT) | Owner | Create a new personal note |
| `PUT` | `/api/notes/:id` | Yes (JWT) | Owner | Update an owned note |
| `DELETE` | `/api/notes/:id` | Yes (JWT) | Owner | Delete an owned note |

---

## 11. Sample API Request Bodies

**Signup (`POST /api/auth/signup`):**
```json
{
  "username": "victor",
  "email": "victor@example.com",
  "password": "password123"
}
```

**Login (`POST /api/auth/login`):**
```json
{
  "email": "victor@example.com",
  "password": "password123"
}
```

**Create / Update Note (`POST /api/notes` or `PUT /api/notes/:id`):**
*(Include header `Authorization: Bearer <your_jwt_token>`)*
```json
{
  "title": "My First Note",
  "content": "This is my first note of Web Dev III Lab 4"
}
```

---

## 12. Postman Collection Instructions

1. Open **Postman**.
2. Import `postman/Postman_Collection.json` and `postman/Postman_Environment.json`.
3. Select the **Secure Connect Lab 4 - Local** environment in the top-right dropdown.
4. Run **POST Signup User** and **POST Login User (Saves Token)** — the test script automatically saves `userToken` to your environment.
5. Run **POST Create Note** — `noteId` is saved automatically for **PUT Update Note** and **DELETE Note**.
6. Run **POST Login Admin** and test **GET Admin Route as Admin** vs **GET Admin Route as Normal User** to verify RBAC.

---

## 13. Real-Time Chat Testing Instructions

1. Start the server (`npm start`).
2. Open **Window 1** at `http://localhost:5000`, sign up / log in as User 1 (e.g., `Sanchit`), and click **Open Real-Time Chat** (`/chat.html`).
3. Open **Window 2** (a new tab or separate browser window) at `http://localhost:5000/chat.html`. Because tokens are stored in per-tab `sessionStorage`, Window 2 prompts for login — sign in as a second user (e.g., `SystemAdmin` or another registered user).
4. Ensure both windows join the same room (default: `general`).
5. Send messages from either window and observe instant delivery with sender username, role, and timestamps, along with live `[SOCKET]` and `[EVENT]` logs in the server terminal.

---

## 14. Screenshots

Genuine screenshots of the running application, API responses, real-time chat, and automated tests are stored in `screenshots/`:

- [01_Server_Running.png](screenshots/01_Server_Running.png)
- [02_MongoDB_Connected.png](screenshots/02_MongoDB_Connected.png)
- [03_Signup_API.png](screenshots/03_Signup_API.png)
- [04_Login_API.png](screenshots/04_Login_API.png)
- [05_Protected_Route_Without_Token.png](screenshots/05_Protected_Route_Without_Token.png)
- [06_Protected_Route_With_Token.png](screenshots/06_Protected_Route_With_Token.png)
- [07_Create_Note.png](screenshots/07_Create_Note.png)
- [08_Get_Notes.png](screenshots/08_Get_Notes.png)
- [09_Update_Note.png](screenshots/09_Update_Note.png)
- [10_Delete_Note.png](screenshots/10_Delete_Note.png)
- [11_RBAC_Access_Denied.png](screenshots/11_RBAC_Access_Denied.png)
- [12_Admin_Access_Success.png](screenshots/12_Admin_Access_Success.png)
- [13_Real_Time_Chat_User_1.png](screenshots/13_Real_Time_Chat_User_1.png)
- [14_Real_Time_Chat_User_2.png](screenshots/14_Real_Time_Chat_User_2.png)
- [15_SocketIO_Terminal_Logs.png](screenshots/15_SocketIO_Terminal_Logs.png)
- [16_EventEmitter_Logs.png](screenshots/16_EventEmitter_Logs.png)
- [17_Login_Page.png](screenshots/17_Login_Page.png)
- [18_User_Dashboard.png](screenshots/18_User_Dashboard.png)
- [19_Notes_Interface.png](screenshots/19_Notes_Interface.png)
- [20_Test_Results.png](screenshots/20_Test_Results.png)

---

## 15. Security Features

- **Bcrypt Salted Hashing:** Passwords hashed with 10 salt rounds; plain-text passwords are never stored.
- **Response Sanitization:** User queries exclude `password` via projections and `sanitizeUser()`.
- **Role Escalation Prevention:** Public signup hardcodes `role: "user"` regardless of request payload.
- **Stateless JWT Verification:** Bearer tokens validated on every protected HTTP request and Socket.IO handshake.
- **Note Ownership Enforcement:** Users can only read, update, or delete notes matching their `userId`.
- **Secret Hygiene:** Secrets loaded via `.env`; terminal event logs never print passwords or JWT secrets.

---

## 16. Troubleshooting Guide

- **MongoDB Connection Error (`ECONNREFUSED` / `ServerSelectionError`):** Verify MongoDB service is running (`mongosh --eval "db.runCommand({ ping: 1 })"`) and check `MONGODB_URI` in `.env`.
- **`[FATAL] JWT_SECRET is not defined`:** Ensure `.env` exists in `Secure-Connect-Lab-4/` and defines `JWT_SECRET`.
- **Port 5000 Already in Use (`EADDRINUSE`):** Change `PORT` in `.env` (e.g., `5001`) or stop the existing process using port `5000`.
- **401 Token Expired:** Log in again to obtain a fresh JWT token (default lifetime `1h`).
- **Socket.IO `Authentication error`:** Ensure you are logged in before opening `/chat.html` so a valid JWT is passed in `socket.handshake.auth.token`.
