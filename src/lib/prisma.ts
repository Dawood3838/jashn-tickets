import "server-only";
import path from "node:path";
import { PrismaClient } from "@/generated/prisma/client";

// Turbopack rewrites the generated client's directory in Vercel functions.
if (process.env.VERCEL && process.platform === "linux") {
  process.env.PRISMA_QUERY_ENGINE_LIBRARY ??= path.join(
    process.cwd(),
    "src/generated/prisma/libquery_engine-rhel-openssl-3.0.x.so.node",
  );
}

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
