# MongoDB schema synchronization

Prisma Migrate does not support MongoDB in this project's Prisma version. No SQL migration files exist or are fabricated. The schema source is `../schema.prisma`; synchronize it with `npx prisma db push` and generate the client with `npx prisma generate`. Run `npx prisma db seed` only against an intended seed database. The existing `backfill-ticket-reservations.ts` is a data maintenance script, not a Prisma migration. Review its effects and target database before executing it.
