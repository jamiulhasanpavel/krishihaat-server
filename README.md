# KrishiHaat Server

## KrishiHaat API

The backend implements the KrishiHaat assignment using Express, MongoDB, Better Auth, SSLCommerz, and Gemini.

Key API groups:

- Public: `/api/crops`, `/api/batches`
- Buyer: `/api/orders`, `/api/payments`, `/api/ai/chat`
- Operator: `/api/operator/batches`, `/api/operator/orders`, `/api/operator/stats`
- Admin: `/api/admin/overview`, `/api/admin/users`, `/api/admin/batches`, `/api/admin/payments`, `/api/admin/crops`

Protected requests require `Authorization: Bearer <JWT>`. Batch searches support `search`, `category`, `district`, `sort`, `page`, and `limit`. The stock is reduced atomically only after successful SSLCommerz validation. If stock is no longer available during settlement, the order becomes `cancelled` with `refund_pending`.

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `MONGODB_URL` for your MongoDB instance. `MONGODB_DB_NAME` defaults to `krishihaat`.
4. Set `BETTER_AUTH_SECRET` to a random secret of at least 32 bytes and configure `BETTER_AUTH_URL` and `FRONTEND_URL`.
To enable Google sign-in, create a Google OAuth client with JavaScript origin
`http://localhost:3000` and redirect URI
`http://localhost:5000/api/auth/callback/google`. Set `GOOGLE_CLIENT_ID` and
`GOOGLE_CLIENT_SECRET` together in the backend environment, then set
`NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED=true` in the client environment. Restart both
servers after configuring the credentials.

Do not commit `.env`; keep credentials in local environment configuration.

Password recovery uses Better Auth's one-time, one-hour reset tokens. Configure
`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM`
in `.env` to send reset emails. The frontend provides `/forgot-password` and
`/reset-password`; reset links return to the frontend origin configured by
`FRONTEND_URL`. Password reset revokes the user's existing sessions.

If Node.js cannot resolve an Atlas `mongodb+srv` address on Windows, set the optional
`MONGODB_DNS_SERVER` to an IPv4 or IPv6 DNS server configured on the machine.

Run the server with `npm start`, or use `npm run dev` during development.

Generate a Better Auth secret with:

```powershell
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

For clearly labeled sample harvest cards, run
`npm run seed:demo-batches -- --confirm-remote-write`. The seeder only inserts
missing sample records and leaves existing sample records unchanged.

Better Auth handles email/password registration, sign-in, and session cookies under `/api/auth`.
The JWT plugin exposes `/api/auth/token` for signed access tokens and `/api/auth/jwks`
for public-key verification. Protected API requests use the JWT from `/api/auth/token`
as a Bearer token; the server verifies it with Better Auth and checks that its session
is still active.

`GET /api/users/me` returns the authenticated user's safe profile fields, including
the phone number and district supplied during registration. Send the Better Auth JWT
in the `Authorization: Bearer <token>` header.

The public crop catalog is available at `GET /api/crops`, with optional `category`
and `q` query filters. `GET /api/crops/:cropId` returns a crop by its MongoDB ObjectId.

Open harvest batches are listed at `GET /api/batches`; optional filters are `q`,
`category`, and `district`. Pagination uses `page` and `limit` (default 1 and 6),
and sorting accepts `harvest-asc`, `harvest-desc`, `price-asc`, or `price-desc`.
Use `GET /api/batches/:batchId` to retrieve a batch by its MongoDB ObjectId.

Authenticated users can create an order with `POST /api/orders`, and read their own
orders with `GET /api/orders` or `GET /api/orders/:orderId`. The create request body
requires `batchId`, `quantityKg`, `buyerName`, `phone`, and `deliveryAddress`; `note`
is optional. Buyer order responses include the current batch fulfillment status. Stock
reservation and order creation run in one MongoDB transaction.
New orders start as `pending_payment`; payment processing is handled separately.

To enable SSLCommerz, set `SSLCOMMERZ_MODE` (`sandbox` or `live`),
`SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, and
`SSLCOMMERZ_BACKEND_URL` in the local `.env`. Use a public callback URL (for local
sandbox testing, expose the backend through a secure tunnel). Credentials are not
required for the server to start, but the payment endpoint returns `503` until these
settings are present.

Authenticated users can check gateway availability with `GET /api/payments/readiness`
and read their own payment attempts with `GET /api/payments`. The checkout checks
readiness before creating an order, so missing gateway configuration does not reserve
batch stock. They start checkout with `POST /api/payments/initiate` and
`{ "orderId": "...", "customerCity": "...", "customerPostcode": "1234" }`.
SSLCommerz callbacks and IPN notifications are verified server-to-server before
payment or order status changes. Payment results redirect to the frontend
`/payment/result` route. That frontend result route is not part of this backend step;
customer city and four-digit Bangladesh postcode are supplied at payment initiation.

The authenticated `POST /api/ai/chat` endpoint accepts `{ "message": "...", "history": [] }`
and returns `{ "reply": "..." }`. Each history item has a `role` (`user` or `assistant`)
and `content`; include up to four complete, alternating turns. Configure `GEMINI_API_KEY`
and `GEMINI_MODEL` in `.env`. Requests use Gemini's stateless mode, and the backend does
not persist chat history. If Gemini is not configured, the endpoint responds with `503`.

Operator routes under `/api/operator` require an authenticated user whose server-managed
`role` is `operator`; selecting operator as `accountType` during sign-up does not grant
access. `GET /api/operator/orders` lists reservations for the operator's own batches. An
optional `batchId` query filters to one owned batch. `GET` and `POST /api/operator/batches`
list and create batches; `GET`, `PATCH`,
and `DELETE /api/operator/batches/:batchId` retrieve, update, and delete a batch owned
by the signed-in operator. Creation requires `title`, `cropName`, `category`, `district`,
`harvestDate` (`YYYY-MM-DD`), `pricePerKg`, `availableKg`, and `description`.

New batches start as unpublished `draft`s. Allowed status transitions are
`draft -> open`, `open -> paused|ready`, `paused -> open`, `ready -> dispatched`, and
`dispatched -> delivered`; only `open` batches appear in the public catalog. Only drafts
can be deleted, and inventory quantities cannot be edited after creation through this
API, so existing order reservations are not overwritten.

Administrators can retrieve live catalogue statistics and the upcoming open harvest
schedule from `GET /api/admin/overview`. This route requires a valid session JWT and a
server-managed user role of `admin`; the response does not include user, order, or payment
analytics.

Pending operator applications, including submitted phone and district details, are listed by
`GET /api/admin/operators/pending?page=1&limit=20`. An application is approved with
`PATCH /api/admin/operators/:operatorId/approve`, which sets the server-managed role to
`operator`. Both operator-management routes require an admin session.
Admins can manage the public crop catalog through `GET`, `POST`, `PATCH`, and `DELETE`
under `/api/admin/crops`; these routes require an admin session.

To insert five clearly labeled sample batches into the configured MongoDB database,
run `npm run seed:demo-batches -- --confirm-remote-write` from the server directory.
The seeder is idempotent and leaves previously seeded records unchanged. These batches
are published as `open` and can be ordered, so only run it against a database where
sample listings are appropriate.
