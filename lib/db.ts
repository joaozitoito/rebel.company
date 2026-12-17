import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

// Um client só, mesmo com hot reload do next dev.
const global = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  global.prisma ?? new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

if (process.env.NODE_ENV !== "production") global.prisma = db;
