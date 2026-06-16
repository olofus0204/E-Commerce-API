# E-Commerce API (Next.js + PostgreSQL + Drizzle)

Project reference: https://roadmap.sh/projects/ecommerce-api

A fullstack e-commerce API built with Next.js App Router, PostgreSQL, and Drizzle ORM.

## Features

- JWT authentication (`signup`, `login`)
- Product catalog with search and pagination
- Cart management (add, view, remove items)
- Checkout flow with Stripe integration (plus local dev fallback)
- Order history
- Admin-only product management endpoints
- Simple frontend playground for testing API flows quickly

## Tech Stack

- Next.js (App Router)
- TypeScript
- PostgreSQL
- Drizzle ORM
- JSON Web Token (`jsonwebtoken`)
- Password hashing (`bcryptjs`)
- Validation (`zod`)
- Payments (`stripe`)

## Environment Variables

Create/update `.env`:

```env
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
JWT_SECRET=change-me
JWT_EXPIRES_IN=7d
ADMIN_EMAIL=admin@example.com
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional Stripe config
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
```

## Run Locally

1. Install dependencies:
   ```bash
   npm install
   ```

2. Push Drizzle schema to database:
   ```bash
   npx drizzle-kit push
   ```

3. Start dev server:
   ```bash
   npm run dev
   ```

4. Open:
   - App UI: `http://localhost:3000`
   - Health check: `http://localhost:3000/api/health`

## API Overview

### Auth
- `POST /api/auth/signup`
- `POST /api/auth/login`

### Products
- `GET /api/products?search=&page=&limit=`
- `GET /api/products/:id`

### Cart (JWT required)
- `GET /api/cart`
- `POST /api/cart/items`
- `DELETE /api/cart/items/:productId`

### Checkout & Orders (JWT required)
- `POST /api/checkout`
- `GET /api/orders`

### Admin (JWT required, admin role)
- `GET /api/admin/products`
- `POST /api/admin/products`
- `PATCH /api/admin/products/:id`
- `DELETE /api/admin/products/:id` (archives product)

### Stripe Webhook
- `POST /api/stripe/webhook`

## Notes

- The user whose email matches `ADMIN_EMAIL` at signup is assigned the admin role.
- If Stripe is not configured, checkout runs in manual development mode and marks orders as paid.
