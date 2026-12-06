import "server-only";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { UserRole } from "@/generated/prisma/enums";
import {
  AuthenticationRequiredError,
  requireAuthenticatedUser,
  type AuthenticatedUser,
} from "@/lib/auth-guards";

const dashboardForRole: Record<UserRole, string> = {
  [UserRole.USER]: "/dashboard",
  [UserRole.ORGANIZER]: "/organizer",
  [UserRole.ADMIN]: "/admin",
};

export async function requireDashboardRole(
  role: UserRole,
  returnTo: string,
): Promise<AuthenticatedUser> {
  await connection();

  let user: AuthenticatedUser;
  try {
    user = await requireAuthenticatedUser();
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) {
      redirect(`/login?callbackUrl=${encodeURIComponent(returnTo)}`);
    }
    throw error;
  }

  if (user.role !== role) {
    redirect(dashboardForRole[user.role]);
  }

  return user;
}
