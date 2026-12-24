# Florva V3 — Botanical Plant Care & Gardening Platform

Florva V3 is a clean, modular full-stack rebuild of Florva with a **TypeScript Express + Mongoose backend** and a **React + Vite + Tailwind CSS frontend**. It preserves every working feature, business rule, security guard, and responsive UI from V2 while organizing the codebase so it is easy to read, debug, maintain, and explain.

---

## 1. Project Overview

Florva connects plant enthusiasts, verified gardeners/nurseries, and platform administrators in one responsive web application:

- **Customers** can browse in-stock plants and gardening services, manage a persistent shopping cart, place orders with atomic stock verification, track deliveries, leave verified product reviews, book gardening services, and manage personal plant care & watering schedules.
- **Gardeners** can apply with shop details and a PDF verification document, manage their own product catalog (with automatic `100×100 px`, `<= 100 KB` thumbnail processing), process shop orders step by step, publish gardening services, manage service bookings, reply to customer reviews, and view real MongoDB sales analytics.
- **Administrators** can monitor users, products, categories, orders, and service bookings; securely inspect gardener verification PDFs and approve or reject applications; moderate reviews with an audit log; and track platform analytics.

---

## 2. Key Features

- Public homepage, product catalog, product detail pages, gardening service catalog, service detail pages, and About page.
- JWT authentication with persistent login sessions, role-based access control (`customer`, `gardener`, `admin`), and account suspension checks.
- Gardener shop verification workflow with private PDF storage (outside public `/uploads`).
- Product CRUD with Sharp image validation, resizing (`100×100 px`), compression (`<= 100 KB`), and automatic orphan image cleanup.
- Shopping cart (guest & per-user `localStorage`) with stock-clamped quantities and shipping calculation (free shipping >= ৳2,500; otherwise ৳80).
- Atomic order placement with ReplicaSet transaction support / standalone compensating rollback, sequential order status progression (`pending → confirmed → completed → delivered`), cancellation with idempotent stock restoration, and paid order refunds.
- Verified product reviews (only for delivered orders, duplicate-protected), one permanent official gardener reply per review, and admin moderation audit logs.
- Gardening services CRUD, service booking lifecycle (`pending → confirmed/rejected → completed`, customer cancel while pending).
- Personal plant collection CRUD with photo uploads, indoor/outdoor/custom locations, watering schedule view, and one-click watering log updates.
- Real MongoDB aggregation analytics for Customer, Gardener (`daily`, `weekly`, `monthly`, `yearly`), and Admin dashboards.
- Responsive desktop, tablet, and mobile layouts with light/dark theme toggle using Florva's color palette (`#174D32`, `#A8C5A0`, `#F8FAF6`, `#1F2937`).

---

## 3. Technologies Used

- **Backend:** Node.js, TypeScript, Express 4, Mongoose 8, MongoDB, JWT (`jsonwebtoken`), `bcryptjs`, `multer`, `sharp`, `helmet`, `cors`, `morgan`, `dotenv`, `tsx`
- **Frontend:** React 18, Vite 5 (with source maps), React Router DOM 6, Tailwind CSS 3, `lucide-react`, `clsx`
- **Database:** Local MongoDB Community Server (reuses existing `florva` database)

---

## 4. Folder Structure

