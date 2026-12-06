import NextAuth from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authConfig } from "@/auth.config";
import { UserRole } from "@/generated/prisma/enums";

const userRoles = new Set<string>(Object.values(UserRole));
const roleHomes: Record<UserRole, string> = {
  [UserRole.USER]: "/dashboard",
  [UserRole.ORGANIZER]: "/organizer",
  [UserRole.ADMIN]: "/admin",
};
const { auth } = NextAuth(authConfig);

function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && userRoles.has(value);
}

function roleHome(role: UserRole): string {
  return roleHomes[role];
}

function redirectToPath(
  request: NextRequest,
  path: string,
) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  url.search = "";
  return NextResponse.redirect(url);
}

export default auth((request) => {
  const { pathname } = request.nextUrl;
  const sessionUser = request.auth?.user;
  const role = sessionUser?.role;
  const isAuthPage = pathname === "/login" || pathname === "/register";

  if (isAuthPage) {
    if (sessionUser && isUserRole(role)) {
      return redirectToPath(request, roleHome(role));
    }

    return NextResponse.next();
  }

  const isDashboardPath =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const isOrganizerPath =
    pathname === "/organizer" || pathname.startsWith("/organizer/");
  const isAdminPath =
    pathname === "/admin" || pathname.startsWith("/admin/");
  const isProtectedPath =
    isDashboardPath || isOrganizerPath || isAdminPath;

  if (!isProtectedPath) {
    return NextResponse.next();
  }

  if (!sessionUser || !isUserRole(role)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("callbackUrl", pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  if (isDashboardPath && role !== UserRole.USER) {
    return redirectToPath(request, roleHome(role));
  }

  if (
    isOrganizerPath &&
    role !== UserRole.ORGANIZER
  ) {
    return redirectToPath(request, roleHome(role));
  }

  if (isAdminPath && role !== UserRole.ADMIN) {
    return redirectToPath(request, roleHome(role));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/organizer/:path*",
    "/admin/:path*",
    "/login",
    "/register",
  ],
};
