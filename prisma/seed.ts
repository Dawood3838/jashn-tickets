import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import {
  EventStatus,
  PrismaClient,
  UserRole,
} from "../src/generated/prisma/client";
import { getAllEvents } from "../src/data/events";

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = 12;
const MINIMUM_PASSWORD_LENGTH = 12;

type DemoAccount = {
  email: string;
  name: string;
  role: UserRole;
  passwordVariable: string;
};

const demoAccounts: DemoAccount[] = [
  {
    email: "admin@jashn-tickets.test",
    name: "Jashn Demo Admin",
    role: UserRole.ADMIN,
    passwordVariable: "SEED_ADMIN_PASSWORD",
  },
  {
    email: "user@jashn-tickets.test",
    name: "Jashn Demo User",
    role: UserRole.USER,
    passwordVariable: "SEED_USER_PASSWORD",
  },
  {
    email: "organizer@jashn-tickets.test",
    name: "Jashn Demo Organizer",
    role: UserRole.ORGANIZER,
    passwordVariable: "SEED_ORGANIZER_PASSWORD",
  },
];

function getSeedPassword(variableName: string): string {
  const password = process.env[variableName];
  if (
    !password ||
    password === "CHANGE_ME" ||
    password.length < MINIMUM_PASSWORD_LENGTH ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw new Error(
      `${variableName} must be replaced with a password of at least ${MINIMUM_PASSWORD_LENGTH} characters.`,
    );
  }

  return password;
}

function stableObjectId(namespace: string, key: string): string {
  return createHash("sha256")
    .update(`jashn-tickets-seed:${namespace}:${key}`)
    .digest("hex")
    .slice(0, 24);
}

function parseEventDateTime(date: string, time: string): Date {
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const timeParts = /^(\d{1,2}):([0-5]\d)\s+(AM|PM)$/i.exec(time);

  if (!dateParts || !timeParts) {
    throw new Error(`Invalid mock event date or time: ${date} ${time}`);
  }

  const [, yearText, monthText, dayText] = dateParts;
  const [, hourText, minuteText, meridiem] = timeParts;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));

  if (
    month < 1 ||
    month > 12 ||
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() !== month - 1 ||
    calendarDate.getUTCDate() !== day ||
    hour < 1 ||
    hour > 12
  ) {
    throw new Error(`Invalid mock event date or time: ${date} ${time}`);
  }

  const hour24 = (hour % 12) + (meridiem.toUpperCase() === "PM" ? 12 : 0);
  const eventDate = new Date(
    `${date}T${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+05:00`,
  );

  if (Number.isNaN(eventDate.getTime())) {
    throw new Error(`Invalid mock event date or time: ${date} ${time}`);
  }

  return eventDate;
}

function validateTicketPriceAndCapacity(
  eventTitle: string,
  ticketName: string,
  price: number,
  capacity: number,
): void {
  if (!Number.isSafeInteger(price) || price < 0) {
    throw new Error(
      `Ticket price must be a non-negative whole PKR amount: ${eventTitle} / ${ticketName}`,
    );
  }

  if (!Number.isSafeInteger(capacity) || capacity <= 0) {
    throw new Error(
      `Ticket capacity must be a positive whole number: ${eventTitle} / ${ticketName}`,
    );
  }
}

function redactMongoUrl(message: string): string {
  return message.replace(
    /mongodb(?:\+srv)?:\/\/[^\s"'`]+/gi,
    "[redacted MongoDB URL]",
  );
}

async function seed(): Promise<void> {
  let organizerId: string | undefined;
  const events = getAllEvents();
  let ticketTypeCount = 0;

  try {
    const accountsWithHashedPasswords = await Promise.all(
      demoAccounts.map(async (account) => ({
        ...account,
        passwordHash: await bcrypt.hash(
          getSeedPassword(account.passwordVariable),
          BCRYPT_ROUNDS,
        ),
      })),
    );

    for (const account of accountsWithHashedPasswords) {
      const user = await prisma.user.upsert({
        where: { email: account.email },
        create: {
          email: account.email,
          name: account.name,
          password: account.passwordHash,
          role: account.role,
        },
        update: {
          name: account.name,
          password: account.passwordHash,
          role: account.role,
        },
        select: { id: true },
      });

      if (account.role === UserRole.ORGANIZER) {
        organizerId = user.id;
      }
    }

    if (!organizerId) {
      throw new Error("The demo organizer account was not created.");
    }

    for (const event of events) {
      const eventId = stableObjectId("event", event.id);
      const eventData = {
        title: event.title,
        description: event.description,
        category: event.category,
        date: parseEventDateTime(event.date, event.time),
        venue: event.venue,
        city: event.city,
        status: EventStatus.APPROVED,
        organizerId,
      };

      await prisma.event.upsert({
        where: { id: eventId },
        create: { id: eventId, ...eventData },
        update: eventData,
      });

      for (const ticket of event.ticketTypes) {
        validateTicketPriceAndCapacity(
          event.title,
          ticket.name,
          ticket.price,
          ticket.capacity,
        );

        const ticketTypeId = stableObjectId(
          "ticket-type",
          `${event.id}:${ticket.id}`,
        );
        const ticketData = {
          name: ticket.name,
          price: ticket.price,
          capacity: ticket.capacity,
          eventId,
        };

        await prisma.ticketType.upsert({
          where: { id: ticketTypeId },
          create: { id: ticketTypeId, ...ticketData },
          update: ticketData,
        });

        ticketTypeCount += 1;
      }
    }

    const recordCount = demoAccounts.length + events.length + ticketTypeCount;
    console.info(
      `Seed complete: ensured ${demoAccounts.length} demo accounts, ${events.length} events, and ${ticketTypeCount} ticket types (${recordCount} records total).`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Prisma seed failed: ${redactMongoUrl(message)}`);
    process.exitCode = 1;
  } finally {
    try {
      await prisma.$disconnect();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(
        `Failed to disconnect Prisma Client: ${redactMongoUrl(message)}`,
      );
      process.exitCode = 1;
    }
  }
}

void seed();
