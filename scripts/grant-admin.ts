import { z } from "zod";
import { disconnectAppClient } from "@/lib/server/db/tx";
import { grantAdminByCommand } from "@/lib/server/services/community-extras";

// B15 (FR-16): makes the first admin of a new database. The person signs up and confirms their email on the site
// first, then whoever holds the server runs (docs/runbook.md, "First admin"):
//   npm run admin:grant -- someone@example.com "reason"
//   docker compose run --rm --no-deps worker node --conditions=react-server dist/grant-admin.mjs <email> "<reason>"
// Connects as ceyliving_app like the worker. Prints the user id and outcome only.

const args = z.tuple([z.email(), z.string().trim().min(3).max(200)]);

async function main() {
  const parsed = args.safeParse(process.argv.slice(2));
  if (!parsed.success) {
    console.error('Usage: admin:grant <email> "<reason, 3 to 200 characters>"');
    process.exitCode = 2;
    return;
  }
  const [email, reason] = parsed.data;
  console.log(JSON.stringify(await grantAdminByCommand(email, reason)));
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Granting admin failed.");
    process.exitCode = 1;
  })
  .finally(disconnectAppClient);
