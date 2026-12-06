import "dotenv/config";
import {
  BookingStatus,
  PrismaClient,
} from "../src/generated/prisma/client";

const prisma = new PrismaClient();
const ACTIVE_BOOKING_STATUSES = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
];

async function backfillTicketReservations(): Promise<void> {
  const activeBookings = await prisma.booking.findMany({
    where: { status: { in: ACTIVE_BOOKING_STATUSES } },
    select: {
      bookingItems: {
        select: {
          ticketTypeId: true,
          quantity: true,
        },
      },
    },
  });

  const reservationCounts = new Map<string, number>();
  let activeItemCount = 0;

  for (const booking of activeBookings) {
    for (const item of booking.bookingItems) {
      activeItemCount += 1;
      reservationCounts.set(
        item.ticketTypeId,
        (reservationCounts.get(item.ticketTypeId) ?? 0) + item.quantity,
      );
    }
  }

  const ticketTypes = await prisma.ticketType.findMany({
    select: { id: true, capacity: true },
  });
  const ticketTypeIds = new Set(ticketTypes.map((ticketType) => ticketType.id));

  if ([...reservationCounts.keys()].some((id) => !ticketTypeIds.has(id))) {
    throw new Error("Active booking items reference missing ticket types.");
  }

  for (const ticketType of ticketTypes) {
    const reservedCount = reservationCounts.get(ticketType.id) ?? 0;
    if (
      !Number.isSafeInteger(reservedCount) ||
      reservedCount < 0 ||
      reservedCount > ticketType.capacity
    ) {
      throw new Error("Existing reservations exceed a ticket type's capacity.");
    }
  }

  const updates = ticketTypes.map((ticketType) =>
    prisma.ticketType.update({
      where: { id: ticketType.id },
      data: {
        reservedCount: reservationCounts.get(ticketType.id) ?? 0,
      },
    }),
  );

  if (updates.length > 0) {
    await prisma.$transaction(updates);
  }

  const [userCount, eventCount, ticketTypeCount] = await Promise.all([
    prisma.user.count(),
    prisma.event.count(),
    prisma.ticketType.count(),
  ]);

  console.info(
    `Synchronized reservation counts for ${ticketTypes.length} ticket types and ${activeItemCount} active booking items.`,
  );
  console.info(
    `Verified record counts: ${userCount} users, ${eventCount} events, ${ticketTypeCount} ticket types.`,
  );
}

void backfillTicketReservations()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "";
    const category = /TLS|SSL|fatal alert/i.test(message)
      ? "TLS handshake failure"
      : /server selection|ReplicaSetNoPrimary|timed out/i.test(message)
        ? "MongoDB server selection failure"
        : /authentication failed/i.test(message)
          ? "MongoDB authentication failure"
          : /query_engine|engine binary|EPERM|rename|failed to load/i.test(
                message,
              )
            ? "Prisma query engine startup failure"
            : "Database operation failure";
    console.error(
      "Ticket reservation backfill failed.",
      error instanceof Error ? error.name : "UnknownError",
      category,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await prisma.$disconnect();
    } catch (error) {
      console.error(
        "Failed to disconnect Prisma Client.",
        error instanceof Error ? error.name : "UnknownError",
      );
      process.exitCode = 1;
    }
  });
