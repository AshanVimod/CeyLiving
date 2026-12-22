import { expect, type APIRequestContext } from "@playwright/test";
import { accessHeadersFor } from "./target";

// B15 (D3): reads the run's own emails from Mailpit (local: npm run db:up; staging: mail-staging behind Access).
// API: GET /api/v1/search?query=…, GET /api/v1/message/{ID}.

type Summary = { ID: string; Subject: string; To: { Address: string }[] };

export async function waitForEmail(
  request: APIRequestContext,
  mailpitUrl: string,
  to: string,
  subject: RegExp,
  timeoutMs = 90_000,
): Promise<{ subject: string; text: string; html: string }> {
  let found: Summary | undefined;
  await expect
    .poll(
      async () => {
        const response = await request.get(`${mailpitUrl}/api/v1/search`, {
          params: { query: `to:"${to}"`, limit: 50 },
          headers: accessHeadersFor(mailpitUrl),
        });
        expect(response.ok(), `Mailpit search answered ${response.status()}`).toBe(true);
        const { messages } = (await response.json()) as { messages: Summary[] };
        found = messages.find((message) => subject.test(message.Subject));
        return Boolean(found);
      },
      { timeout: timeoutMs, intervals: [1_000, 2_000], message: `an email to ${to} matching ${subject}` },
    )
    .toBe(true);
  const message = await request.get(`${mailpitUrl}/api/v1/message/${found!.ID}`, {
    headers: accessHeadersFor(mailpitUrl),
  });
  const body = (await message.json()) as { Subject: string; Text: string; HTML: string };
  return { subject: body.Subject, text: body.Text, html: body.HTML };
}

/** The first link in the email that starts with `prefix` (the site's own address). */
export function linkIn(email: { text: string; html: string }, prefix: string): string {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = `${email.text}\n${email.html}`.match(new RegExp(`${escaped}[^\\s"'<>]+`));
  if (!match) throw new Error(`No link to ${prefix} in “${email.text.slice(0, 80)}…”`);
  return match[0].replace(/&amp;/g, "&");
}
