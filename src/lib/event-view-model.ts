import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { Event, EventArtwork } from "@/types/event";

export const publicEventSelect = {
  id: true,
  title: true,
  description: true,
  category: true,
  date: true,
  venue: true,
  city: true,
  ticketTypes: {
    orderBy: { price: "asc" },
    select: {
      id: true,
      name: true,
      price: true,
      capacity: true,
      reservedCount: true,
    },
  },
} as const;

export type PublicEventRecord = Prisma.EventGetPayload<{
  select: typeof publicEventSelect;
}>;

const categoryThemes: Record<string, EventArtwork["theme"]> = {
  concerts: "violet",
  conferences: "charcoal",
  workshops: "lime",
  exhibitions: "lavender",
  festivals: "lime",
  sports: "charcoal",
};

function formatDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Karachi",
    year: "numeric",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}

function formatTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Karachi",
  }).format(date);
}

export function toEventViewModel(record: PublicEventRecord): Event {
  const ticketTypes = record.ticketTypes.map((ticketType) => ({
    id: ticketType.id,
    name: ticketType.name,
    price: ticketType.price,
    capacity: ticketType.capacity,
    remaining: Math.max(0, ticketType.capacity - ticketType.reservedCount),
  }));
  const total = ticketTypes.reduce(
    (capacity, ticketType) => capacity + ticketType.capacity,
    0,
  );
  const remaining = ticketTypes.reduce(
    (available, ticketType) => available + ticketType.remaining,
    0,
  );

  return {
    id: record.id,
    title: record.title,
    description: record.description,
    category: record.category,
    date: formatDate(record.date),
    time: formatTime(record.date),
    venue: record.venue,
    city: record.city,
    address: `${record.venue}, ${record.city}`,
    price: ticketTypes.length
      ? Math.min(...ticketTypes.map((ticketType) => ticketType.price))
      : 0,
    currency: "PKR",
    image: {
      type: "artwork",
      theme: categoryThemes[record.category.toLowerCase()] ?? "violet",
      alt: `${record.category} event artwork`,
    },
    availability: {
      total,
      remaining,
      status:
        remaining === 0
          ? "sold-out"
          : total > 0 && remaining / total <= 0.2
            ? "limited"
            : "available",
    },
    ticketTypes,
    tags: [],
    featured: false,
  };
}
