import { spawnSync } from "node:child_process";
import path from "node:path";
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { hydrated } from "./hydration";
import { linkIn, waitForEmail } from "./mailpit";
import { baseUrl, mailpitUrl, target } from "./target";
import { freshTotp } from "./totp";

// B15: the people of one journey run. Every address and name carries the run id, so runs never collide and a
// staging run's accounts are easy to find (and delete) afterwards.

export const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export type Person = { name: string; email: string; password: string; totpKey?: string; lastCode?: string };

export function person(role: string, name: string): Person {
  // Mailpit catches every address, so the domain only has to be valid; .test is never a real domain (RFC 2606).
  return { name, email: `e2e-${runId}-${role}@ceyliving-e2e.test`, password: `E2e-${runId}-Pw!${role}9` };
}

/** AU-01: sign up on /register (Turnstile's test widget passes by itself), then open the link from the email. */
export async function signUp(page: Page, request: APIRequestContext, who: Person, seller = false) {
  await page.goto(seller ? "/register?seller=1" : "/register");
  await hydrated(page);
  await page.getByRole("textbox", { name: /^Full name/ }).fill(who.name);
  await page.getByRole("textbox", { name: /^Email/ }).fill(who.email);
  await page.getByRole("textbox", { name: /^Password/ }).fill(who.password);
  await waitForTurnstile(page);
  await page.getByRole("button", { name: seller ? "Create account and continue" : "Create account" }).click();
  await expect(page.getByText(`Check ${who.email} for a link`)).toBeVisible();
  const email = await waitForEmail(request, mailpitUrl(), who.email, /confirm/i);
  await page.goto(linkIn(email, baseUrl));
}

/** Cloudflare's widget fills a hidden token field when it has passed. */
export async function waitForTurnstile(page: Page) {
  await expect(page.locator('input[name="cf-turnstile-response"]').first()).toHaveValue(/.+/, { timeout: 30_000 });
}

/** Signs in with the password, and the authenticator code when the account has one (AU-02). */
export async function signIn(page: Page, who: Person, next = "/account") {
  await page.goto(`/signin?next=${encodeURIComponent(next)}`);
  await hydrated(page);
  await page.getByRole("textbox", { name: /^Email/ }).fill(who.email);
  await page.getByRole("textbox", { name: /^Password/ }).fill(who.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  if (who.totpKey) {
    await page.waitForURL(/\/signin\/two-step/);
    who.lastCode = await freshTotp(who.totpKey, who.lastCode);
    await page.getByLabel("Code from your app").fill(who.lastCode);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  }
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"));
}

/**
 * AU-02: sets up the authenticator app from /account/two-step, reading the typed key the page shows, and keeps the
 * recovery codes screen moving. Leaves the browser on a two-step session.
 */
export async function setUpAuthenticator(page: Page, who: Person, next: string) {
  await page.goto(`/account/two-step?next=${encodeURIComponent(next)}`);
  const password = page.locator('input[name="password"]');
  if (await password.count()) await password.first().fill(who.password);
  await page.getByRole("button", { name: "Set up an authenticator app" }).click();
  const key = page.getByText(/^[A-Z2-7]{4}( [A-Z2-7]{1,4}){3,}$/).first();
  await expect(key).toBeVisible();
  who.totpKey = (await key.innerText()).replace(/\s/g, "");
  who.lastCode = await freshTotp(who.totpKey);
  await page.getByLabel("Code from your app").fill(who.lastCode);
  await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
  await expect(page.getByRole("list", { name: "Recovery codes" })).toBeVisible();
  await page.getByRole("link", { name: /saved them, continue/ }).click();
  await page.waitForURL((url) => url.pathname.startsWith(next));
}

/**
 * B15 (D4): local only. Makes `who` an admin with the real ops command, as the runbook's "First admin" does on a new
 * database. On staging the admin already exists (E2E_ADMIN_*).
 */
export function grantAdmin(who: Person) {
  if (target !== "local") throw new Error("grantAdmin runs only against the local stack.");
  // node + tsx's CLI directly (no shell), so the arguments reach the command exactly as given.
  const result = spawnSync(
    process.execPath,
    [
      path.join("node_modules", "tsx", "dist", "cli.mjs"),
      "--conditions=react-server",
      "scripts/grant-admin.ts",
      who.email,
      `E2E journey ${runId}`,
    ],
    { encoding: "utf8" },
  );
  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain('"outcome":"granted"');
}