```text
V3/
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── src/
│       ├── components/
│       │   ├── cards/           # ProductCard, ProductImage
│       │   ├── common/          # Badge, Button, Card, Input, ProtectedRoute, StarRating, Toast, AnalyticsCharts
│       │   └── navigation/      # Navbar, Footer, UserProfileMenu, DashboardSidebar
│       ├── context/             # AuthContext, CartContext
│       ├── features/
│       │   ├── admin/           # GardenerApplicationsPanel
│       │   ├── bookings/        # BookingManagementTable
│       │   ├── gardener/        # GardenerProductManager, ProductFormModal, GardenerServiceManager, GardenerAnalyticsPanel
│       │   ├── orders/          # OrderOversightTable
│       │   └── reviews/         # ReviewManagementPanel
│       ├── layouts/             # PublicLayout, DashboardLayout, AdaptiveStoreLayout
│       ├── pages/
│       │   ├── admin/           # AdminDashboardPage
│       │   ├── auth/            # LoginPage, RegisterPage, GardenerRegisterPage
│       │   ├── customer/        # CustomerDashboardPage, CheckoutPage, CustomerOrdersPage, CustomerBookingsPage, MyPlantsPage, PlantDetailPage, ProfilePage
│       │   ├── gardener/        # GardenerDashboardPage
│       │   └── public/          # HomePage, AboutPage, ProductListPage, ProductDetailPage, ServiceListPage, ServiceDetailPage, CartPage, NotFoundPage
│       ├── services/            # apiClient + domain API services (no scattered fetch calls)
│       ├── utils/               # roleNavigation
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   ├── .env                     # Local only (gitignored)
│   ├── uploads/                 # Public uploaded images (binaries gitignored; .gitkeep tracked)
│   │   ├── products/
│   │   ├── services/
│   │   ├── plants/
│   │   └── shops/
│   ├── private_uploads/         # Private verification PDFs (gitignored, never served statically)
│   └── src/
│       ├── app.ts
│       ├── server.ts
│       ├── config/
│       │   ├── database.ts
│       │   └── environment.ts
│       ├── middlewares/
│       │   ├── auth.middleware.ts
│       │   ├── role.middleware.ts
│       │   ├── error.middleware.ts
│       │   └── upload.middleware.ts
│       ├── modules/
│       │   ├── analytics/
│       │   ├── auth/
│       │   ├── gardener/
│       │   ├── gardening-service/
│       │   ├── order/
│       │   ├── plant/
│       │   ├── product/
│       │   ├── review/
│       │   ├── service-booking/
│       │   └── user/
│       ├── routes/
│       │   └── index.ts
│       ├── types/
│       │   └── express.d.ts
│       └── utils/
│           ├── appError.ts
│           └── escapeRegex.ts
├── .gitignore
├── package.json
├── PROJECT_STATUS.md
└── README.md
```

---

## 5. Backend Architecture

Each backend domain inside `backend/src/modules/<module>/` follows a consistent separation of responsibilities:

- `*.interface.ts` — TypeScript interfaces, types, and payload contracts.
- `*.model.ts` — Mongoose schema, validation rules, indexes, and model export.
- `*.service.ts` — Database queries and business logic.
- `*.controller.ts` — HTTP request extraction and JSON response formatting.
- `*.route.ts` — Express endpoints and auth/role/upload middleware.

All API routes are mounted cleanly in `backend/src/routes/index.ts` under `/api`.

---

## 6. Frontend Architecture

- All HTTP calls live inside `frontend/src/services/` (`apiClient.js` plus one service file per domain such as `productService.js`, `orderService.js`, `reviewService.js`, `plantService.js`).
- Pages are grouped by role/area (`public/`, `auth/`, `customer/`, `gardener/`, `admin/`) with clear filenames that map straight to what you see in the browser.
- Complex multi-tab widgets live in `frontend/src/features/` (for example, `GardenerProductManager.jsx` and its extracted `ProductFormModal.jsx`).
- Vite development and production builds keep source maps enabled (`build.sourcemap: true`) for easy browser DevTools debugging.

---

## 7. Local MongoDB & Compass Setup

1. Ensure **MongoDB Community Server** is installed and running locally on port `27017`.
2. Open **MongoDB Compass** and connect to:
   ```text
   mongodb://127.0.0.1:27017/
   ```
3. Florva V3 reuses the existing **`florva`** database and preserves all existing collections:
   - `users`
   - `products`
   - `orders`
   - `reviews`
   - `gardeningservices`
   - `servicebookings`
   - `plants`
4. The application works normally even when Compass is closed, as long as the MongoDB service is running.

---

## 8. Environment Variable Setup

Copy `backend/.env.example` to `backend/.env`:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=mongodb://127.0.0.1:27017/florva
JWT_SECRET=replace_with_a_strong_random_secret
JWT_EXPIRE=7d
CLIENT_URL=http://localhost:5173
```

Notes:
- Required variables (`DATABASE_URL`, `JWT_SECRET`) are validated at startup in `backend/src/config/environment.ts`.
- Never commit `backend/.env` or expose backend secrets in the frontend.
- `frontend/.env.example` defines `VITE_API_URL=http://localhost:5000` (in dev, Vite proxies `/api` and `/uploads` directly to `http://127.0.0.1:5000`).

---

## 9. Installation & Running Locally

### Install Dependencies

From the `V3/` root folder:

```bash
npm run install:all
```

Or separately:

```bash
cd backend && npm install
cd ../frontend && npm install
```

### Start the Backend (Development)

```bash
cd backend
npm run dev
```

Or from the root:

```bash
npm run dev:backend
```

Backend runs at `http://localhost:5000` (health check: `http://localhost:5000/api/health`).

