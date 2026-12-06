import { PrismaClient } from "./src/generated/prisma/client";

const prisma = new PrismaClient();

async function main() {
  try {
    await prisma.user.count();
    console.log("SUCCESS: Prisma Client queried Atlas.");
  } catch (error) {
    console.error("FAILED:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();
