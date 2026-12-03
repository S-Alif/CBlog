# StoryBlogs

A platform for bloggers and storytellers. Write blogs for free, publish serialized stories, and discover great content.

## Tech Stack

- **Framework:** Next.js 16 (App Router)
- **Styling:** Tailwind CSS v4 + Radix UI primitives
- **Database:** MongoDB + Mongoose
- **Auth:** Custom (email/password, Argon2id)
- **Payments:** Stripe
- **Email:** Nodemailer + SMTP
- **Hosting:** Hostinger VPS (Nginx + PM2)

## Getting Started

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy environment variables:
   ```bash
   cp .env.example .env.local
   ```
4. Seed onboarding & test accounts (development only):
   ```bash
   npm run seed -- --reset
   ```
   To upsert without wiping existing data:
   ```bash
   npm run seed
   ```
5. Start the development server:
   ```bash
   npm run dev
   ```

## Stripe Webhooks (Local Development)

Run the Stripe CLI listener in a second terminal while `npm run dev` is running:

```bash
npm run stripe:listen
```

Or run the raw command directly:

```bash
stripe listen --events checkout.session.completed,customer.subscription.updated,customer.subscription.deleted,invoice.payment_failed --forward-to localhost:3000/api/stripe/webhook
```

First-time setup checklist:
1. Authenticate once with Stripe CLI:
   ```bash
   stripe login
   ```
2. Start forwarding webhooks with `npm run stripe:listen` and copy the printed signing secret (`whsec_...`).
3. Put that secret in `.env.local`:
   ```env
   STRIPE_WEBHOOK_SECRET=whsec_your_secret_here
   ```
4. Restart `npm run dev` so Next.js picks up the updated `.env.local` secret.
5. (Optional) Send a synthetic test event:
   ```bash
   stripe trigger checkout.session.completed
   ```

> **Note:** Returning to `/purchase/success` or `/subscribe/success` also verifies `session_id` directly with Stripe as a fallback if the local webhook listener is stopped.

## Project Structure

```
├── app/                    # Next.js App Router pages and layouts
│   ├── (auth)/             # Auth pages (login, register, etc.)
│   ├── (main)/             # Public-facing pages (home, blog, stories)
│   ├── (admin)/            # Admin/moderator dashboard pages
│   ├── layout.jsx          # Root layout
│   ├── page.jsx            # Homepage
│   └── globals.css         # Global styles and design tokens
├── components/             # Reusable React components
│   ├── ui/                 # Base UI primitives (buttons, inputs, etc.)
│   └── layout/             # Layout components (header, footer, sidebar)
├── lib/                    # Shared utilities and business logic
│   ├── auth/               # Authentication utilities
│   ├── db/                 # Database connection and models
│   └── utils/              # General utility functions
├── public/                 # Static assets
│   └── images/             # Platform images and icons
└── GEMINI.md               # AI coding rules for this project
```

## Environment Variables

See `.env.example` for the full list of required environment variables.
