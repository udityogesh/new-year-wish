# Yearbook – Memory Wishes 2027 ❤️

A festive, text-only New Year memory-sharing web app inspired by digital gift trees. Every user gets a personal Memory Tree link (like `/tree/yogeshwar`). Friends open the link—no login required—and leave a cherished memory from 2026 paired with a New Year wish for 2027 wrapped as a clickable digital gift card.

Built simply with **HTML, CSS, Vanilla JavaScript, Node.js, Express, and MongoDB (Mongoose)** so beginners can easily read, learn, and deploy every file—while still handling **500+ users and 500+ requests smoothly**.

---

## Project Structure

```text
yearbook/
├── frontend/               # Plain HTML, CSS & JavaScript (no React/Vue)
│   ├── index.html          # Landing page with animated tree & IST countdown
│   ├── register.html       # Sign Up page
│   ├── login.html          # Login + Forgot Password dialog
│   ├── dashboard.html      # Private user dashboard & sharing links
│   ├── tree.html           # Public Memory Tree (/tree/:username)
│   ├── send.html           # Public Send a Wish form (/send/:username)
│   ├── wishes.html         # Private Received Wishes manager
│   ├── css/
│   │   ├── style.css       # Global palette, buttons, modals, snowfall
│   │   ├── auth.css        # Login & Sign Up card styles
│   │   ├── dashboard.css   # Dashboard & Wishes management styles
│   │   └── tree.css        # Memory Tree, gift boxes & Send form styles
│   ├── js/
│   │   ├── api.js          # Fetch helper, URL builders, WhatsApp share & safe DOM helper
│   │   ├── main.js         # Snowfall, mobile nav, IST countdown, modal & toast logic
│   │   ├── auth.js         # Register, login, password toggle, forgot password
│   │   ├── dashboard.js    # Loads profile, stats, recent memories
│   │   ├── tree.js         # Displays gifts & opens letter-style greeting cards
│   │   ├── send.js         # Wish submission, counters, anonymous mode, gift animation
│   │   └── wishes.js       # Filter, search, sort, favorite & delete wishes
│   └── assets/
│       └── favicon.svg
│
├── backend/                # Node.js + Express REST API + static file server
│   ├── config/
│   │   └── db.js           # MongoDB connection with pooling
│   ├── models/
│   │   ├── User.js         # User schema (bcrypt hash excluded by default)
│   │   └── Wish.js         # Wish schema with compound indexes
│   ├── middleware/
│   │   └── authMiddleware.js  # JWT guard, NoSQL sanitizer, rate limiters
│   ├── controllers/
│   │   ├── authController.js  # Register, login, logout, me, forgot password
│   │   ├── userController.js  # Private profile/stats + public profile
│   │   └── wishController.js  # Public tree/submit + private owner management
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── userRoutes.js
│   │   └── wishRoutes.js
│   ├── server.js           # Main server entry point
│   ├── seed.js             # Optional demo user & sample wishes script
│   ├── package.json
│   └── .env.example
├── .gitignore
└── README.md
```

---

## How Everything Works (Beginner Guide)

1. **One Server Runs Both Parts**: `backend/server.js` serves the REST API under `/api/*` **and** serves the HTML/CSS/JS files from `frontend/`. That means you only need to start one server locally and in production.
2. **Clean URLs**: Visiting `/tree/yogeshwar` automatically loads `frontend/tree.html`, and JavaScript reads `yogeshwar` from the URL to fetch that person's public Memory Tree from `/api/users/yogeshwar` and `/api/wishes/tree/yogeshwar`.
3. **Secure Authentication**: Passwords are hashed with `bcryptjs`. After logging in, the server issues a signed **JWT** inside an `HttpOnly` cookie (`yearbook_token`) so browser JavaScript cannot steal it. API tools like Postman can also pass `Authorization: Bearer <token>`.
4. **NoSQL & XSS Protection**:
   - All incoming keys starting with `$` or containing `.` are stripped before reaching Mongoose.
   - All user-written messages are rendered using `textContent` (never `innerHTML`), so scripts cannot run inside wishes.
   - Every private route verifies ownership against the logged-in user's ID from the JWT—never trusting a `recipientId` sent by the browser.
