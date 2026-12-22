import { expect, test, type Browser, type Page } from "@playwright/test";
import { grantAdmin, person, runId, setUpAuthenticator, signIn, signUp } from "./support/accounts";
import { hydrated } from "./support/hydration";
import { payOnPayHere } from "./support/payhere";
import { photo } from "./support/photos";
import { stagingAdmin, target, addAccessHeaders } from "./support/target";

// B15 (backend plan 16, "End to end"): the whole marketplace journey in a real browser, against a production build.
// One test, one story: each step needs the one before. Every step names the rules it proves.
//   npm run e2e:local      local production stack (scripts/e2e-local.mjs)
//   npm run e2e:staging    staging (README, "End-to-end journey")

async function newPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  await addAccessHeaders(context);
  return context.newPage();
}

/** Picks a file for the photo slot whose button is `button` (components/seller/photo-upload.tsx) and waits for READY. */
async function uploadPhoto(page: Page, button: RegExp, file: string) {
  const ready = page.getByText("Photo ready.");
  const before = await ready.count();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: button }).first().click();
  await (await chooser).setFiles(file);
  await expect(ready).toHaveCount(before + 1, { timeout: 60_000 });
}

/** The form whose submit button is `submitLabel`. */
function formWith(page: Page, submitLabel: string) {
  return page.locator("form").filter({ has: page.getByRole("button", { name: submitLabel }) });
}

