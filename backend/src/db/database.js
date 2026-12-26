import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__prisma = prisma;
}

export async function initDatabase() {
  await prisma.$connect();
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
      score: typeof score === 'number' ? Math.round(score) : null,
      ip: ip ? String(ip) : null,
    },
  });
}
