// B15 (D5): `npm run e2e:local` runs the end-to-end journey against a local production stack: a production build
// (`next build` + `next start`, NODE_ENV=production) and the worker, on a fresh, empty database, with
// DEPLOY_ENVIRONMENT=local so the development stand-ins work (Turnstile test keys, Mailpit, local photo storage, the
// PayHere stand-in: lib/env.ts standInAllowed). Needs Docker (`npm run db:up`: PostgreSQL and Mailpit).
//   npm run e2e:local                 build, start, run the journey, stop
//   npm run e2e:local -- --no-build   reuse the last build in .next-e2e (the database is still recreated)
//   npm run e2e:local -- --serve      start the stack and keep it running (Ctrl+C stops it), no journey
//   npm run e2e:local -- --headed     extra arguments go to `playwright test`
// Nothing here is secret: the secrets are generated for each run and the database is thrown away.
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const root = path.resolve(import.meta.dirname, "..");
const bin = (name) => path.join(root, "node_modules", ".bin", process.platform === "win32" ? `${name}.cmd` : name);
const args = process.argv.slice(2);
const skipBuild = args.includes("--no-build");
const serveOnly = args.includes("--serve");
const playwrightArgs = args.filter((arg) => arg !== "--no-build" && arg !== "--serve");

const PORT = 3100;
const SITE_URL = `http://127.0.0.1:${PORT}`;
const DATABASE = "ceyliving_e2e";
const secret = () => randomBytes(32).toString("base64");

// The local dev database's users (infra/docker-compose.dev.yml), pointed at the throwaway database.
const devEnv = fs.existsSync(path.join(root, ".env.local"))
  ? fs.readFileSync(path.join(root, ".env.local"), "utf8")
  : "";
const fromDevEnv = (key, fallback) => devEnv.match(new RegExp(`^${key}=(.+)$`, "m"))?.[1].trim() ?? fallback;
const withDatabase = (url, name) => Object.assign(new URL(url), { pathname: `/${name}` }).toString();
const migratorUrl = fromDevEnv(
  "DATABASE_MIGRATION_URL",
  "postgresql://ceyliving_migrator:ceyliving_dev_migrator@localhost:15432/ceyliving",
);
const appUrl = fromDevEnv("DATABASE_URL", "postgresql://ceyliving_app:ceyliving_dev_app@localhost:15432/ceyliving");

const env = {
  ...process.env,
  NODE_ENV: "production",
  DEPLOY_ENVIRONMENT: "local",
  NEXT_DIST_DIR: ".next-e2e",
  SITE_URL,
  INTERNAL_APP_URL: SITE_URL,
  DATABASE_URL: withDatabase(appUrl, DATABASE),
  DATABASE_MIGRATION_URL: withDatabase(migratorUrl, DATABASE),
  BETTER_AUTH_SECRET: secret(),
  CACHE_REFRESH_SECRET: secret(),
  FIELD_ENCRYPTION_KEY: secret(),
  IP_HASH_KEY: secret(),
  // Cloudflare's always-pass test keys (lib/env.ts TURNSTILE_TEST_KEYS) and the PayHere stand-in (PAYHERE_DEV_KEYS).
  TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
  TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
  PAYHERE_MODE: "sandbox",
  PAYHERE_MERCHANT_ID: "1200000",
  PAYHERE_MERCHANT_SECRET: "ceyliving-dev-only-payhere-merchant-secret",
  PAYHERE_NOTIFY_URL: `${SITE_URL}/api/payments/payhere/notify`,
  PAYHERE_APP_ID: "",
  PAYHERE_APP_SECRET: "",
  STORAGE_DRIVER: "local",
  LOCAL_UPLOADS_DIR: ".data/e2e-uploads",
  NEXT_PUBLIC_IMAGE_BASE_URL: "/dev-uploads",
  EMAIL_DRIVER: "smtp",
  SMTP_URL: "smtp://127.0.0.1:1025",
  ENABLE_DEMO_LOGIN: "false",
  LOG_LEVEL: process.env.LOG_LEVEL ?? "warn",
  NEXT_TELEMETRY_DISABLED: "1",
};

function run(command, commandArgs, extra = {}) {
  console.log(`> ${path.basename(command)} ${commandArgs.join(" ")}`);
  const result = spawnSync(command, commandArgs, {
    cwd: root,
    env: { ...env, ...extra },
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) throw new Error(`${path.basename(command)} ${commandArgs[0]} failed (${result.status}).`);
}

async function recreateDatabase() {
  const client = new pg.Client({ connectionString: withDatabase(migratorUrl, "postgres") });
  await client.connect();
  try {
    await client.query(`DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`);
    await client.query(`CREATE DATABASE ${DATABASE}`);
  } finally {
    await client.end();
  }
}

const children = [];
function start(name, command, commandArgs) {
  const child = spawn(command, commandArgs, {
    cwd: root,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  });
  const log = fs.createWriteStream(path.join(root, "test-results", `e2e-${name}.log`));
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  child.on("exit", (code) => {
    if (!stopping) console.error(`[${name}] exited with code ${code} (see test-results/e2e-${name}.log)`);
  });
  children.push(child);
  return child;
}

let stopping = false;
function stopAll() {
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    // Windows: the shell wraps each process, so end the whole tree.
    if (process.platform === "win32")
      spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    else child.kill("SIGTERM");
  }
}

async function waitForReady(timeoutMs = 120_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      const response = await fetch(`${SITE_URL}/api/ready`);
      if (response.ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`The site did not become ready at ${SITE_URL}/api/ready (see test-results/e2e-web.log).`);
}

async function main() {
  fs.mkdirSync(path.join(root, "test-results"), { recursive: true });
  fs.rmSync(path.join(root, env.LOCAL_UPLOADS_DIR), { recursive: true, force: true });
  run("docker", ["compose", "-f", "infra/docker-compose.dev.yml", "up", "-d", "--wait"]);
  await recreateDatabase();
  run(bin("prisma"), ["migrate", "deploy"]);
  run(bin("tsx"), ["worker/migrate-cli.ts"]);
  run(bin("tsx"), ["--conditions=react-server", "scripts/categories-sync.ts"]);
  if (!skipBuild) run(bin("next"), ["build"]);
  start("web", bin("next"), ["start", "-H", "127.0.0.1", "-p", String(PORT)]);
  start("worker", bin("tsx"), ["--conditions=react-server", "worker/index.ts"]);
  await waitForReady();
  if (serveOnly) {
    console.log(`Local production stack on ${SITE_URL} (Mailpit http://127.0.0.1:8025). Ctrl+C stops it.`);
    await new Promise(() => {});
  }
  run(bin("playwright"), ["test", ...playwrightArgs], {
    BASE_URL: SITE_URL,
    E2E_TARGET: "local",
    MAILPIT_URL: "http://127.0.0.1:8025",
  });
}

process.on("SIGINT", () => {
  stopAll();
  process.exit(130);
});
main()
  .then(() => {
    stopAll();
    process.exit(0);
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    stopAll();
    process.exit(1);
  });
