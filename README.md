# Ledgerline — Service Booking & GST Invoices

A full-stack booking app: pick a service and a time slot, store the booking in MongoDB, and print a GST tax invoice whose totals are calculated **only on the server**.

- **Frontend:** React (Next.js App Router) + SWR + Tailwind
- **API:** Express 5 + Zod validation (`server/`)
- **Database:** MongoDB (official driver)
- **Tests:** Vitest + Supertest

## How the pieces fit

```
app/            React pages (catalog, service + booking form, bookings, invoice, login/register)
components/     UI components
server/         Express API — app.ts builds the app; index.ts runs it standalone
  routes/       services.ts, bookings.ts
  auth.ts       register/login/logout, sessions, requireAuth
  pricing.ts    GST calculation (integer paise, CGST/SGST vs IGST)
  validation.ts Zod schemas for every body and query
  errors.ts     404 + error handler → { error: { code, message, details? } }
  seed-data.ts  sample services
shared/         State codes, seller details, time slots, amount-in-words
app/api/[...path]/route.ts  forwards /api/* to the Express app (same origin as the UI)
tests/          pricing.test.ts (unit), api.test.ts (integration)
```

The Express app is a normal `express()` instance. In development and on Vercel it is mounted under Next.js at `/api/*`, so the UI and API share an origin and cookies. It can also run on its own with `pnpm api` (port 4000).

### The server never trusts the browser's price

`POST /api/bookings` accepts only `serviceId`, `date`, `slot`, `quantity`, `customer`, and `notes`. The schema is strict, so a body containing `pricePaise` or `total` is **rejected with 400**. The server loads the service from MongoDB, calculates tax with `calculateInvoice()`, and stores that result with the booking. The invoice page shows only the stored figures.

Money is stored as integer **paise**, so the app avoids floating-point rounding errors. GST is split by **place of supply**. The seller is registered in Karnataka (state code `29`):

| Customer state      | Tax charged                         |
| ------------------- | ----------------------------------- |
| Karnataka (`29`)    | CGST (rate ÷ 2) + SGST (rate ÷ 2)   |
| Any other state     | IGST (full rate)                    |

Each half is rounded to the nearest paisa. Invoice numbers are sequential per Indian financial year (`LL/2026-27/00001`) and use an atomic counter.

### Accounts and privacy

Passwords are hashed with bcrypt (cost 12). Sessions use a random token in an `HttpOnly; Secure; SameSite=None` cookie. Only a SHA-256 hash of the token is stored, and a TTL index expires sessions after 7 days. Every booking query filters by `userId` from the session. Another user's booking returns **404**, not 403, so the API does not reveal that the booking exists. Auth routes are rate-limited to 20 requests per 15 minutes.

A unique index on `(serviceId, date, slot)` for confirmed bookings prevents double-booking, even when two requests arrive at the same moment.

## Setup

Requirements: Node 20+, pnpm, and a MongoDB database (Atlas or local).

```bash
pnpm install
# .env.development.local
MONGODB_URI="mongodb+srv://user:pass@cluster.example.mongodb.net"
MONGODB_DB="service_booking"      # optional, this is the default

pnpm seed      # creates indexes and inserts 10 sample services (idempotent)
pnpm dev       # UI + API on http://localhost:3000
pnpm api       # optional: Express API alone on http://localhost:4000
pnpm test      # unit tests; API tests also run when MONGODB_URI is set
pnpm typecheck
```

The API integration tests use a separate `service_booking_test` database and drop their collections afterward.

**Deploy:** push to GitHub, import the project in Vercel, and add `MONGODB_URI` to the project's environment variables. The services seed automatically on first connection.

## API routes

All responses are JSON. Success responses use `{ data, pagination? }`. Error responses use `{ error: { code, message, details? } }`.

| Method | Path | Auth | Description |
| ------ | ---- | ---- | ----------- |
| GET  | `/api/health` | — | Liveness check |
| POST | `/api/auth/register` | — | `{ name, email, password }` → creates the account and signs the user in |
| POST | `/api/auth/login` | — | `{ email, password }` |
| POST | `/api/auth/logout` | — | Deletes the session and clears the cookie |
| GET  | `/api/auth/me` | — | Current user or `null` |
| GET  | `/api/services?page&limit&category` | — | Paginated catalog (`limit` 1–50, default 10) |
| GET  | `/api/services/:id` | — | One service |
| GET  | `/api/services/:id/availability?date=YYYY-MM-DD` | — | Slots, each with `available` and `reason` (`past` / `booked`) |
| GET  | `/api/services/:id/quote?quantity&stateCode` | — | Server-calculated price preview |
| GET  | `/api/bookings?page&limit` | ✓ | The signed-in user's bookings, newest first |
| POST | `/api/bookings` | ✓ | Creates a booking; the server calculates the price and assigns an invoice number |
| GET  | `/api/bookings/:id` | ✓ | One booking and its invoice (owner only) |
| POST | `/api/bookings/:id/cancel` | ✓ | Cancels a future booking (owner only) |

### Error codes

| HTTP | Code | When |
| ---- | ---- | ---- |
| 400 | `VALIDATION_ERROR` | A body or query fails its schema, including unknown fields such as a client-sent price. `details` lists `{ path, message }` |
| 400 | `INVALID_ID` | The id in the path is not a valid ObjectId |
| 400 | `INVALID_JSON` | The request body cannot be parsed as JSON |
| 401 | `UNAUTHENTICATED` | A protected route is called without a valid session |
| 401 | `INVALID_CREDENTIALS` | The email or password is wrong. The response is the same for unknown emails |
| 404 | `SERVICE_NOT_FOUND` | The service does not exist or is inactive |
| 404 | `BOOKING_NOT_FOUND` | The booking does not exist or belongs to another user |
| 404 | `ROUTE_NOT_FOUND` | No route matches the method and path |
| 409 | `EMAIL_TAKEN` | Registration uses an email that already has an account |
| 409 | `SLOT_TAKEN` | Another user already has a confirmed booking for that service, date, and slot |
| 409 | `ALREADY_CANCELLED` | The booking is already cancelled |
| 413 | `PAYLOAD_TOO_LARGE` | The body exceeds 20 KB |
| 422 | `SLOT_IN_PAST` | The chosen time has passed in India Standard Time |
| 422 | `DATE_TOO_FAR` | The date is more than 60 days ahead |
| 422 | `BOOKING_STARTED` | A user tries to cancel a booking whose time has passed |
| 429 | `RATE_LIMITED` | Too many auth attempts |
| 500 | `INTERNAL_ERROR` | Unexpected failure. Details are logged on the server, not returned to the client |

## Hand-checked invoice

**Deep Home Cleaning**, ₹2,499.00 per visit, GST 18% (SAC 998533), quantity 2. The customer is in Karnataka (`29`), so CGST and SGST apply.

| Line | Working | Amount |
| ---- | ------- | ------ |
| Taxable value | 2,499.00 × 2 | ₹4,998.00 |
| CGST @ 9% | 4,998.00 × 0.09 = 449.82 | ₹449.82 |
| SGST @ 9% | 4,998.00 × 0.09 = 449.82 | ₹449.82 |
| **Total** | 4,998.00 + 449.82 + 449.82 | **₹5,897.64** |

In words: *Rupees Five Thousand Eight Hundred Ninety Seven and Sixty Four Paise Only.*

For the same order shipped to Maharashtra (`27`), IGST is 18% = ₹899.64, and the total is still ₹5,897.64.

`tests/pricing.test.ts` checks these figures exactly, and `tests/api.test.ts` checks that a real `POST /api/bookings` stores them in MongoDB.
