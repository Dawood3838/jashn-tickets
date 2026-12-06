import { revalidatePath } from "next/cache";
import { EventStatus, UserRole } from "@/generated/prisma/enums";
import { requireAnyRole } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import {
  apiError,
  apiErrorResponse,
  hasOnlyKeys,
  hasOnlyQueryParams,
  parsePagination,
  readJsonObject,
} from "@/lib/api-utils";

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

export async function GET(request: Request): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;
    if (
      !hasOnlyQueryParams(params, [
        "search",
        "category",
        "city",
        "page",
        "limit",
      ])
    ) {
      return apiError("One or more query parameters are invalid.", 400);
    }

    const pagination = parsePagination(params);
    const search = params.get("search")?.trim() ?? "";
    const category = params.get("category")?.trim() ?? "";
    const city = params.get("city")?.trim() ?? "";
    if (
      !pagination ||
      search.length > 100 ||
      category.length > 100 ||
      city.length > 100
    ) {
      return apiError("One or more query parameters are invalid.", 400);
    }

    const where = {
      status: EventStatus.APPROVED,
      ...(search
        ? { title: { contains: search, mode: "insensitive" as const } }
        : {}),
      ...(category
        ? { category: { equals: category, mode: "insensitive" as const } }
        : {}),
      ...(city ? { city: { equals: city, mode: "insensitive" as const } } : {}),
    };

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        select: eventSelect,
        orderBy: { date: "asc" },
        skip: pagination.skip,
        take: pagination.limit,
      }),
      prisma.event.count({ where }),
    ]);

    return Response.json({
      data: events,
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
    const user = await requireAnyRole([UserRole.ORGANIZER, UserRole.ADMIN]);
    const body = await readJsonObject(request);
    const fields = ["title", "description", "category", "date", "venue", "city"];
    if (!body || !hasOnlyKeys(body, fields)) {
      return apiError("Provide valid event details.", 400);
    }

    const title = getText(body.title, 200);
    const description = getText(body.description, 10000);
    const category = getText(body.category, 100);
    const venue = getText(body.venue, 200);
    const city = getText(body.city, 100);
    const date =
      typeof body.date === "string" && body.date.trim()
        ? new Date(body.date)
        : null;

    if (
      !title ||
      !description ||
      !category ||
      !venue ||
      !city ||
      !date ||
      !Number.isFinite(date.getTime())
    ) {
      return apiError("Provide valid event details.", 400);
    }

    const event = await prisma.event.create({
      data: {
        title,
        description,
        category,
        date,
        venue,
        city,
        organizerId: user.id,
        status: EventStatus.PENDING,
      },
      select: eventSelect,
    });

    revalidatePath("/organizer/events");
    revalidatePath("/admin/events");
    return Response.json({ data: event }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

function getText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const text = value.trim();
  return text.length > 0 && text.length <= maxLength ? text : null;
}
