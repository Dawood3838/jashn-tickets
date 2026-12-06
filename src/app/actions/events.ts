"use server";

import { revalidatePath } from "next/cache";
import {
  EventStatus,
  UserRole,
} from "@/generated/prisma/enums";
import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
  InvalidObjectIdError,
  requireAnyRole,
  requireEventAccess,
  ResourceNotFoundError,
} from "@/lib/auth-guards";
import { hasOnlyKeys, isObjectId, isRecord } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";

export type EventActionResult =
  | { success: true; message: string; eventId: string }
  | { success: false; message: string };

type EventTextField =
  | "title"
  | "description"
  | "category"
  | "venue"
  | "city";

type EventChanges = Partial<Record<EventTextField, string>> & {
  date?: Date;
  status?: EventStatus;
};

type TicketTypeInput = {
  id?: string;
  name: string;
  price: number;
  capacity: number;
};

const eventTextLimits: Record<EventTextField, number> = {
  title: 200,
  description: 10000,
  category: 100,
  venue: 200,
  city: 100,
};

class EventInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EventInputError";
  }
}

class EventConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EventConflictError";
  }
}

function readSingleString(
  formData: FormData,
  field: string,
  required: boolean,
): string | undefined {
  const values = formData.getAll(field);
  if (values.length === 0 && !required) {
    return undefined;
  }
  if (values.length !== 1 || typeof values[0] !== "string") {
    throw new EventInputError(`Provide a valid ${field}.`);
  }
  return values[0].trim();
}

function readTextField(
  formData: FormData,
  field: EventTextField,
  required: boolean,
): string | undefined {
  const value = readSingleString(formData, field, required);
  if (value === undefined) {
    return undefined;
  }
  if (!value || value.length > eventTextLimits[field]) {
    throw new EventInputError(`The ${field} field is invalid.`);
  }
  return value;
}

function readDateField(
  formData: FormData,
  required: boolean,
): Date | undefined {
  const value = readSingleString(formData, "date", required);
  if (value === undefined) {
    return undefined;
  }
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(value);
  const date = new Date(value);
  if (!dateParts || !Number.isFinite(date.getTime())) {
    throw new EventInputError("The event date is invalid.");
  }
  const [, yearText, monthText, dayText] = dateParts;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (
    month < 1 ||
    month > 12 ||
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() !== month - 1 ||
    calendarDate.getUTCDate() !== day
  ) {
    throw new EventInputError("The event date is invalid.");
  }
  return date;
}

function readEventChanges(
  formData: FormData,
  required: boolean,
  role?: UserRole,
): EventChanges {
  const changes: EventChanges = {};
  for (const field of Object.keys(eventTextLimits) as EventTextField[]) {
    const value = readTextField(formData, field, required);
    if (value !== undefined) {
      changes[field] = value;
    }
  }

  const date = readDateField(formData, required);
  if (date) {
    changes.date = date;
  }

  if (formData.has("status")) {
    const status = readSingleString(formData, "status", false);
    if (status === undefined || !status) {
      return changes;
    }
    if (role !== UserRole.ADMIN) {
      throw new AuthorizationDeniedError();
    }
    if (
      status !== EventStatus.PENDING &&
      status !== EventStatus.APPROVED &&
      status !== EventStatus.REJECTED
    ) {
      throw new EventInputError("The event status is invalid.");
    }
    changes.status = status;
  }

  return changes;
}

function readTicketTypes(
  formData: FormData,
  required: boolean,
  allowExistingIds: boolean,
): TicketTypeInput[] | undefined {
  const rawValues = formData.getAll("ticketTypes");
  if (rawValues.length === 0 && !required) {
    return undefined;
  }
  if (
    rawValues.length === 1 &&
    typeof rawValues[0] === "string" &&
    !rawValues[0].trim() &&
    !required
  ) {
    return undefined;
  }
  if (
    rawValues.length !== 1 ||
    typeof rawValues[0] !== "string" ||
    rawValues[0].length > 20000
  ) {
    throw new EventInputError("Provide valid ticket type details.");
  }

  let value: unknown;
  try {
    value = JSON.parse(rawValues[0]);
  } catch {
    throw new EventInputError("Ticket type details must be valid JSON.");
  }
  if (
    !Array.isArray(value) ||
    value.length > 20 ||
    (required && value.length === 0)
  ) {
    throw new EventInputError("Provide between 1 and 20 ticket types.");
  }

  const ids = new Set<string>();
  return value.map((item): TicketTypeInput => {
    if (
      !isRecord(item) ||
      !hasOnlyKeys(
        item,
        allowExistingIds
          ? ["id", "name", "price", "capacity"]
          : ["name", "price", "capacity"],
      )
    ) {
      throw new EventInputError("One or more ticket types are invalid.");
    }

    const id = item.id;
    if (
      id !== undefined &&
      (typeof id !== "string" ||
        !allowExistingIds ||
        !isObjectId(id) ||
        ids.has(id))
    ) {
      throw new EventInputError("A ticket type identifier is invalid.");
    }
    if (typeof id === "string") {
      ids.add(id);
    }

    if (
      typeof item.name !== "string" ||
      !item.name.trim() ||
      item.name.trim().length > 100 ||
      typeof item.price !== "number" ||
      !Number.isSafeInteger(item.price) ||
      item.price < 0 || item.price > 2_147_483_647 ||
      typeof item.capacity !== "number" ||
      !Number.isSafeInteger(item.capacity) ||
      item.capacity < 1 || item.capacity > 2_147_483_647
    ) {
      throw new EventInputError(
        "Ticket names, non-negative whole-number prices, and positive capacities are required.",
      );
    }

    return {
      ...(typeof id === "string" ? { id } : {}),
      name: item.name.trim(),
      price: item.price,
      capacity: item.capacity,
    };
  });
}

