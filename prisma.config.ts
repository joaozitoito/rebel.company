import { defineConfig } from "prisma/config";

// Prisma 7 não lê .env sozinho; o Node 24 lê (o Next já lê o dele).
try {
  process.loadEnvFile();
} catch {}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
