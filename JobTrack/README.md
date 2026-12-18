# JobTrack

A full-stack **MERN** application for tracking job applications, from wishlist to offer, with
status pipeline, search, filters, follow-up reminders and per-status statistics.

> **Problem it solves:** when you apply to dozens of roles, it is easy to lose track of where you
> applied, what stage each application is at, and who you need to follow up with. JobTrack keeps
> all of that in one place instead of scattered across spreadsheets, emails and notes.

![Dashboard screenshot](docs/screenshots/dashboard.png)
<!-- TODO: add screenshots to docs/screenshots/ (dashboard.png, add-form.png, login.png) and/or a demo link -->

## Features

- **Accounts** – register / log in with JWT authentication; passwords hashed with bcrypt.
- **Applications CRUD** – company, role, status, location, job URL, applied date, follow-up date, notes.
- **Status pipeline** – Wishlist → Applied → Interview → Offer / Rejected; change status in one click from the card.
- **Dashboard stats** – counts per status (click to filter) and a "follow-ups due" alert.
- **Search, filter, sort, pagination** – search company/role (debounced), filter by status, sort by newest/oldest/company.
- **Validation everywhere** – the same rules on the client (instant feedback) and server (authoritative), with field-level errors.
- **Data isolation** – every query is scoped to the logged-in user; other users' records return 404.
- **Error handling** – central error handler returns consistent JSON; UI shows retry/error banners and handles expired sessions.

## Tech stack

| Layer | Technology |
|-------|------------|
| Database | MongoDB + Mongoose 8 |
| Backend | Node.js, Express 4, zod (validation), JWT, bcryptjs, helmet, express-rate-limit, morgan |
| Frontend | React 18, React Router 6, Vite 5, plain CSS |
| Testing | Jest + Supertest + mongodb-memory-server (API), Vitest (client utilities) |
| Tooling | GitHub Actions CI, Docker Compose (optional local MongoDB) |

## Architecture

```
jobtrack/
├── server/                    Express REST API
│   └── src/
│       ├── app.js             builds the Express app (middleware + routes) – easy to test
│       ├── server.js          connects to MongoDB and starts listening
│       ├── config/            env loading, DB connection
│       ├── models/            Mongoose schemas: User, Application
│       ├── validators/        zod schemas (request body / query rules)
│       ├── middleware/        auth (JWT), validate, errorHandler
│       ├── controllers/       request handlers (business logic)
│       ├── routes/            URL → middleware → controller wiring
│       └── utils/             AppError, asyncHandler, escapeRegex
├── client/                    React SPA (Vite)
│   └── src/
│       ├── api/               fetch wrapper + endpoint functions
│       ├── context/           AuthContext (user + token state)
│       ├── pages/             AuthPage, DashboardPage
│       ├── components/        Navbar, StatsBar, FilterBar, ApplicationCard, ApplicationForm, Pagination …
│       └── utils/             formatting + client-side validation (unit-tested)
└── docs/WALKTHROUGH.md        design decisions and how to explain each part
```

**Request flow:** `route → protect (JWT) → validate (zod) → controller → Mongoose → JSON`.
Any thrown error goes to `errorHandler`, which maps zod / Mongoose / JWT / duplicate-key errors to the right HTTP status.

### API

All `/api/applications*` routes require `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create account → `{ user, token }` |
| POST | `/api/auth/login` | Log in → `{ user, token }` |
| GET | `/api/auth/me` | Current user |
| GET | `/api/applications?status=&search=&sort=&page=&limit=` | List (paginated) → `{ data, pagination }` |
| GET | `/api/applications/stats` | `{ total, byStatus, followUpsDue }` |
| POST | `/api/applications` | Create |
| GET | `/api/applications/:id` | Read one |
| PATCH | `/api/applications/:id` | Partial update |
| DELETE | `/api/applications/:id` | Delete (204) |
| GET | `/api/health` | Liveness + DB state |

Error format: `{ "message": "Validation failed", "errors": [{ "field": "company", "message": "Company is required" }] }`

## Setup and installation

**Prerequisites:** Node.js 18+ and a MongoDB instance (local install, Docker, or a free MongoDB Atlas cluster).

```bash
git clone <your-repo-url> jobtrack
cd jobtrack
npm install                # root: installs the `concurrently` dev helper
npm run install:all        # installs server/ and client/ dependencies

