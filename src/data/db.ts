import { PrismaClient } from '@prisma/client';

const global_ = globalThis as unknown as { prisma?: PrismaClient };
export const db = global_.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') global_.prisma = db;
