# 🚀 Opgrad

An open-source project management tool built with **Next.js 16** — smarter project management with a better user experience.

## ✨ Features

- **Project Management** — Create, organize, and collaborate on projects
- **Issue Tracking** — Epics, Stories, Tasks, Bugs, Sub-tasks
- **Sprints & Boards** — Agile workflow with Kanban and Scrum boards
- **User Roles** — Admin, Member, Guest permissions
- **Real-time Updates** — Powered by Next.js App Router
- **Dark Mode** — Built-in theme support via Tailwind CSS
- **Type-Safe** — Full TypeScript + Zod validation
- **Docker Support** — One-command setup with PostgreSQL

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | [Next.js 16](https://nextjs.org/) (App Router) |
| Language | TypeScript (strict mode) |
| Database | [PostgreSQL](https://www.postgresql.org/) |
| ORM | [Prisma 7](https://www.prisma.io/) |
| Styling | [Tailwind CSS 4](https://tailwindcss.com/) |
| Forms | [React Hook Form](https://react-hook-form.com/) + [Zod](https://zod.dev/) |
| Testing | [Playwright](https://playwright.dev/) |
| Charts | [Recharts](https://recharts.org/) |

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- PostgreSQL 17+ (or use Docker)

### Option 1: Docker (Recommended)

```bash
# Start PostgreSQL via Docker
docker compose up -d

# Initialize the database
npx prisma db push
npx prisma db seed

# Start the dev server
npm run dev
```

### Option 2: Local PostgreSQL

```bash
# Set up your database connection
cp .env.example .env
# Edit .env with your PostgreSQL credentials

# Initialize the database
npx prisma db push
npx prisma db seed

# Start the dev server
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000)

### Demo Data

`prisma/seed.ts` creates fixture projects and users for local development
and the end-to-end test suite. To try the app yourself, register a new
account at `/register` — no shared credentials are published.

## 📁 Project Structure

```
opgrad/
├── prisma/
│   ├── schema.prisma       # Database schema
│   └── seed.ts             # Demo data
├── src/
│   ├── app/                # Next.js App Router
│   │   ├── (marketing)/    # Landing page
│   │   ├── (app)/          # Dashboard, projects, issues, account pages
│   │   ├── api/            # Route handlers (REST)
│   │   ├── globals.css     # Tailwind + CSS variables
│   │   └── layout.tsx      # Root layout
│   ├── components/         # UI and feature components
│   ├── lib/                # auth, password, project permissions, utils
│   ├── types/              # Shared types + Zod schemas
│   └── generated/          # Generated Prisma client
├── tests/                  # Playwright e2e tests
├── docker-compose.yml      # Docker services
├── Dockerfile              # Production build
└── package.json
```

## 📋 Available Scripts

| Script | Command | Description |
|--------|---------|-------------|
| `npm run dev` | `next dev` | Start dev server |
| `npm run build` | `next build` | Production build |
| `npm run start` | `next start` | Start production server |
| `npm run lint` | `eslint .` | ESLint check |
| `npm run db:push` | `prisma db push` | Push schema to DB |
| `npm run db:init` | `prisma db push && seed` | Push schema + seed demo data |
| `npm run db:seed` | `tsx prisma/seed.ts` | Seed demo data |
| `npm run db:studio` | `prisma studio` | DB GUI |
| `npm test` | `playwright test` | Run e2e tests |

## 🧪 Running Tests

```bash
# Run all tests
npx playwright test

# Interactive test UI
npx playwright test --ui

# Headed mode (visible browser)
npx playwright test --headed
```

## 📌 Roadmap

- [x] Database schema design
- [x] Project CRUD API
- [x] Issue tracking system
- [x] Sprint management
- [x] Board (Kanban) view
- [x] Authentication (email + password, DB-backed sessions)
- [x] Authorization (roles, project permissions)
- [ ] Real-time collaboration
- [ ] Notifications
- [ ] File attachments
- [ ] Custom workflows
- [ ] REST API documentation
- [x] Mobile responsive improvements
- [ ] CI/CD pipeline

## 🤝 Contributing

We welcome contributions! Here's how to get started:

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feat/amazing-feature`)
3. **Commit** your changes (`git commit -m 'feat: add amazing feature'`)
4. **Push** to the branch (`git push origin feat/amazing-feature`)
5. **Open** a Pull Request

### Commit Convention

We use [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` — New feature
- `fix:` — Bug fix
- `docs:` — Documentation changes
- `chore:` — Maintenance tasks
- `refactor:` — Code refactoring
- `test:` — Test updates

## 📄 License

[AGPL-3.0](LICENSE) — Open source and free forever.

---

Built with ❤️ by the Opgrad community