test("B15 the marketplace journey: sign up, sell, buy, deliver, review, ask, report, hide", async ({
  browser,
  request,
}) => {
  const seller = person("seller", `Nimal Perera ${runId}`);
  const buyer = person("buyer", `Kumari Silva ${runId}`);
  const shopName = `E2E Masks ${runId}`;
  const itemTitle = `Kolam mask ${runId}`;

  const sellerPage = await newPage(browser);
  const buyerPage = await newPage(browser);
  const adminPage = await newPage(browser);

  await test.step("AU-01 a maker signs up and confirms the email (Mailpit)", async () => {
    await signUp(sellerPage, request, seller, true);
  });

  await test.step("FR-2a RULE-A1 SEC-07 the maker applies to open a shop, with photos of their work", async () => {
    await sellerPage.goto("/sell/apply");
    await sellerPage.getByLabel("Full name").fill(seller.name);
    await sellerPage.getByLabel("Mobile number").fill("0771234567");
    await sellerPage.getByText("An individual maker").click();
    await sellerPage.getByLabel("Proposed shop name").fill(shopName);
    await sellerPage.getByLabel("Your craft").fill("Hand-carved and painted kaduru wood masks");
    await sellerPage.getByRole("checkbox", { name: "Wood Carvings" }).check();
    await sellerPage
      .getByLabel("Your story")
      .fill("I learned to carve masks from my father in Ambalangoda and paint each one by hand with natural colours.");
    for (const [i, colour] of [
      { r: 180, g: 60, b: 40 },
      { r: 40, g: 120, b: 80 },
      { r: 30, g: 60, b: 150 },
    ].entries())
      await uploadPhoto(sellerPage, new RegExp(`^Choose photo ${i + 1}$`), await photo(`work-${i + 1}`, colour));
    await sellerPage.getByLabel("Address line 1").fill("12 Temple Road");
    await sellerPage.getByLabel("City or town").fill("Ambalangoda");
    await sellerPage.getByLabel("District").selectOption("Galle");
    await sellerPage.locator('input[name="acceptTerms"]').check();
    await sellerPage.getByRole("button", { name: "Send application" }).click();
    await sellerPage.waitForURL(/\/sell\/apply\/submitted/);
  });

  const admin =
    target === "local" ? person("admin", `Dilani Admin ${runId}`) : { name: "Staging admin", ...stagingAdmin() };

  await test.step("AU-02 FR-16 an admin signs in with two steps (local: signs up, admin:grant, sets up the app)", async () => {
    if (target === "local") {
      await signUp(adminPage, request, admin);
      grantAdmin(admin);
      await signIn(adminPage, admin, "/admin");
      await setUpAuthenticator(adminPage, admin, "/admin");
    } else {
      await signIn(adminPage, admin, "/admin");
    }
    await expect(adminPage).toHaveURL(/\/admin/);
  });

  await test.step("RULE-A2 SEC-A9 the admin approves the application and a draft shop is created", async () => {
    await adminPage.goto("/admin/applications");
    await adminPage
      .getByRole("link", { name: new RegExp(shopName) })
      .first()
      .click();
    await adminPage.getByRole("button", { name: "Approve", exact: true }).click();
    await adminPage.getByRole("button", { name: "Approve and create shop" }).click();
    await expect(
      adminPage
        .locator("span")
        .filter({ hasText: /^Approved$/ })
        .first(),
    ).toBeVisible();
  });

  await test.step("AU-02 AU-04 the new seller signs in again and sets up two-step sign-in", async () => {
    await signIn(sellerPage, seller, "/seller");
    await setUpAuthenticator(sellerPage, seller, "/seller");
    await expect(sellerPage.getByRole("heading", { name: "Set up your shop" })).toBeVisible();
  });

  await test.step("FR-2b SEC-07 B11 the seller completes the shop profile and adds payout details", async () => {
    await sellerPage.goto("/seller/shop");
    await hydrated(sellerPage);
    await sellerPage.getByLabel("Dispatch time").fill("Ships in 2 to 4 days");
    await sellerPage.getByLabel("Return policy").fill("Returns accepted within 3 days if the mask arrives damaged.");
    await uploadPhoto(sellerPage, /^Choose logo$/, await photo("logo", { r: 200, g: 150, b: 40 }));
    await sellerPage.getByRole("group", { name: /Logo/ }).getByLabel("Description").fill("A painted mask");
    await uploadPhoto(sellerPage, /^Choose banner$/, await photo("banner", { r: 90, g: 40, b: 20 }));
    await sellerPage
      .getByRole("group", { name: /Banner/ })
      .getByLabel("Description")
      .fill("The workshop bench");
    const profile = formWith(sellerPage, "Save shop profile");
    await profile.getByRole("button", { name: "Save shop profile" }).click();
    await expect(sellerPage.getByRole("status").filter({ hasText: "Shop saved." })).toBeVisible();

    const payout = formWith(sellerPage, "Save payout details");
    await payout.getByLabel("Account holder’s name").fill(seller.name);
    await payout.getByLabel("Bank").fill("Bank of Ceylon");
    await payout.getByLabel("Branch").fill("Ambalangoda");
    await payout.getByLabel("Account number").fill("0071234567");
    await payout.getByRole("button", { name: "Save payout details" }).click();
    await expect(sellerPage.getByRole("status").filter({ hasText: "Payout details saved." })).toBeVisible();
    // B11: only the last four digits ever come back to the browser.
    await sellerPage.reload();
    await expect(sellerPage.getByText(/Bank of Ceylon •••• 4567/)).toBeVisible();
    expect(await sellerPage.content()).not.toContain("0071234567");
  });

  await test.step("FR-3 RULE-S3 SEC-07 the seller posts an item with a photo; it waits for review", async () => {
    await sellerPage.goto("/seller/products/new");
    await hydrated(sellerPage);
    await sellerPage.getByRole("textbox", { name: /^Title/ }).fill(itemTitle);
    await sellerPage.getByRole("combobox", { name: /^Category/ }).selectOption({ label: "Wood Carvings" });
    await sellerPage
      .getByRole("textbox", { name: /^Description/ })
      .fill("A kolam dance mask carved from kaduru wood and painted by hand with natural pigments in Ambalangoda.");
    await sellerPage.getByRole("checkbox", { name: "Wood", exact: true }).check();
    await sellerPage.getByRole("checkbox", { name: "Traditional", exact: true }).check();
    await uploadPhoto(sellerPage, /^Choose photo 1$/, await photo("item", { r: 160, g: 30, b: 30 }));
    await sellerPage.getByRole("textbox", { name: "Photo 1 description" }).fill("The front of the mask");
    await sellerPage.getByRole("textbox", { name: "Option 1 price" }).fill("4500");
    await sellerPage.getByRole("textbox", { name: "Option 1 stock" }).fill("3");
    await sellerPage.getByRole("button", { name: "Submit for sale" }).click();
    await expect(sellerPage.getByRole("status").filter({ hasText: /^Submitted\./ })).toBeVisible();
  });

  await test.step("FR-8 SEC-A9 the admin approves the item, and the shop goes live with it", async () => {
    await adminPage.goto("/admin/products");
    const row = adminPage.getByRole("listitem").filter({ hasText: itemTitle });
    await row.getByRole("button", { name: "Approve", exact: true }).click();
    await adminPage.getByRole("dialog").getByRole("button", { name: "Approve", exact: true }).click();
    await expect(adminPage.getByRole("listitem").filter({ hasText: itemTitle })).toHaveCount(0);
  });

  let itemUrl = "";
  let orderNumber = "";
  const question = `Is the paint on this mask safe for a child's room? (${runId})`;
  const answer = `Yes, I use natural pigments and a water-based varnish. (${runId})`;

  await test.step("AU-01 a buyer signs up, finds the item and adds it to the cart", async () => {
    await signUp(buyerPage, request, buyer);
    // BE-09: approving the item refreshed the cached catalogue, so search finds it straight away.
    await buyerPage.goto(`/search?q=${encodeURIComponent(runId)}`);
    await buyerPage
      .getByRole("link", { name: new RegExp(itemTitle) })
      .first()
      .click();
    await buyerPage.waitForURL(/\/p\//);
    itemUrl = new URL(buyerPage.url()).pathname;
    await expect(buyerPage.getByRole("heading", { name: itemTitle })).toBeVisible();
    await hydrated(buyerPage);
    await buyerPage.getByRole("button", { name: "Add to cart" }).click();
    await buyerPage.goto("/cart");
    await expect(buyerPage.getByText(itemTitle).first()).toBeVisible();
  });

  await test.step("BR-06 BR-09 PAY-02 PAY-03 PAY-04 the buyer checks out and pays (sandbox card / signed notice)", async () => {
    await buyerPage.getByRole("link", { name: "Go to checkout" }).click();
    await buyerPage.waitForURL(/\/checkout/);
    await hydrated(buyerPage);
    await buyerPage.getByLabel("Full name").fill(buyer.name);
    await buyerPage.getByLabel("Mobile number").fill("0712345678");
    await buyerPage.getByLabel("Address line 1").fill("45 Lake Drive");
    await buyerPage.getByLabel("City").fill("Kandy");
    await buyerPage.locator("#district").selectOption("Kandy");
    const paid = await payOnPayHere(buyerPage, request, () =>
      buyerPage.getByRole("button", { name: "Place order" }).click(),
    );
    await buyerPage.waitForURL(/\/checkout\/result/);
    // BR-09: only PayHere's notification marks the order paid; the result page waits for it.
    await expect(buyerPage.getByRole("heading", { name: "Thank you, it’s paid" })).toBeVisible({ timeout: 60_000 });
    await expect(buyerPage.getByText("We received LKR 4,950")).toBeVisible(); // 4,500 + 450 delivery
    orderNumber =
      paid.orderNumber ??
      (
        await buyerPage
          .getByText(/CM-\d{4}-/)
          .first()
          .innerText()
      ).match(/CM-[\w-]+/)![0];
  });

  await test.step("BR-08 BR-14 the seller accepts the order and marks it dispatched", async () => {
    await sellerPage.goto("/seller/orders");
    await sellerPage
      .getByRole("link", { name: new RegExp(orderNumber) })
      .first()
      .click();
    await hydrated(sellerPage);
    await sellerPage.getByRole("button", { name: "Accept order" }).click();
    await expect(sellerPage.getByRole("button", { name: "Mark dispatched" })).toBeVisible();
    await sellerPage.getByLabel("Courier").fill("Pronto Lanka");
    await sellerPage.getByLabel("Tracking number").fill(`PL${runId}`.slice(0, 20));
    await sellerPage.getByRole("button", { name: "Mark dispatched" }).click();
    await expect(sellerPage.getByText(/dispatched/i).first()).toBeVisible();
  });

  await test.step("BR-17 the buyer confirms delivery and leaves a verified review", async () => {
    await buyerPage.goto(`/account/orders/${orderNumber}`);
    await hydrated(buyerPage);
    await buyerPage.getByRole("button", { name: "I received this" }).click();
    await expect(buyerPage.getByText("Delivered", { exact: true })).toBeVisible();
    await buyerPage.getByText("Write a review").click();
    await buyerPage.getByRole("radio", { name: "5 stars" }).check({ force: true });
    await buyerPage.getByLabel("Your review (optional)").fill(`Beautifully carved and arrived well packed. (${runId})`);
    await buyerPage.getByRole("button", { name: "Post review" }).click();
    await expect(buyerPage.getByText("You reviewed this (5 of 5).")).toBeVisible();
  });

  await test.step("FR-11 RULE-Q1 the buyer asks the maker a question and the seller answers it", async () => {
    await buyerPage.goto(itemUrl);
    await hydrated(buyerPage);
    await buyerPage.getByLabel("Your question").fill(question);
    await buyerPage.getByRole("button", { name: "Ask the maker" }).click();
    await expect(buyerPage.getByText(/^Question sent\./)).toBeVisible();

    await sellerPage.goto("/seller/questions");
    const item = sellerPage.getByRole("listitem").filter({ hasText: question });
    await hydrated(sellerPage, item.locator("form").first());
    await item.getByLabel("Your answer").fill(answer);
    await item.getByRole("button", { name: "Post answer" }).click();
    await expect(sellerPage.getByText(answer).first()).toBeVisible();

    await buyerPage.goto(itemUrl);
    await expect(buyerPage.getByText(answer)).toBeVisible();
  });

  await test.step("FR-13 RULE-M1 the buyer reports the answer, and the admin hides it from the item page", async () => {
    const reportButton = buyerPage.getByRole("button", { name: "Report this answer" });
    await hydrated(buyerPage, reportButton);
    await reportButton.click();
    const dialog = buyerPage.getByRole("dialog");
    await dialog.getByLabel("Reason").selectOption({ index: 1 });
    await dialog.getByLabel("Details (optional)").fill("End-to-end test report.");
    await dialog.getByRole("button", { name: "Send report" }).click();
    await expect(dialog.getByText("Thanks for reporting.")).toBeVisible();

    // The report is listed for the admins, who act on the post from the moderation queue.
    await adminPage.goto("/admin/reports");
    await expect(adminPage.getByText(answer).first()).toBeVisible();
    await adminPage.goto("/admin/moderation?type=ANSWER&filter=reported");
    const post = adminPage.getByRole("listitem").filter({ hasText: answer });
    const hide = post.getByRole("button", { name: "Hide", exact: true });
    await hydrated(adminPage, hide);
    await hide.click();
    const confirm = adminPage.getByRole("dialog");
    await confirm.getByLabel("Reason").fill("Hidden by the end-to-end test.");
    await confirm.getByRole("button", { name: "Hide post" }).click();
    // Hiding resolves its open reports, so it leaves the "reported" list and appears under "hidden".
    await expect(post).toHaveCount(0);
    await adminPage.goto("/admin/moderation?type=ANSWER&filter=hidden");
    await expect(
      adminPage.getByRole("listitem").filter({ hasText: answer }).getByRole("button", { name: "Restore" }),
    ).toBeVisible();

    await buyerPage.goto(itemUrl);
    await expect(buyerPage.getByText(question)).toBeVisible();
    await expect(buyerPage.getByText(answer)).toHaveCount(0);
  });
});
