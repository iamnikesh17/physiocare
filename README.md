# PhysioCare: physiotherapy management system

A small clinic system for **patients, appointments and treatment plans**, with JWT auth and three roles.

- **API:** NestJS 11, Prisma 6, PostgreSQL 16, Passport-JWT, Swagger, Jest (`apps/api`)
- **Web:** Next.js 15 (App Router), TanStack Query, React Hook Form + Zod, Tailwind 4 (`apps/web`)
- npm workspaces monorepo, Postgres in Docker

## Quick start

```bash
npm install
docker compose up -d                       # Postgres on localhost:5435
cp .env.example apps/api/.env              # then set real JWT secrets
echo 'API_URL=http://localhost:3001/api/v1' > apps/web/.env.local

cd apps/api
npx prisma migrate dev                     # create tables
npm run seed                               # demo users + data
cd ../..

npm run dev:api                            # http://localhost:3001/api/v1  (docs: /api/docs)
npm run dev:web                            # http://localhost:3000
```

Seeded accounts (password `Password123!`):

| Email | Role |
|---|---|
| admin@physio.local | Admin |
| therapist@physio.local | Therapist (has a demo patient with an active plan) |
| therapist2@physio.local | Therapist |
| reception@physio.local | Receptionist |

## Deployment

See [DEPLOY.md](DEPLOY.md): Neon (Postgres) + Render (API) + Vercel (web).

## Tests

```bash
npm test                 # API unit tests: rules, services, guards (no DB)
npm run test:e2e         # API e2e tests against the physio_test database
```

E2E needs `apps/api/.env.test` (same as `.env` but `DATABASE_URL` points at `physio_test`) and the database itself:
`docker exec physio-postgres psql -U physio -c "CREATE DATABASE physio_test;"`. The e2e script resets that database on each run.

## Architecture

```
apps/api/src
├─ config/            env validation (fails fast at boot)
├─ prisma/            PrismaService (global module)
├─ common/            @Public/@Roles/@CurrentUser, JwtAuthGuard + RolesGuard (global), Prisma→HTTP error filter, pagination
└─ modules/<domain>/  controller → service → Prisma, DTOs with class-validator
                      pure domain rules in *.rules.ts (e.g. overlap, status transitions)

apps/web/src
├─ app/(auth)/login, app/(dashboard)/...   pages
├─ app/api/auth/*     login/logout: set/clear httpOnly cookies
├─ app/api/proxy/*    BFF proxy: adds the access token, refreshes on 401
├─ features/<domain>/ API hooks (TanStack Query) + domain components/forms
├─ components/ui      shared primitives
└─ lib/               api client, types, formatting
```

**Auth flow:** the browser never sees a JWT. `/api/auth/login` stores the access token (15 min) and refresh token (7 days) in httpOnly cookies. Every API call goes through `/api/proxy/...`, which attaches the bearer token and transparently refreshes it. `middleware.ts` redirects to `/login` when there's no session. The API checks the user on each request, so deactivating someone takes effect immediately.

### Business rules

- An appointment can't overlap another non-cancelled appointment for the **same therapist or the same patient** (back-to-back is fine). The check and insert run in a serializable transaction, so concurrent double bookings get a 409.
- Appointment status: `SCHEDULED → COMPLETED | CANCELLED | NO_SHOW`; the last three are final.
- When a therapist completes an appointment they can attach a session note, which is added to the patient's active plan with that therapist.
- One `ACTIVE` treatment plan per patient per therapist. Closing a plan (completed/discontinued) stamps the end date, and a closed plan is read-only.

### Permissions

| | Admin | Therapist | Receptionist |
|---|---|---|---|
| Staff accounts | manage | – | – |
| Patients | full | read; edit medical history only | create/edit (not medical history) |
| Delete patient | ✓ | – | – |
| Appointments | full | own schedule; change status, add notes | book/edit/cancel; no clinical notes |
| Treatment plans | full | read all; write own | summary only (no diagnosis, goals, notes) |

The web UI hides controls by role (`features/auth/permissions.ts`), but the API enforces every rule itself.
