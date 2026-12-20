# KrishiHaat Server

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `MONGODB_URL` for your MongoDB instance. `MONGODB_DB_NAME` defaults to `krishihaat`.
4. Set `BETTER_AUTH_SECRET` to a random secret of at least 32 bytes and configure `BETTER_AUTH_URL` and `FRONTEND_URL`.

Do not commit `.env`; keep credentials in local environment configuration.

If Node.js cannot resolve an Atlas `mongodb+srv` address on Windows, set the optional
`MONGODB_DNS_SERVER` to an IPv4 or IPv6 DNS server configured on the machine.

Run the server with `npm start`, or use `npm run dev` during development.

Generate a Better Auth secret with:

```powershell
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

Better Auth handles email/password registration, sign-in, and session cookies under `/api/auth`.
The JWT plugin exposes `/api/auth/token` for signed access tokens and `/api/auth/jwks`
for public-key verification. Protected API requests use the JWT from `/api/auth/token`
as a Bearer token; the server verifies it with Better Auth and checks that its session
is still active.

`GET /api/users/me` returns the authenticated user's safe profile fields. Send the
Better Auth JWT in the `Authorization: Bearer <token>` header.

The public crop catalog is available at `GET /api/crops`, with optional `category`
and `q` query filters. `GET /api/crops/:cropId` returns a crop by its MongoDB ObjectId.

Open harvest batches are listed at `GET /api/batches`; optional filters are `q`,
`category`, and `district`. Pagination uses `page` and `limit` (default 1 and 6),
and sorting accepts `harvest-asc`, `harvest-desc`, `price-asc`, or `price-desc`.
Use `GET /api/batches/:batchId` to retrieve a batch by its MongoDB ObjectId.

Authenticated users can create an order with `POST /api/orders`, and read their own
orders with `GET /api/orders` or `GET /api/orders/:orderId`. The create request body
requires `batchId`, `quantityKg`, `buyerName`, `phone`, and `deliveryAddress`; `note`
is optional. Stock reservation and order creation run in one MongoDB transaction.
New orders start as `pending_payment`; payment processing is handled separately.

To enable SSLCommerz, set `SSLCOMMERZ_MODE` (`sandbox` or `live`),
`SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, and
`SSLCOMMERZ_BACKEND_URL` in the local `.env`. Use a public callback URL (for local
sandbox testing, expose the backend through a secure tunnel). Credentials are not
required for the server to start, but the payment endpoint returns `503` until these
settings are present.

Authenticated users start checkout with `POST /api/payments/initiate` and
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
access. `GET` and `POST /api/operator/batches` list and create batches; `GET`, `PATCH`,
and `DELETE /api/operator/batches/:batchId` retrieve, update, and delete a batch owned
by the signed-in operator. Creation requires `title`, `cropName`, `category`, `district`,
`harvestDate` (`YYYY-MM-DD`), `pricePerKg`, `availableKg`, and `description`.

New batches start as unpublished `draft`s. Allowed status transitions are
`draft -> open`, `open -> paused|ready`, `paused -> open`, `ready -> dispatched`, and
`dispatched -> delivered`; only `open` batches appear in the public catalog. Only drafts
can be deleted, and inventory quantities cannot be edited after creation through this
API, so existing order reservations are not overwritten.
