import { createHash } from "node:crypto";
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { target } from "./target";

// B15 (D2): paying for the order the way PayHere does.
// - local: PayHere can't reach 127.0.0.1, so the journey stands in for it. It catches the browser's form post to
//   sandbox.payhere.lk, checks the form (merchant, amount, hash: PAY-02), posts the notification PayHere would send,
//   signed with the stand-in merchant secret, to the form's notify_url (PAY-03), and sends the browser to return_url.
// - staging: the real sandbox page and PayHere's published sandbox test card; PayHere notifies through the tunnel.

const md5Upper = (value: string) => createHash("md5").update(value, "utf8").digest("hex").toUpperCase();

/** PayHere's published sandbox Visa (developers: "Sandbox test cards"). Not a real card. */
const SANDBOX_CARD = { number: "4916217501611292", expiry: "12/30", cvv: "123", name: "E2E Test" };

export async function payOnPayHere(page: Page, request: APIRequestContext, payButton: () => Promise<void>) {
  if (target === "local") return payLocally(page, request, payButton);
  return payOnSandbox(page, payButton);
}

async function payLocally(page: Page, request: APIRequestContext, payButton: () => Promise<void>) {
  const secret = process.env.PAYHERE_MERCHANT_SECRET;
  if (!secret) throw new Error("PAYHERE_MERCHANT_SECRET is not set (npm run e2e:local sets the stand-in).");
  const posted = new Promise<URLSearchParams>((resolve) => {
    void page.route("https://sandbox.payhere.lk/**", async (route) => {
      const form = new URLSearchParams(route.request().postData() ?? "");
      resolve(form);
      await route.fulfill({ status: 303, headers: { location: form.get("return_url") ?? "/" } });
    });
  });
  await payButton();
  const form = await posted;
  const field = (name: string) => form.get(name) ?? "";
  // PAY-02: the hash PayHere checks; the secret itself is never in the form.
  expect(field("hash")).toBe(
    md5Upper(field("merchant_id") + field("order_id") + field("amount") + field("currency") + md5Upper(secret)),
  );
  expect([...form.values()].join(" ")).not.toContain(secret);
  const notification = {
    merchant_id: field("merchant_id"),
    order_id: field("order_id"),
    payment_id: `E2E-${Date.now()}`,
    payhere_amount: field("amount"),
    payhere_currency: field("currency"),
    status_code: "2",
    method: "VISA",
    status_message: "Successfully completed the payment.",
  };
  const md5sig = md5Upper(
    notification.merchant_id +
      notification.order_id +
      notification.payhere_amount +
      notification.payhere_currency +
      notification.status_code +
      md5Upper(secret),
  );
  const response = await request.post(field("notify_url"), { form: { ...notification, md5sig } });
  expect(response.status()).toBe(200);
  // PAY-04: PayHere may send the same notification again; it changes nothing.
  expect((await request.post(field("notify_url"), { form: { ...notification, md5sig } })).status()).toBe(200);
  return { orderNumber: notification.order_id };
}

/** Unverified until staging exists: PayHere's sandbox page may name its fields differently (runbook, "E2E"). */
async function payOnSandbox(page: Page, payButton: () => Promise<void>) {
  await payButton();
  await page.waitForURL(/sandbox\.payhere\.lk/, { timeout: 60_000 });
  await page.getByText(/visa/i).first().click();
  const card = page.frameLocator("iframe").first();
  const field = async (label: RegExp, value: string) => {
    const inPage = page.getByLabel(label).or(page.getByPlaceholder(label));
    const target = (await inPage.count()) ? inPage : card.getByLabel(label).or(card.getByPlaceholder(label));
    await target.first().fill(value);
  };
  await field(/card ?number/i, SANDBOX_CARD.number);
  await field(/name/i, SANDBOX_CARD.name);
  await field(/expir|mm\s*\/\s*yy/i, SANDBOX_CARD.expiry);
  await field(/cvv|cvc|security/i, SANDBOX_CARD.cvv);
  await page.getByRole("button", { name: /pay/i }).last().click();
  await page.waitForURL((url) => !url.hostname.endsWith("payhere.lk"), { timeout: 120_000 });
  return { orderNumber: undefined };
}