cp server/.env.example server/.env   # then edit values (see below)
```

`server/.env`:

| Variable | Default | Purpose |
|----------|---------|---------|
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/jobtrack` | MongoDB connection string |
| `JWT_SECRET` | *(dev fallback; **required** in production)* | Signing key – use `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `PORT` | `5000` | API port |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |

No local MongoDB? `docker compose up -d` starts one on `localhost:27017`.

## Running the application

```bash
npm run dev      # API on :5000 and React app on :5173 (Vite proxies /api to the API)
npm run seed     # optional: demo data → log in as demo@jobtrack.dev / Demo1234
```

Open http://localhost:5173. Production build of the client: `npm run build` (output in `client/dist`).

## Testing

```bash
npm test                     # server + client
npm test --prefix server     # Jest: unit + integration
npm run test:unit --prefix server   # unit tests only (no database needed)
npm test --prefix client     # Vitest
```

- **Integration tests** (`server/tests/integration`) exercise the real Express app against MongoDB: registration/login,
  token handling, CRUD, filtering/search/sort/pagination, stats aggregation, validation errors and cross-user isolation.
  By default they start an in-memory MongoDB (`mongodb-memory-server`, downloaded on first run). To use your own throw-away
  database instead, set `TEST_MONGODB_URI` – **it is wiped between tests**.
- **Unit tests** cover validators, the error mapper, regex escaping and HTTP wiring that doesn't need a database.
- **Client tests** cover the validation / formatting / payload-building helpers.

### Manual workflow checklist

1. Register → lands on the dashboard; refresh the page → still logged in.
2. Add an application (try submitting empty → inline errors; try `javascript:alert(1)` as URL → rejected).
3. Change its status from the card → stat counters update.
4. Search, filter by clicking a stat tile, sort, paginate (seed 11+ items to see pages).
5. Edit and delete (with confirmation); delete the last item on page 2 → returns to page 1.
6. Log out, register a second user → sees none of the first user's data.
7. Stop the API → the UI shows a "cannot reach the server" message with Retry.

### Bugs found and fixed during testing

- **Duplicate field errors:** a short password such as `1` violates several zod rules at once, so the API returned
  `password` twice. The error handler now returns only the first failing rule per field
  (caught by `tests/unit/app.test.js`).

## Known limitations

- No password reset / email verification; JWT is stored in `localStorage` (simple, but exposed to XSS – an httpOnly cookie would be stronger).
- No token revocation: logging out only discards the token client-side.
- Search uses a case-insensitive regex, which is fine for personal-scale data; a text index would be better at scale.
- Dates are stored as UTC midnight and displayed in UTC, so a date can look one day off in far-away time zones.
- The client has unit tests for its helpers but no component / end-to-end (e.g. Playwright) tests.
- Rate limiting is in-memory (per server instance).

## AI development experience – Code0

> **This section must describe your real use of the Code0 VS Code extension.**
> Replace every `<…>` placeholder with what actually happened; delete the ones you didn't do.
> Evaluators will compare this against your ability to explain the code, so keep it truthful and specific.

### How I used Code0

<2–4 sentences: which Code0 features you used (chat, inline edits, explain, test generation, …), what you typically asked it, and how you decided whether to accept its output.>

### Specific tasks where I used Code0

| # | Task | Prompt (summary) | How Code0 helped | What I verified independently | Outcome |
|---|------|------------------|------------------|-------------------------------|---------|
| 1 | <e.g. Understanding the codebase> | <what I asked> | <what it produced / explained> | <e.g. traced the request flow in the debugger / read the Mongoose docs> | <what changed, or what I learned> |
| 2 | <e.g. Writing an API / component> | | | | |
| 3 | <e.g. Debugging> | | | | |
| 4 | <e.g. Generating tests> | | | | |
| 5 | <optional> | | | | |

### What I changed or rejected

<1–3 examples where Code0's suggestion was wrong, incomplete or not to your taste, and what you did instead.>

## License

MIT
