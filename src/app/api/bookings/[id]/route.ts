import {
  BookingStatus,
  UserRole,
} from "@/generated/prisma/enums";
import {
  requireBookingAccess,
  ResourceNotFoundError,
} from "@/lib/auth-guards";
import {
  apiError,
  apiErrorResponse,
  ApiConflictError,
  hasOnlyKeys,
  isObjectId,
  readJsonObject,
} from "@/lib/api-utils";
import { revalidateBookingViews } from "@/lib/revalidate-booking-views";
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

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(
  _request: Request,
  { params }: RouteContext,
): Promise<Response> {
  try {
    const { id } = await params;
    if (!isObjectId(id)) {
      return apiError("The resource identifier is invalid.", 400);
    }
    await requireBookingAccess(id);
    const booking = await prisma.booking.findUnique({
      where: { id },
      select: bookingSelect,
    });
    if (!booking) {
      return apiError("The requested resource was not found.", 404);
    }
    return Response.json({ data: booking });
  } catch (error) {
    return apiErrorResponse(error, { hideAuthorizationErrors: true });
  }
}

export async function PATCH(
  request: Request,
  { params }: RouteContext,
): Promise<Response> {
  try {
    const { id } = await params;
    if (!isObjectId(id)) {
      return apiError("The resource identifier is invalid.", 400);
    }
    const { user } = await requireBookingAccess(id);
    if (user.role === UserRole.ORGANIZER) {
      return apiError("Organizers cannot change booking status.", 403);
    }

    const body = await readJsonObject(request);
    if (!body || !hasOnlyKeys(body, ["status"])) {
      return apiError("Provide a valid booking status.", 400);
    }
    if (
      body.status !== BookingStatus.PENDING &&
      body.status !== BookingStatus.CONFIRMED &&
      body.status !== BookingStatus.CANCELLED
    ) {
      return apiError("The booking status is invalid.", 400);
    }
    if (user.role === UserRole.USER && body.status !== BookingStatus.CANCELLED) {
      return apiError("Users may only cancel their own bookings.", 403);
    }

    const booking = await updateBookingStatus(id, body.status);
    revalidateBookingViews(booking.eventId);
    return Response.json({ data: booking });
  } catch (error) {
    return apiErrorResponse(error, { hideAuthorizationErrors: true });
  }
}

export async function DELETE(
  _request: Request,
  { params }: RouteContext,
): Promise<Response> {
  try {
    const { id } = await params;
    if (!isObjectId(id)) {
      return apiError("The resource identifier is invalid.", 400);
    }
    const { user } = await requireBookingAccess(id);
    if (user.role === UserRole.ORGANIZER) {
      return apiError("Organizers cannot cancel bookings.", 403);
    }

    const booking = await updateBookingStatus(id, BookingStatus.CANCELLED);
    revalidateBookingViews(booking.eventId);
    return Response.json({ data: booking });
  } catch (error) {
    return apiErrorResponse(error, { hideAuthorizationErrors: true });
  }
}

async function updateBookingStatus(
  id: string,
  targetStatus: BookingStatus,
) {
  return prisma.$transaction(async (transaction) => {
    const current = await transaction.booking.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        bookingItems: {
          select: {
            ticketTypeId: true,
            quantity: true,
          },
        },
      },
    });
    if (!current) {
      throw new ResourceNotFoundError();
    }

    const isAllowedTransition =
      (current.status === BookingStatus.PENDING &&
        (targetStatus === BookingStatus.CONFIRMED ||
          targetStatus === BookingStatus.CANCELLED)) ||
      (current.status === BookingStatus.CONFIRMED &&
        targetStatus === BookingStatus.CANCELLED);
    if (!isAllowedTransition) {
      throw new ApiConflictError(
        "The requested booking status transition is not allowed.",
      );
    }

    const updated = await transaction.booking.updateMany({
      where: { id, status: current.status },
      data: { status: targetStatus },
    });
    if (updated.count !== 1) {
      throw new ApiConflictError(
        "The booking status changed before this request completed.",
      );
    }

    if (targetStatus === BookingStatus.CANCELLED) {
      for (const item of current.bookingItems) {
        const released = await transaction.ticketType.updateMany({
          where: {
            id: item.ticketTypeId,
            reservedCount: { gte: item.quantity },
          },
          data: { reservedCount: { decrement: item.quantity } },
        });
        if (released.count !== 1) {
          throw new ApiConflictError(
            "Ticket availability could not be restored safely.",
          );
        }
      }
    }

    const booking = await transaction.booking.findUnique({
      where: { id },
      select: bookingSelect,
    });
    if (!booking) {
      throw new ResourceNotFoundError();
    }
    return booking;
  }, { maxWait: 10_000, timeout: 30_000 });
}