function rejectClientIdentity(formData: FormData): void {
  if (
    ["organizerId", "userId", "role", "reservedCount"].some((field) =>
      formData.has(field),
    )
  ) {
    throw new EventInputError(
      "Identity and inventory fields cannot be supplied by the client.",
    );
  }
}

function actionFailure(
  error: unknown,
  fallbackMessage: string,
): EventActionResult {
  if (error instanceof EventInputError) {
    return { success: false, message: error.message };
  }
  if (error instanceof AuthenticationRequiredError) {
    return { success: false, message: "Sign in to manage events." };
  }
  if (error instanceof AuthorizationDeniedError) {
    return { success: false, message: "You are not allowed to manage this event." };
  }
  if (error instanceof InvalidObjectIdError) {
    return { success: false, message: "The event identifier is invalid." };
  }
  if (error instanceof ResourceNotFoundError) {
    return { success: false, message: "The event could not be found." };
  }
  if (error instanceof EventConflictError) {
    return { success: false, message: error.message };
  }

  const prismaCode = getPrismaCode(error);
  if (
    prismaCode === "P2002" ||
    prismaCode === "P2003" ||
    prismaCode === "P2028" ||
    prismaCode === "P2034"
  ) {
    return {
      success: false,
      message: "The event changed while you were saving. Refresh and try again.",
    };
  }
  if (prismaCode === "P2025") {
    return { success: false, message: "The event could not be found." };
  }

  console.error(
    "Event action failed.",
    error instanceof Error ? error.name : "UnknownError",
    prismaCode ?? "NoPrismaCode",
  );
  return { success: false, message: fallbackMessage };
}

function getPrismaCode(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }
  return null;
}

function revalidateEventPaths(eventId: string): void {
  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath(`/events/${eventId}`);
  revalidatePath("/organizer");
  revalidatePath("/organizer/events");
  revalidatePath("/organizer/attendees");
  revalidatePath("/admin");
  revalidatePath("/admin/events");
  revalidatePath("/admin/bookings");
}

export async function createEventAction(
  formData: FormData,
): Promise<EventActionResult> {
  try {
    const user = await requireAnyRole([UserRole.ORGANIZER, UserRole.ADMIN]);
    rejectClientIdentity(formData);
    if (formData.has("status")) {
      throw new EventInputError(
        "New events must be reviewed before they can be approved.",
      );
    }

    const changes = readEventChanges(formData, true);
    const ticketTypes = readTicketTypes(formData, true, false);
    if (!ticketTypes) {
      throw new EventInputError("At least one ticket type is required.");
    }
    const {
      title,
      description,
      category,
      date,
      venue,
      city,
    } = changes;
    if (
      !title ||
      !description ||
      !category ||
      !date ||
      !venue ||
      !city
    ) {
      throw new EventInputError("Provide all required event details.");
    }

    const event = await prisma.$transaction(
      (transaction) =>
        transaction.event.create({
          data: {
            title,
            description,
            category,
            date,
            venue,
            city,
            organizerId: user.id,
            status: EventStatus.PENDING,
            ticketTypes: {
              create: ticketTypes.map(({ name, price, capacity }) => ({
                name,
                price,
                capacity,
                reservedCount: 0,
              })),
            },
          },
          select: { id: true },
        }),
      { maxWait: 10_000, timeout: 30_000 },
    );

    revalidateEventPaths(event.id);
    return {
      success: true,
      message: "Event submitted for review.",
      eventId: event.id,
    };
  } catch (error) {
    return actionFailure(error, "We couldn't create the event. Please try again.");
  }
}

