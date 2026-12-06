import { randomBytes } from "node:crypto";
import { revalidateBookingViews } from "@/lib/revalidate-booking-views";
import {
  BookingStatus,
  EventStatus,
  UserRole,
} from "@/generated/prisma/enums";
import { requireAuthenticatedUser } from "@/lib/auth-guards";
import {
  apiError,
  apiErrorResponse,
  ApiConflictError,
  hasOnlyKeys,
  hasOnlyQueryParams,
  isRecord,
  isObjectId,
  parsePagination,
  readJsonObject,
} from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";

const bookingSelect = {
  id: true,
  reference: true,
  eventId: true,
  status: true,
  total: true,
  createdAt: true,
  event: {
    select: {
      id: true,
      title: true,
      date: true,
      venue: true,
      city: true,
    },
  },
  bookingItems: {
    select: {
      id: true,
      quantity: true,
      unitPrice: true,
      ticketType: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  },
} as const;

const bookingStatuses = new Set<string>(Object.values(BookingStatus));

function isBookingStatus(value: string): value is BookingStatus {
  return bookingStatuses.has(value);
}

export async function GET(request: Request): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    const params = new URL(request.url).searchParams;
    if (!hasOnlyQueryParams(params, ["page", "limit", "status", "eventId"])) {
      return apiError("One or more query parameters are invalid.", 400);
    }

    const pagination = parsePagination(params);
    const statusValue = params.get("status");
    const eventId = params.get("eventId");
    if (
      !pagination ||
      (statusValue !== null && !isBookingStatus(statusValue)) ||
      (eventId !== null && !isObjectId(eventId))
    ) {
      return apiError("One or more query parameters are invalid.", 400);
    }

    const where = {
      ...(user.role === UserRole.USER ? { userId: user.id } : {}),
      ...(user.role === UserRole.ORGANIZER
        ? { event: { organizerId: user.id } }
        : {}),
      ...(statusValue ? { status: statusValue } : {}),
      ...(eventId ? { eventId } : {}),
    };

    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        select: bookingSelect,
        orderBy: { createdAt: "desc" },
        skip: pagination.skip,
        take: pagination.limit,
      }),
      prisma.booking.count({ where }),
    ]);

    return Response.json({
      data: bookings,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser();
    if (user.role !== UserRole.USER) {
      return apiError("Only users may create bookings.", 403);
    }

    const body = await readJsonObject(request);
    if (!body || !hasOnlyKeys(body, ["eventId", "items"])) {
      return apiError("Provide a valid event and ticket selection.", 400);
    }
    if (typeof body.eventId !== "string" || !isObjectId(body.eventId)) {
      return apiError("The event identifier is invalid.", 400);
    }
    const eventId = body.eventId;
    if (
      !Array.isArray(body.items) ||
      body.items.length === 0 ||
      body.items.length > 20
    ) {
      return apiError("Select between 1 and 20 ticket types.", 400);
    }

    const requestedItems: { ticketTypeId: string; quantity: number }[] = [];
    const ticketIds = new Set<string>();
    for (const item of body.items) {
      if (
        !isRecord(item) ||
        !hasOnlyKeys(item, ["ticketTypeId", "quantity"]) ||
        typeof item.ticketTypeId !== "string" ||
        !isObjectId(item.ticketTypeId) ||
        typeof item.quantity !== "number" ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1 || item.quantity > 2_147_483_647
      ) {
        return apiError("One or more ticket selections are invalid.", 400);
      }
      if (ticketIds.has(item.ticketTypeId)) {
        return apiError("Each ticket type may be selected only once.", 400);
      }
      ticketIds.add(item.ticketTypeId);
      requestedItems.push({
        ticketTypeId: item.ticketTypeId,
        quantity: item.quantity,
      });
    }

    const booking = await prisma.$transaction(async (transaction) => {
      const event = await transaction.event.findUnique({
        where: { id: eventId },
        select: { id: true, status: true },
      });
      if (!event) {
        return null;
      }
      if (event.status !== EventStatus.APPROVED) {
        return null;
      }

      const ticketTypes = await transaction.ticketType.findMany({
        where: {
          id: { in: requestedItems.map((item) => item.ticketTypeId) },
          eventId: event.id,
        },
        select: {
          id: true,
          price: true,
          capacity: true,
          reservedCount: true,
        },
      });
      if (ticketTypes.length !== requestedItems.length) {
        throw new ApiConflictError(
          "One or more ticket types are not available for this event.",
        );
      }

      const ticketTypesById = new Map(
        ticketTypes.map((ticketType) => [ticketType.id, ticketType]),
      );
      let total = 0;
      const itemsToCreate = [];
      for (const requestedItem of requestedItems) {
        const ticketType = ticketTypesById.get(requestedItem.ticketTypeId);
        if (!ticketType) {
          throw new ApiConflictError(
            "One or more ticket types are not available for this event.",
          );
        }
        if (
          !Number.isSafeInteger(ticketType.price) ||
          ticketType.price < 0 ||
          !Number.isSafeInteger(ticketType.capacity) ||
          ticketType.capacity < 0 ||
          !Number.isSafeInteger(ticketType.reservedCount) ||
          ticketType.reservedCount < 0 ||
          requestedItem.quantity > ticketType.capacity - ticketType.reservedCount
        ) {
          throw new ApiConflictError(
            "One or more ticket types do not have enough availability.",
          );
        }

        const lineTotal = ticketType.price * requestedItem.quantity;
        if (
          !Number.isSafeInteger(lineTotal) ||
          !Number.isSafeInteger(total + lineTotal) || total + lineTotal > 2_147_483_647
        ) {
          throw new ApiConflictError("The booking total is invalid.");
        }
        total += lineTotal;
        itemsToCreate.push({
          ticketTypeId: ticketType.id,
          quantity: requestedItem.quantity,
          unitPrice: ticketType.price,
        });
      }

      for (const requestedItem of requestedItems) {
        const ticketType = ticketTypesById.get(requestedItem.ticketTypeId);
        if (!ticketType) {
          throw new ApiConflictError(
            "One or more ticket types are not available for this event.",
          );
        }
        const updated = await transaction.ticketType.updateMany({
          where: {
            id: ticketType.id,
            eventId: event.id,
            reservedCount: {
              lte: ticketType.capacity - requestedItem.quantity,
            },
          },
          data: { reservedCount: { increment: requestedItem.quantity } },
        });
        if (updated.count !== 1) {
          throw new ApiConflictError(
            "One or more ticket types do not have enough availability.",
          );
        }
      }

      return transaction.booking.create({
        data: {
          reference: `JAS-${randomBytes(12).toString("hex").toUpperCase()}`,
          userId: user.id,
          eventId: event.id,
          total,
          bookingItems: { create: itemsToCreate },
        },
        select: bookingSelect,
      });
    }, { maxWait: 10_000, timeout: 30_000 });

    if (!booking) {
      return apiError("The requested event was not found.", 404);
    }
    revalidateBookingViews(eventId);
    return Response.json({ data: booking }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
