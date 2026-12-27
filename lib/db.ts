import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

// Um client só, mesmo com hot reload do next dev.
const global = globalThis as unknown as { prisma?: PrismaClient };

// Na Netlify o endereço do banco vem pronto; DATABASE_URL é pra rodar fora dela.
const connectionString = process.env.DATABASE_URL ?? process.env.NETLIFY_DB_URL;

export const db =
  global.prisma ?? new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

if (process.env.NODE_ENV !== "production") global.prisma = db;
