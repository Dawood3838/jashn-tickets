# Jashn Tickets

CS4032 Web Programming | Semester Project | Event Ticketing

Jashn Tickets is a full-stack Next.js event discovery and ticket reservation application for Islamabad and Rawalpindi. It uses MongoDB through Prisma and Auth.js credentials authentication. Reservations and ticket inventory persist in MongoDB. This is an academic demonstration; no payment processing is implemented.

## Group members

Group number: **to be confirmed before submission**.

| Name | Roll number | Assignment 3 contribution (from the existing README) |
|---|---|---|
| Muhammad Dawood | 24i0045 | Shared design system, layout, navigation and event discovery UI |
| Bilal Azher | 24i2022 | Data architecture, filtering, sorting, ticket and booking logic |
| Ahmed Shahzad | 24i2086 | Integration of event details, booking, confirmation and application flow |

### Full-stack review and integration update

**Ahmed Shahzad (24i2086)** — Full-stack integration update, Atlas verification, targeted code corrections, documentation and verification preparation, with ChatGPT assistance. Original Assignment 3 group contributions are retained above. Confirm the remaining semester-project contribution details before submission.

## Stack

Next.js 16, React 19, TypeScript, Tailwind CSS, Prisma 6 (MongoDB connector), MongoDB Atlas and Auth.js. Node.js 22 recommended. See `package.json` for exact dependency versions.

## Setup (Windows PowerShell)

```powershell
npm ci
Copy-Item .env.example .env
# Edit .env locally: DATABASE_URL, AUTH_SECRET and three seed passwords.
npx prisma generate
npx prisma db push
npx prisma db seed
npm run dev
```

Open http://localhost:3000. Use a separate empty test database for first-time setup and destructive testing. The existing Atlas database is already seeded: do not reseed it unnecessarily because the seed updates demo account passwords, event details and ticket capacity. A MongoDB replica set is required for booking transactions (Atlas provides one). Do not commit `.env`, `.env.local`, generated Prisma binaries, `.next` or `node_modules`.

**MongoDB schema synchronization:** Prisma Migrate (`prisma migrate dev`) does not support this MongoDB connector. Use `prisma db push` instead. See `prisma/migrations/README.md` for the rubric exception. The build command regenerates Prisma Client automatically, so no Windows-specific generated binary is included.

### Environment and demo logins

| Role | Email | Password |
|---|---|---|
| USER | user@jashn-tickets.test | Value of `SEED_USER_PASSWORD` at seed time |
| ORGANIZER | organizer@jashn-tickets.test | Value of `SEED_ORGANIZER_PASSWORD` at seed time |
| ADMIN | admin@jashn-tickets.test | Value of `SEED_ADMIN_PASSWORD` at seed time |

The seed requires distinct strong demo passwords (use 12–72 UTF-8 bytes). Supply the grader with dedicated test credentials privately. Passwords are hashed with bcrypt. `AUTH_SECRET` must be random, and `DATABASE_URL` must be a valid connection string with database name. Keep production credentials separate from demo/test credentials.

## Database design

![Entity relationship diagram](docs/erd.png)

Five models: User, Event, TicketType, Booking and BookingItem. User → Event and User → Booking are one-to-many relationships. Booking ↔ TicketType is a many-to-many relationship implemented using BookingItem, which records quantity and the historical unit price. Bookings and ticket count updates use MongoDB transactions. Cancellation releases the reserved quantities; cancelled bookings remain as history. The server computes totals from database prices.

## Pages and permissions

| Page | Access | Purpose |
|---|---|---|
| `/`, `/events`, `/events/[id]`, `/support` | Public | Browse approved events and support |
| `/login`, `/register` | Anonymous | Credentials sign-in and user registration |
| `/booking`, `/confirmation` | Public shell; booking/read actions require USER session | Ticket selection and own confirmation |
| `/dashboard`, `/dashboard/bookings`, `/dashboard/profile` | USER | Own bookings and profile |
| `/organizer`, `/organizer/events`, `/organizer/attendees` | ORGANIZER | Own events, ticket types and attendees |
| `/admin`, `/admin/events`, `/admin/bookings`, `/admin/users` | ADMIN | Platform oversight, event approval and booking status management |

