import { syncLaunchCategories } from "@/lib/server/db/load-seed";
import { createPrismaClient } from "@/lib/server/db/tx";

// B15: `npm run categories:sync` puts the launch categories (lib/data/categories.ts) into the database, inserting
// missing ones and updating the rest; it never deletes. A new staging or production database is migrated but never
// seeded, and items can't be posted without categories. The deploy's migrate step runs it every time
// (infra/deploy/migrate.sh), after the migrations. Runs as the schema owner, like the migrations. Safe to run again.

async function main() {
  const url = process.env.DATABASE_MIGRATION_URL;
  if (!url) throw new Error("DATABASE_MIGRATION_URL is not set: see .env.example.");
  const client = createPrismaClient(url);
  try {
    console.log(JSON.stringify({ categories: await syncLaunchCategories(client) }));
  } finally {
    await client.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "The category sync failed.");
  process.exitCode = 1;
});
