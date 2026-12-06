import type { NextAuthConfig } from "next-auth";
import { UserRole } from "@/generated/prisma/enums";

const userRoles = new Set<string>(Object.values(UserRole));

function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && userRoles.has(value);
}

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.role = user.role;
      }

      return token;
    },
    session({ session, token }) {
      if (
        !session.user ||
        typeof token.userId !== "string" ||
        !isUserRole(token.role)
      ) {
        throw new Error("Invalid identity claims in Auth.js session token.");
      }

      session.user.id = token.userId;
      session.user.role = token.role;
      return session;
    },
  },
} satisfies NextAuthConfig;
