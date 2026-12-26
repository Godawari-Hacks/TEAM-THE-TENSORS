import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis;

function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    ssl: {
      rejectUnauthorized: false,
    },
  });

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma = globalForPrisma.__prisma || createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__prisma = prisma;
}

export async function initDatabase() {
  await prisma.$connect();
  console.log("Database connected successfully");
  return prisma;
}

export async function disconnectDatabase() {
  await prisma.$disconnect();
}

export async function appendAuditLog({
  action,
  userId = null,
  analysisId = null,
  engineMode = null,
  score = null,
  ip = null,
}) {
  return prisma.auditLog.create({
    data: {
      action,
      userId,
      analysisId,
      engineMode,
      score: typeof score === "number" ? Math.round(score) : null,
      ip: ip ? String(ip) : null,
    },
  });
}
