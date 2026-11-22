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
4. Start the development server:
   ```bash
   npm run dev
   ```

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