Proxy redirects anonymous users to login and preserves callback paths; protected pages, Route Handlers and Server Actions also enforce server-side checks.

## API documentation

All application JSON endpoints use the `/api` prefix. Success responses contain `data`; list endpoints also return `pagination`. Errors use `{ "error": "message" }` with 400, 401, 403, 404, 409 or 500 as applicable. An inaccessible individual resource may return 404 to avoid leaking its existence.

| Method / path | Auth and role | Request | Success response |
|---|---|---|---|
| GET `/api/events` | Public | `search`, `category`, `city`, `page`, `limit` (optional query params) | 200 approved events and pagination |
| GET `/api/events/:id` | Public for approved; owner organizer/admin otherwise | MongoDB ObjectId | 200 event |
| POST `/api/events` | ORGANIZER, ADMIN | title, description, category, date, venue, city | 201 pending event |
| PATCH `/api/events/:id` | Owner ORGANIZER or ADMIN | One or more event fields; status restricted to ADMIN | 200 updated event |
| DELETE `/api/events/:id` | Owner ORGANIZER or ADMIN | No body; disallows booking history | 200 deletion result |
| GET `/api/bookings` | Authenticated | `page`, `limit`, `status`, `eventId` (optional) | 200 scoped bookings and pagination |
| POST `/api/bookings` | USER | `{"eventId":"<id>","items":[{"ticketTypeId":"<id>","quantity":1}]}` | 201 pending booking |
| GET `/api/bookings/:id` | Owner USER, event owner ORGANIZER, ADMIN | MongoDB ObjectId | 200 scoped booking |
| PATCH `/api/bookings/:id` | Owner USER (cancel only), ADMIN | `{"status":"CANCELLED"}` or allowed ADMIN status transition | 200 updated booking |
| DELETE `/api/bookings/:id` | Owner USER, ADMIN | No body; cancels rather than removes | 200 cancelled booking |
| GET/POST `/api/auth/*` | Auth.js-managed | Session, CSRF and credentials sign-in/out protocol | Auth.js response or redirect |

Event management forms use `createEventAction`, `updateEventAction` and `deleteEventAction`; ticket type JSON is validated on the server. Registration, login and logout also use Server Actions. Event creation through the REST API creates event metadata only; use the dashboard form to add ticket types.

## Verification commands

```powershell
npm run lint
npm run db:generate
npm run typecheck
npm run build
npm audit
# With the app running in another terminal:
npm run test:smoke
```

See `docs/verification.md` for verified Atlas findings, the test matrix and outstanding live checks. Do not interpret source inspection or the included test code as a passed application test. CI configuration is provided in `.github/workflows/verify.yml` and has not been executed in this review.

## Deployment and submission

- Repository: https://github.com/Dawood3838/jashn-tickets (full-stack revision prepared for publication; confirm build and deployment after pushing).
- Existing Vercel URL: https://jashn-tickets.vercel.app/ (full-stack deployment not verified).
- Video: add the actual Google Drive viewer link after recording the 12–15 minute demonstration.
- Vercel: configure `DATABASE_URL` and `AUTH_SECRET` in the appropriate project environment, install with npm, and build with `npm run build`. Validate the deployment before claiming bonus marks. Do not seed production during the build.
- Confirm the group number and rename the ZIP to the exact rubric naming convention. Exclude `.env*` except `.env.example`, `node_modules` and `.next`.

## AI tools

ChatGPT was used for code review, targeted corrections, database verification, documentation and preparation of a smoke-test procedure. All members must understand and be able to explain their code. Add any other tools actually used by the group before submission.