### Start the Frontend (Development)

In a second terminal:

```bash
cd frontend
npm run dev
```

Or from the root:

```bash
npm run dev:frontend
```

Frontend runs at `http://localhost:5173`.

---

## 10. Building for Production

### Build Backend (TypeScript → JavaScript in `backend/dist/`)

```bash
cd backend
npm run build
npm start
```

Type check without emitting files:

```bash
cd backend
npm run typecheck
```

### Build Frontend (Vite → `frontend/dist/`)

```bash
cd frontend
npm run build
npm run preview
```

### Build Both from Root

```bash
npm run build
```

---

## 11. API Endpoint Organization

| Base Path | Purpose |
| --- | --- |
| `GET /api/health` | Server uptime and live MongoDB connection status |
| `/api/auth` | Customer registration, gardener application (`multipart/form-data`), login, `/me`, profile update |
| `/api/products` | Public product catalog (`/catalog`, `/catalog/:id`) & gardener CRUD + status toggle |
| `/api/orders` | Customer checkout & order history, admin/gardener monitoring, cancel/refund/status transitions |
| `/api/reviews` | Public product reviews, customer eligibility/CRUD, gardener replies, admin moderation |
| `/api/services` | Public gardening services catalog & gardener CRUD + availability toggle |
| `/api/bookings` | Customer booking creation/cancel, gardener confirm/reject/complete, admin overview |
| `/api/plants` | Customer personal plant collection CRUD, watering log, admin read-only list |
| `/api/dashboard` | Role-scoped overview & real MongoDB analytics for customer, gardener, and admin |
| `/api/admin` | Admin gardener application listing, private PDF viewing, and approve/reject decisions |

---

## 12. Authentication & Role Overview

- Passwords are hashed automatically via `bcryptjs` in `user.model.ts`.
- Login issues a signed JWT valid for `JWT_EXPIRE` (default `7d`).
- Protected routes require `Authorization: Bearer <token>`.
- `role.middleware.ts` enforces role authorization and blocks `pending` or `rejected` gardeners from accessing shop management routes.
- Ownership checks in services ensure gardeners only edit/delete their own products, services, orders, and bookings, and customers only access their own orders, bookings, reviews, and plants.

---

## 13. Image & PDF Upload Handling

- **Product images:** Validated by Sharp magic bytes (`jpeg`, `png`, `webp`), cropped/resized to exactly `100×100 px`, compressed to `<= 100 KB`, stored in `backend/uploads/products/`.
- **Service, plant, and shop images:** Validated by Sharp, capped at `1200 px` max dimension and `<= 2 MB`, stored in `backend/uploads/{services,plants,shops}/`.
- **Gardener verification PDFs:** Validated via `%PDF-` magic header and stored in `backend/private_uploads/verifications/`. They are **never** served statically and can only be streamed via the admin-authenticated endpoint `GET /api/admin/gardener-applications/:id/document`.

---

## 14. Verifying Database Collections in Compass

After starting the backend:

1. Connect MongoDB Compass to `mongodb://127.0.0.1:27017/`.
2. Open the `florva` database.
3. Confirm existing collections (`users`, `products`, `orders`, `reviews`, `gardeningservices`, `servicebookings`, `plants`) contain your original documents intact.
4. Any new plant, product, order, review, or booking created in V3 appears live in the same collections.

---

## 15. Testing Instructions

1. Build both apps: `npm run build` from `V3/`.
2. Check backend health: open `http://localhost:5000/api/health` and confirm `"isConnected": true` and `"name": "florva"`.
3. Open `http://localhost:5173` and verify:
   - Homepage loads live products and gardening services with working images.
   - Product search, category filters, and sorting work on `/products`.
   - Service catalog and detail pages work on `/services`.
   - Cart updates and subtotal/shipping calculations work on `/cart`.
   - Login, Customer dashboard, Plant care schedule, Orders, Bookings, Gardener dashboard, and Admin dashboard enforce their respective permissions.
   - Refreshing any route directly works cleanly.
   - Light/dark theme toggle and mobile navigation drawer work cleanly.

---

## 16. GitHub Repository

Target repository:

`https://github.com/Rifat-Bin-Alam/Florva-An-AI-Powered-Gardening-and-Plant-Care-Platform`

Local V3 is kept completely separate from V2 (`D:\IUBAT\Practicum\Project\V2`). Environment secrets (`.env`), `node_modules/`, `dist/`, uploaded binaries, `private_uploads/`, and `template.zip` are excluded by `.gitignore`.
