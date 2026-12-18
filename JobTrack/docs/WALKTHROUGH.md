# JobTrack walkthrough – design decisions and how to explain them

Use this to prepare for questions about the implementation. For each part: **what it does → why it's built that way → what to say if asked "what if…?"**

## 1. Request lifecycle (server)

`POST /api/applications` with a token:

1. `app.js` – `helmet` (security headers), `cors` (only the client origin), `express.json({limit:'10kb'})` (parse + cap body size).
2. `routes/applicationRoutes.js` – `router.use(protect)` runs first for every route in this router.
3. `middleware/auth.js → protect` – reads `Authorization: Bearer <token>`, `jwt.verify`s it, loads the user, sets `req.user`.
   Missing/invalid/expired token → 401. If the user was deleted after the token was issued → 401.
4. `middleware/validate.js` – runs the zod schema; on success **replaces** `req.body` with the cleaned data (trimmed strings, dates parsed, unknown keys removed).
5. `controllers/applicationController.js → create` – `Application.create({...req.body, user: req.user._id})`. The owner comes from the token, never from the client.
6. Errors anywhere → `next(err)` → `middleware/errorHandler.js`.

*"Why `asyncHandler`?"* Express 4 doesn't catch rejected promises from `async` handlers, so a failed DB call would hang the request. The wrapper forwards rejections to `next`.

## 2. Authentication

- Passwords are hashed with **bcrypt** in a Mongoose `pre('save')` hook (cost 12; 4 in tests for speed). The `password` field has `select: false`, so it is never returned by normal queries; login explicitly asks for it with `.select('+password')`.
- Login returns the same `401 Invalid email or password` for unknown email and wrong password → prevents account enumeration.
- Max password length 72: bcrypt ignores bytes beyond 72.
- JWT payload is just `{ sub: userId }` with an expiry. The secret comes from env; the app refuses to start in production without it.
- `register` checks for an existing email *and* relies on the unique index; if two requests race, MongoDB throws E11000 which the error handler turns into 409.
- Trade-off to mention: token in `localStorage` is simple but XSS-readable; httpOnly cookie + CSRF protection is the more secure alternative.

## 3. Authorization / data isolation

Every Application query includes `user: req.user._id` (`findOne`, `findOneAndUpdate`, `findOneAndDelete`, list, count, aggregate). Accessing someone else's record gives **404, not 403**, so you can't probe which ids exist. This is covered by an integration test (`prevents other users from reading, editing or deleting it`).

## 4. Validation (defence in depth)

- **Client** (`utils/format.js`) – instant feedback, saves a round trip.
- **Server zod schemas** (`validators/`) – the authority; the client can be bypassed.
- **Mongoose schema** – last line of defence (`required`, `maxlength`, `enum`).
- Specific choices worth knowing:
  - Unknown keys are stripped → can't set `user` or `_id` (mass assignment).
  - `jobUrl` must be `http(s)` → a stored `javascript:` link can't become an XSS vector in `<a href>`.
  - Update uses `.partial()` plus "at least one field" so `PATCH {}` is a 400.
  - Dates are parsed from strings by hand (`z.coerce.date()` would turn `null` into 1970).
  - Route param `:id` must match 24 hex chars (`mongoose.isValidObjectId` also accepts any 12-char string).
  - Search input goes through `escapeRegex` so `.*` can't be used as a regex/ReDoS vector.

## 5. Data model & queries

- `Application` has indexes `{user, createdAt:-1}` (default list) and `{user, status}` (filter + stats).
- **Pagination:** `skip/limit` + `countDocuments` run in parallel with `Promise.all`. (Fine at this scale; cursor-based pagination for very large lists.)
- **Stats:** one `aggregate` (`$match` user → `$group` by status), then zero-filled for missing statuses so the UI always has all five keys. `followUpsDue` counts active (applied/interview) items with a past follow-up date.
- `/stats` is declared **before** `/:id`, otherwise Express would treat "stats" as an id.

## 6. Error handling

`errorHandler.normalizeError` is a pure function (easy to unit-test) mapping: `AppError` → its status; zod/Mongoose validation → 400 with `errors[]`; `CastError` → 400; E11000 → 409; JWT errors → 401; bad JSON → 400; large body → 413; anything else → generic 500 (details only logged, never leaked). Stack traces are sent only in `development`.

## 7. Frontend structure

- `api/http.js` – one `request()` wrapper: adds the token, parses JSON, handles 204, converts failures into `ApiError` (with `fieldErrors` for forms), and calls a global "unauthorized" handler on 401 so an expired session logs the user out.
- `context/AuthContext.jsx` – holds `user`/`loading`; on load, if a token exists it calls `/auth/me` to validate it (so `ProtectedRoute` doesn't flash the login page).
- `pages/DashboardPage.jsx` – owns filter state. Notable details:
  - `useDebounce` on search to avoid a request per keystroke.
  - `ignore` flag in the effect cleanup → stale responses from earlier requests can't overwrite newer ones (race condition).
  - Any filter change resets to page 1; deleting the last item of the last page steps back a page.
  - `refreshKey` is a simple "refetch" trigger after create/update/delete.
- `ApplicationForm` is used for both add and edit; server field errors are mapped back onto the right inputs.

## 8. Testing strategy

| Level | Where | Needs DB? |
|-------|-------|-----------|
| Pure units (validators, error mapper, helpers) | `server/tests/unit`, `client/src/utils` | No |
| HTTP wiring without DB (404s, 401 guard, validation, headers) | `server/tests/unit/app.test.js` | No |
| API integration (real Express + MongoDB) | `server/tests/integration` | Yes (in-memory by default) |

`createApp()` is separate from `server.js` (which calls `listen`) so tests can use Supertest without opening a port.

## 9. Likely interview questions

- *How would you add refresh tokens / logout everywhere?* Short-lived access token + rotating refresh token stored httpOnly, with a server-side allowlist/denylist.
- *How would you scale search?* Text index or Atlas Search; debounce already limits request volume.
- *What if two tabs edit the same application?* Last write wins today; add a version field (`optimisticConcurrency` in Mongoose) to detect conflicts.
- *Why zod instead of only Mongoose validation?* Gives clean, per-field 400 errors before hitting the DB, plus coercion/stripping; Mongoose validation still backs it up.
- *Why PATCH not PUT?* The UI sends partial changes (e.g. just a status).