5. **Ready for 500+ Users & Requests**:
   - MongoDB connection pooling (`maxPoolSize: 25`, `minPoolSize: 2`) reuses open database connections instead of reconnecting per request.
   - Compound MongoDB indexes on `{ recipientId, createdAt }` and `{ recipientId, isFavorite, createdAt }` keep queries fast.
   - `.lean()` queries, field projections, and pagination limit memory and payload size.
   - `compression` gzips HTML/CSS/JS/JSON responses for fast mobile loading.
   - Tuned rate limiters protect endpoints from abuse without blocking groups of friends sharing campus/office Wi-Fi.

---

## Quick Start (Local Setup)

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or newer (check with `node --version`)
- A MongoDB database:
  - **Easiest option (recommended for beginners):** A free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster
  - **Alternative:** Local [MongoDB Community Server](https://www.mongodb.com/try/download/community)

### Step 1: Install Backend Dependencies

```powershell
cd backend
npm install
```

### Step 2: Configure Environment Variables

Copy `.env.example` to `.env`:

```powershell
Copy-Item .env.example .env
```

Open `backend/.env` and update:
- `MONGODB_URI` — paste your MongoDB Atlas or local connection string
- `JWT_SECRET` — replace with a long random secret. You can generate one with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Step 3: Start the Server

For development (auto-restarts when you edit files):

```powershell
npm run dev
```

Or normal production start:

```powershell
npm start
```

Open your browser to:
- **Landing page:** http://localhost:5000
- **Demo Memory Tree (works immediately):** http://localhost:5000/tree/demo

### Step 4 (Optional): Seed Sample Data

Want a ready-made account (`yogeshwar`) with 6 sample wishes stored in MongoDB?

```powershell
npm run seed
```

Then log in with:
- Email: `yogeshwar@example.com`
- Password: `Yearbook2027!`
- Tree link: http://localhost:5000/tree/yogeshwar

---

## REST API Reference

### Authentication (`/api/auth`)
| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create account (fullName, username, email, password, confirmPassword) |
| `POST` | `/api/auth/login` | Public | Log in with email **or** username + password |
| `POST` | `/api/auth/logout` | Public | Clear JWT session cookie |
| `GET` | `/api/auth/me` | Protected | Get logged-in user info |
| `POST` | `/api/auth/forgot-password` | Public | Privacy-safe password reset handler (ready for email provider hookup) |

### Users (`/api/users`)
| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/users/me` | Protected | Current user profile |
| `GET` | `/api/users/me/stats` | Protected | Dashboard totals (wishes, friends, favorites) + 4 recent wishes |
| `GET` | `/api/users/:username` | Public | Public Memory Tree profile (no email or passwordHash) |

### Wishes (`/api/wishes`)
| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/wishes/tree/:username` | Public | Paginated digital gifts for a Memory Tree |
| `POST` | `/api/wishes/:username` | Public | Submit a new 2026 memory + 2027 wish (no login required) |
| `GET` | `/api/wishes/received` | Protected | Owner's wishes with `?sort=newest|oldest&favorite=true&search=&page=1` |
| `GET` | `/api/wishes/:id` | Protected | Single wish (owner only) |
| `PATCH` | `/api/wishes/:id/favorite` | Protected | Toggle favorite star (owner only) |
| `DELETE` | `/api/wishes/:id` | Protected | Delete a wish permanently (owner only) |

### Health
| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Returns server uptime and MongoDB connection state |

---

## Deploying Free Online (MongoDB Atlas + Render)

1. Push your project to GitHub (make sure `backend/.env` is **not** committed—`.gitignore` already excludes it).
2. Create a free MongoDB Atlas cluster and allow network access (`0.0.0.0/0`) for Render.
3. On [Render](https://render.com), create a **New Web Service** connected to your repo:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Add environment variables in Render:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your Atlas URI>`
   - `JWT_SECRET=<long random string>`
   - `FRONTEND_URL=https://your-app.onrender.com`
   - `COOKIE_SECURE=true`
   - `TRUST_PROXY=true`

> **Note on Forgot Password:** The `/api/auth/forgot-password` endpoint returns a privacy-safe confirmation without sending real emails until you connect an email provider such as Nodemailer or Resend.

