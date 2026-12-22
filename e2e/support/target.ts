import type { BrowserContext } from "@playwright/test";

// B15 (D6): where the journey runs. `local` = the stack scripts/e2e-local.mjs starts; `staging` = the real staging
// site behind Cloudflare Access. Settings come only from the environment (README, "End-to-end journey").

export const target = process.env.E2E_TARGET === "local" ? "local" : "staging";
export const baseUrl = new URL(process.env.BASE_URL!).origin;

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (README, "End-to-end journey").`);
  return value;
}

export const mailpitUrl = () => required("MAILPIT_URL").replace(/\/+$/, "");

/** Staging's admin, made once with `admin:grant` and given an authenticator app (runbook, "First admin"). */
export const stagingAdmin = () => ({
  email: required("E2E_ADMIN_EMAIL"),
  password: required("E2E_ADMIN_PASSWORD"),
  totpKey: required("E2E_ADMIN_TOTP_SECRET"),
});

/** Origins behind Cloudflare Access: the site and its Mailpit. Never PayHere, Turnstile or anything else. */
function protectedOrigins(): Set<string> {
  const origins = new Set<string>();
  if (target === "staging") {
    origins.add(baseUrl);
    if (process.env.MAILPIT_URL) origins.add(new URL(process.env.MAILPIT_URL).origin);
  }
  return origins;
}

/** The Access service-token headers for a request to `url`, and none for any other origin (they are a credential). */
export function accessHeadersFor(url: string): Record<string, string> {
  if (!protectedOrigins().has(new URL(url).origin)) return {};
  return {
    "CF-Access-Client-Id": required("CF_ACCESS_CLIENT_ID"),
    "CF-Access-Client-Secret": required("CF_ACCESS_CLIENT_SECRET"),
  };
}

/** Adds the Access headers to the browser's requests for the protected origins only (not extraHTTPHeaders). */
export async function addAccessHeaders(context: BrowserContext): Promise<void> {
  const origins = protectedOrigins();
  if (!origins.size) return;
  await context.route(
    (url) => origins.has(url.origin),
    (route) =>
      route.continue({ headers: { ...route.request().headers(), ...accessHeadersFor(route.request().url()) } }),
  );
}