export async function updateEventAction(
  formData: FormData,
): Promise<EventActionResult> {
  try {
    rejectClientIdentity(formData);
    const eventId = readSingleString(formData, "eventId", true);
    if (!eventId || !isObjectId(eventId)) {
      throw new InvalidObjectIdError();
    }
    const { user } = await requireEventAccess(eventId);
    const changes = readEventChanges(formData, false, user.role);
    const ticketTypes = readTicketTypes(formData, false, true);
    if (Object.keys(changes).length === 0 && !ticketTypes?.length) {
      throw new EventInputError("Provide at least one event or ticket update.");
    }

    await prisma.$transaction(
      async (transaction) => {
        const event = await transaction.event.findUnique({
          where: { id: eventId },
          select: { id: true, organizerId: true },
        });
        if (!event) {
          throw new ResourceNotFoundError();
        }
        if (
          user.role !== UserRole.ADMIN &&
          event.organizerId !== user.id
        ) {
          throw new AuthorizationDeniedError();
        }

        if (ticketTypes?.length) {
          const currentTickets = await transaction.ticketType.findMany({
            where: { eventId },
            select: { id: true, reservedCount: true },
          });
          const currentTicketsById = new Map(
            currentTickets.map((ticket) => [ticket.id, ticket]),
          );

          for (const ticket of ticketTypes) {
            if (ticket.id) {
              const current = currentTicketsById.get(ticket.id);
              if (!current) {
                throw new EventInputError(
                  "A ticket type does not belong to this event.",
                );
              }
              if (ticket.capacity < current.reservedCount) {
                throw new EventConflictError(
                  "Capacity cannot be lower than tickets already reserved.",
                );
              }

              const updated = await transaction.ticketType.updateMany({
                where: {
                  id: ticket.id,
                  eventId,
                  reservedCount: { lte: ticket.capacity },
                },
                data: {
                  name: ticket.name,
                  price: ticket.price,
                  capacity: ticket.capacity,
                },
              });
              if (updated.count !== 1) {
                throw new EventConflictError(
                  "Ticket availability changed while you were saving. Refresh and try again.",
                );
              }
            } else {
              await transaction.ticketType.create({
                data: {
                  name: ticket.name,
                  price: ticket.price,
                  capacity: ticket.capacity,
                  reservedCount: 0,
                  eventId,
                },
                select: { id: true },
              });
            }
          }
        }

        if (Object.keys(changes).length > 0) {
          await transaction.event.update({
            where: { id: eventId },
            data: changes,
            select: { id: true },
          });
        }
      },
      { maxWait: 10_000, timeout: 30_000 },
    );

    revalidateEventPaths(eventId);
    return {
      success: true,
      message: "Event details have been updated.",
      eventId,
    };
  } catch (error) {
    return actionFailure(error, "We couldn't update the event. Please try again.");
  }
}

export async function deleteEventAction(
  formData: FormData,
): Promise<EventActionResult> {
  try {
    rejectClientIdentity(formData);
    const eventId = readSingleString(formData, "eventId", true);
    if (!eventId || !isObjectId(eventId)) {
      throw new InvalidObjectIdError();
    }
    const { user } = await requireEventAccess(eventId);

    await prisma.$transaction(
      async (transaction) => {
        const event = await transaction.event.findUnique({
          where: { id: eventId },
          select: { id: true, organizerId: true },
        });
        if (!event) {
          throw new ResourceNotFoundError();
        }
        if (
          user.role !== UserRole.ADMIN &&
          event.organizerId !== user.id
        ) {
          throw new AuthorizationDeniedError();
        }

        const bookingCount = await transaction.booking.count({
          where: { eventId },
        });
        const ticketTypes = await transaction.ticketType.findMany({
          where: { eventId },
          select: { id: true },
        });
        const bookingItemCount = await transaction.bookingItem.count({
          where: { ticketTypeId: { in: ticketTypes.map(({ id }) => id) } },
        });
        if (bookingCount > 0 || bookingItemCount > 0) {
          throw new EventConflictError(
            "Events with booking history cannot be deleted.",
          );
        }

        await transaction.ticketType.deleteMany({ where: { eventId } });
        await transaction.event.delete({
          where: { id: eventId },
          select: { id: true },
        });
      },
      { maxWait: 10_000, timeout: 30_000 },
    );

    revalidateEventPaths(eventId);
    return {
      success: true,
      message: "Event deleted.",
      eventId,
    };
  } catch (error) {
    return actionFailure(error, "We couldn't delete the event. Please try again.");
  }
}
