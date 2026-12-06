# Verification and remaining checks

## Observed on 6 December 2026

- Direct Atlas connector authenticated and connected to active `Cluster0` in AWS Mumbai; the replica set was reported by Atlas.
- Database `jashn_tickets`: User 3 (one USER, ORGANIZER and ADMIN), Event 16, TicketType 25, Booking 0, BookingItem 0; 44 documents overall.
- Existing indexes include Event organizerId/status+date/city+date, TicketType eventId, Booking reference/userId/eventId/status, BookingItem ticketTypeId and bookingId+ticketTypeId, and User email. Atlas reported no missing reservation counter and no counter below zero or above capacity. This is not a concurrent booking test.
- The GitHub main branch package manifest lacked Prisma, MongoDB and Auth.js; `prisma/schema.prisma` was not found there. The uploaded ZIP contained full-stack source. The source package is the basis for the corrections; GitHub main was not changed.
- `npm ci` attempted but failed to complete in this environment because registry DNS resolution failed (`EAI_AGAIN`). Lint, type check, production build, dependency audit and application-level tests remain unverified. Vercel project lookup returned not found in the available scope; the public URL also could not be retrieved. The hosted site's performance and application-to-Atlas connection are unverified.

## Source changes in this package

- Build now generates the platform-specific Prisma Client; dotenv is declared directly (existing lockfile version retained).
- Logout redirects home; proxy preserves the complete callback path and matches the organizer page guard.
- Registration and login enforce bcrypt's 72-byte password limit, and name length is bounded. Ticket amounts and booking totals respect Prisma Int limits.
- Read-only list APIs run independent queries concurrently instead of opening a transaction. Booking/cancellation write transactions remain intact. This is a candidate optimization, not a measured performance gain.
- Event/booking mutations revalidate public views; support copy describes the actual database-backed flow. README, ERD, smoke test and CI checks added.

## Application test checklist (not yet executed)

Use a separate database such as `jashn_tickets_test` and distinct passwords. Never run the following write tests against the production database. Start the full-stack app with that database and run `npm run test:smoke` for public/anonymous routes. Perform the following through the UI and API (Postman or browser devtools):

| Test | Expected result |
|---|---|
| Register fresh user, duplicate email, empty fields, wrong password | New USER; clear validation errors, no duplicate |
| Login/logout all three roles | Session and dashboard work; logout home; logged-out dashboard redirects to login |
| USER opens admin or organizer area | Redirect/deny; no restricted content |
| ORGANIZER opens admin area or another organizer's event | Denied or hidden (404) |
| USER requests another user's booking by ID | 404; no private data |
| Protected API without session | 401 for valid requests |
| List/filter/paginate events | 200 and approved events only; invalid query 400 |
| Organizer creates event with ticket type, edits and submits | Pending; persisted; only own event editable |
| Admin approves/rejects event | Public catalog reflects status; organizer cannot self-approve |
| USER books approved event | 201, pending booking, correct total and reservedCount increment |
| Invalid ticket ID, cross-event ticket, duplicate ticket, negative quantity, overflow or sold-out | 400/409; no partial write |
| Two simultaneous booking requests for the last ticket | Exactly one success, other 409; reservedCount = capacity |
| Cancel winning booking | Status CANCELLED, reservedCount restored exactly once; second cancellation conflicts |
| Admin confirms pending booking | CONFIRMED, counter unchanged |
| Restart application | Event, account and booking data persist |
| Inspect database in Prisma Studio | Hashes only; no plaintext passwords |
| Inspect API responses | No password hash, secret, or stack trace exposed |
| Dependency audit | Review actual output; fix confirmed advisories and rerun regression |
| Performance | Compare repeated cold/warm requests and Vercel runtime logs; verify region and database connectivity before claiming improvement |

### Concurrent booking test

Create a dedicated approved test event with one ticket type of capacity 1. Log in as a test USER; capture the two requests with identical JSON payload containing the test event ID and ticket ID. Send both requests concurrently using a browser console on the local test app (same authenticated session):

```javascript
const body = { eventId: 'TEST_EVENT_ID', items: [{ ticketTypeId: 'TEST_TICKET_ID', quantity: 1 }] };
const results = await Promise.all([1, 2].map(() => fetch('/api/bookings', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
})));
console.log(results.map(r => r.status)); // expected 201 and 409, any order
```

Inspect the database and save evidence of exactly one active booking and one reservation. Cancel the winning booking, repeat cancellation, and verify exactly one release. Repeat using two different USER accounts for additional coverage. Do not treat expected output as evidence.

## Final requirements needing group confirmation

Group number, exact backend contribution attribution, grader demo credentials and recorded video link are not in the supplied materials. Verify and publish the complete full-stack revision to GitHub, configure the correct Vercel account/project, and validate the live URL before submission.
