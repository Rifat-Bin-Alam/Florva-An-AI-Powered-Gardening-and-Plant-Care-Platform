# Florva V3 — Botanical Plant Care & Gardening Platform

Florva V3 is a clean, modular full-stack rebuild of Florva with a **TypeScript Express + Mongoose backend** and a **React + Vite + Tailwind CSS frontend**, including **Stripe Test Mode Checkout**, **Order Management**, **Gardening Service Bookings with Status Timelines**, and **PDF Invoice Generation**.

---

## 1. Key Features

- **Customer Checkout (2 payment methods only):** `Cash on Delivery (COD)` and `Online Payment (Stripe)` — bKash, Nagad, and generic Card options have been removed.
- **Stripe Test Mode Payments & Pay Now:**
  - Online Payment orders start as `Pending` / `Unpaid` and transition to `Paid` / `Confirmed` strictly after verified Stripe API or signed webhook confirmation.
  - Cancelled/failed/expired checkouts preserve the order or booking without marking it Paid and expose a **Pay Now / Retry Payment (Stripe)** button reusing the same order and invoice.
  - COD orders start as `Pending` / `Unpaid` and become `Confirmed` only when accepted by the gardener (without marking payment `Paid` until delivery).
  - Customers can cancel orders **only while `Pending`**, with a required cancellation reason (and custom explanation when selecting **Other**). Stock is restored atomically once and the original invoice is preserved for audit.
  - Service booking payment status is strictly separate from booking status (paying does NOT auto-confirm; confirming does NOT auto-mark Paid).
  - Webhook signature verification (`express.raw`) and event-level idempotency via `stripewebhookevents`.
- **Gardening Service Booking & Gardener Workflow:**
  - Persistent status workflow: `Pending Confirmation → Confirmed → In Progress → Completed` (plus separate `Rejected` and `Cancelled` statuses).
  - Chronological `statusHistory` timeline and gardener update notes visible to customers.
- **Invoice Generation & PDF Downloads:**
  - Sequential unique invoice codes (`FLV-INV-2026-000001`) backed by an atomic MongoDB `counters` collection.
  - Immutable price/item snapshots for both product orders and gardening service bookings.
  - Read-only web invoice views, clean print styling (`window.print()`), and downloadable PDFs (`pdfkit`) for customers, assigned gardeners, and admins.
- **Existing Florva Features Preserved:** Public storefront, product CRUD with `100×100 px` `<= 100 KB` Sharp thumbnails, cart, order tracking, verified reviews & replies, admin moderation & gardener verification PDFs, personal plants & watering schedule, and real MongoDB analytics.

---

## 2. Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in your real **Stripe Test Mode** keys:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=mongodb://127.0.0.1:27017/florva
JWT_SECRET=replace_with_a_strong_random_secret
JWT_EXPIRE=7d
CLIENT_URL=http://localhost:5173

# Stripe Test Mode Credentials (never commit real keys)
STRIPE_SECRET_KEY=sk_test_replace_with_your_key
STRIPE_PUBLISHABLE_KEY=pk_test_replace_with_your_key
STRIPE_WEBHOOK_SECRET=whsec_replace_with_your_secret
```

Copy `frontend/.env.example` to `frontend/.env` if needed:

```env
VITE_API_URL=http://localhost:5000
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_replace_with_your_key
```

---

## 3. Running Locally & Database Migration

```bash
# Install dependencies
npm run install:all

# Backfill existing orders/bookings & generate missing invoices (safe & idempotent)
cd backend && npm run migrate

# Start backend (development)
npm run dev:backend

# Start frontend (development)
npm run dev:frontend

# Production builds
npm run build
```

---

## 4. Local Stripe Webhook Forwarding (Stripe CLI)

1. Install the Stripe CLI and log in (`stripe login`).
2. Forward webhook events to Florva's raw-body webhook endpoint:
   ```bash
   stripe listen --forward-to http://localhost:5000/api/stripe/webhook
   ```
3. Copy the printed signing secret (`whsec_...`) into `backend/.env` as `STRIPE_WEBHOOK_SECRET` and restart the backend.
4. Trigger test checkouts from Florva's Checkout or Bookings pages using Stripe Test Mode cards (e.g., `4242 4242 4242 4242`).

---

## 5. New API Endpoints

| Endpoint | Role | Purpose |
| --- | --- | --- |
| `GET /api/payments/config` | Public | Safe Stripe config (`publishableKey`, `stripeConfigured`) |
| `POST /api/payments/orders/:orderId/checkout-session` | Customer | Create/retry Stripe Checkout Session for an unpaid order |
| `POST /api/payments/bookings/:bookingId/checkout-session` | Customer | Create/retry Stripe Checkout Session for an unpaid booking |
| `POST /api/payments/verify-session` | Customer | Verify Stripe session via Stripe API and update status/invoice |
| `POST /api/payments/cancel-session` | Customer | Keep unpaid order/booking intact after cancelling Checkout |
| `POST /api/stripe/webhook` | Stripe (raw) | Primary signature-verified, idempotent Stripe webhook endpoint |
| `POST /api/payments/webhook` | Stripe (raw) | Alias signature-verified, idempotent webhook handler |
| `PATCH /api/bookings/:id/note` | Gardener | Post customer-visible progress update note on assigned booking |
| `GET /api/invoices/my` | Customer | List customer's order & service invoices |
| `GET /api/invoices/gardener` | Gardener | List invoices for assigned service bookings |
| `GET /api/invoices/admin` | Admin | List platform invoices |
| `GET /api/invoices/by-order/:orderId` | Authorized | Fetch invoice by Order ID |
| `GET /api/invoices/by-booking/:bookingId` | Authorized | Fetch invoice by Booking ID |
| `GET /api/invoices/:id` | Authorized | View invoice by ID or `invoiceCode` |
| `GET /api/invoices/:id/pdf` | Authorized | Download generated PDF invoice |
