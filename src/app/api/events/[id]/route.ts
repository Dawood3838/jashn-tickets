import { revalidatePath } from "next/cache";
import {
  EventStatus,
  UserRole,
} from "@/generated/prisma/enums";
import {
  AuthenticationRequiredError,
  requireAuthenticatedUser,
  requireEventAccess,
} from "@/lib/auth-guards";
import {
  apiError,
  apiErrorResponse,
  ApiConflictError,
  hasOnlyKeys,
  isObjectId,
  readJsonObject,
} from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";

const eventSelect = {
  id: true,
  title: true,
  description: true,
  category: true,
  date: true,
  venue: true,
  city: true,
  status: true,
  createdAt: true,
  updatedAt: true,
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

    const event = await prisma.event.findUnique({
      where: { id },
      select: { ...eventSelect, organizerId: true },
    });
    if (!event) {
      return apiError("The requested resource was not found.", 404);
    }

    if (event.status !== EventStatus.APPROVED) {
      let user;
      try {
        user = await requireAuthenticatedUser();
      } catch (error) {
        if (error instanceof AuthenticationRequiredError) {
          return apiError("The requested resource was not found.", 404);
        }
        throw error;
      }

      const canView =
        user.role === UserRole.ADMIN ||
        (user.role === UserRole.ORGANIZER && user.id === event.organizerId);
      if (!canView) {
        return apiError("The requested resource was not found.", 404);
      }
    }

    return Response.json({
      data: {
        id: event.id,
        title: event.title,
        description: event.description,
        category: event.category,
        date: event.date,
        venue: event.venue,
        city: event.city,
        status: event.status,
        createdAt: event.createdAt,
        updatedAt: event.updatedAt,
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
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

    const { user } = await requireEventAccess(id);
    const body = await readJsonObject(request);
    const allowedFields = [
      "title",
      "description",
      "category",
      "date",
      "venue",
      "city",
      "status",
    ];
    if (!body || !hasOnlyKeys(body, allowedFields)) {
      return apiError("Provide valid event updates.", 400);
    }
    if (user.role !== UserRole.ADMIN && "status" in body) {
      return apiError("Only admins may change event approval status.", 403);
    }

    const data: {
      title?: string;
      description?: string;
      category?: string;
      date?: Date;
      venue?: string;
      city?: string;
      status?: EventStatus;
    } = {};
    for (const [field, maxLength] of [
      ["title", 200],
      ["description", 10000],
      ["category", 100],
      ["venue", 200],
      ["city", 100],
    ] as const) {
      if (field in body) {
        const value = getText(body[field], maxLength);
        if (!value) {
          return apiError(`The ${field} field is invalid.`, 400);
        }
        data[field] = value;
      }
    }
    if ("date" in body) {
      const date =
        typeof body.date === "string" && body.date.trim()
          ? new Date(body.date)
          : null;
      if (!date || !Number.isFinite(date.getTime())) {
        return apiError("The date field is invalid.", 400);
      }
      data.date = date;
    }
    if ("status" in body) {
      if (
        body.status !== EventStatus.PENDING &&
        body.status !== EventStatus.APPROVED &&
        body.status !== EventStatus.REJECTED
      ) {
        return apiError("The status field is invalid.", 400);
      }
      data.status = body.status;
    }
    if (Object.keys(data).length === 0) {
      return apiError("Provide at least one event field to update.", 400);
    }

    const event = await prisma.event.update({
      where: { id },
      data,
      select: eventSelect,
    });
    revalidatePath("/");
    revalidatePath("/events");
    revalidatePath(`/events/${id}`);
    return Response.json({ data: event });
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

    await requireEventAccess(id);
    await prisma.$transaction(async (transaction) => {
      const bookingCount = await transaction.booking.count({
        where: { eventId: id },
      });
      const ticketTypes = await transaction.ticketType.findMany({
        where: { eventId: id },
        select: { id: true },
      });
      const bookingItemCount = await transaction.bookingItem.count({
        where: { ticketTypeId: { in: ticketTypes.map(({ id }) => id) } },
      });
      if (bookingCount > 0 || bookingItemCount > 0) {
        throw new ApiConflictError(
          "Events with booking history cannot be deleted.",
        );
      }

      await transaction.ticketType.deleteMany({ where: { eventId: id } });
      await transaction.event.delete({ where: { id } });
    });

    revalidatePath("/");
    revalidatePath("/events");
    revalidatePath(`/events/${id}`);
    return Response.json({ data: { id, deleted: true } });
  } catch (error) {
    return apiErrorResponse(error, { hideAuthorizationErrors: true });
  }
}

function getText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const text = value.trim();
  return text.length > 0 && text.length <= maxLength ? text : null;
}
