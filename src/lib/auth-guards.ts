import "server-only";

import { UserRole } from "@/generated/prisma/enums";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const userRoles = new Set<string>(Object.values(UserRole));
const objectIdPattern = /^[0-9a-f]{24}$/i;

export type AuthenticatedUser = {
  id: string;
  email: string;
  role: UserRole;
};

export class AuthenticationRequiredError extends Error {
  constructor() {
    super("Authentication is required.");
    this.name = "AuthenticationRequiredError";
  }
}

export class AuthorizationDeniedError extends Error {
  constructor() {
    super("You are not allowed to access this resource.");
    this.name = "AuthorizationDeniedError";
  }
}

export class ResourceNotFoundError extends Error {
  constructor() {
    super("The requested resource was not found.");
    this.name = "ResourceNotFoundError";
  }
}

export class InvalidObjectIdError extends Error {
  constructor() {
    super("The resource identifier is invalid.");
    this.name = "InvalidObjectIdError";
  }
}

function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && userRoles.has(value);
}

function validateObjectId(id: string): void {
  if (typeof id !== "string" || !objectIdPattern.test(id)) {
    throw new InvalidObjectIdError();
  }
}

export async function requireAuthenticatedUser(): Promise<AuthenticatedUser> {
  const session = await auth();
  const sessionUser = session?.user;

  if (
    !sessionUser ||
    typeof sessionUser.id !== "string" ||
    !sessionUser.id ||
    typeof sessionUser.email !== "string" ||
    !sessionUser.email ||
    !isUserRole(sessionUser.role)
  ) {
    throw new AuthenticationRequiredError();
  }

  return {
    id: sessionUser.id,
    email: sessionUser.email,
    role: sessionUser.role,
  };
}

export async function requireRole(
  role: UserRole,
): Promise<AuthenticatedUser> {
  const user = await requireAuthenticatedUser();
  if (user.role !== role) {
    throw new AuthorizationDeniedError();
  }

  return user;
}

export async function requireAnyRole(
  roles: readonly UserRole[],
): Promise<AuthenticatedUser> {
  const user = await requireAuthenticatedUser();
  if (!roles.includes(user.role)) {
    throw new AuthorizationDeniedError();
  }

  return user;
}

export async function requireEventAccess(eventId: string): Promise<{
  user: AuthenticatedUser;
  event: { id: string; organizerId: string };
}> {
  const user = await requireAuthenticatedUser();
  validateObjectId(eventId);

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, organizerId: true },
  });

  if (!event) {
    throw new ResourceNotFoundError();
  }

  if (
    user.role !== UserRole.ADMIN &&
    (user.role !== UserRole.ORGANIZER || event.organizerId !== user.id)
  ) {
    throw new AuthorizationDeniedError();
  }

  return { user, event };
}

export async function requireBookingAccess(bookingId: string): Promise<{
  user: AuthenticatedUser;
  booking: { id: string; eventId: string };
}> {
  const user = await requireAuthenticatedUser();
  validateObjectId(bookingId);

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      userId: true,
      event: {
        select: {
          id: true,
          organizerId: true,
        },
      },
    },
  });

  if (!booking) {
    throw new ResourceNotFoundError();
  }

  const isBookingOwner =
    user.role === UserRole.USER && booking.userId === user.id;
  const isEventOrganizer =
    user.role === UserRole.ORGANIZER &&
    booking.event.organizerId === user.id;

  if (
    user.role !== UserRole.ADMIN &&
    !isBookingOwner &&
    !isEventOrganizer
  ) {
    throw new AuthorizationDeniedError();
  }

  return {
    user,
    booking: {
      id: booking.id,
      eventId: booking.event.id,
    },
  };
}
