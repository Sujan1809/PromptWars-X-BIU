import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function resolveDatabaseUrl(): string | undefined {
  const configured = process.env.DATABASE_URL;
  // On Vercel serverless, the project root is read-only; /tmp is the writable location for SQLite.
  if (
    process.env.VERCEL &&
    (!configured || configured.startsWith("file:./"))
  ) {
    return "file:/tmp/dev.db";
  }
  return configured;
}

const resolvedUrl = resolveDatabaseUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(resolvedUrl ? { datasources: { db: { url: resolvedUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
