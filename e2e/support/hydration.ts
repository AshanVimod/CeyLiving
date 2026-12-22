import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Waits until React has hydrated `target` (default: the page's first form in main). The server-rendered form is
 * replaced when React takes over, so text typed before then is lost. React marks the elements it owns with
 * `__reactFiber…` properties.
 */
export async function hydrated(page: Page, target: Locator = page.locator("main form").first()): Promise<void> {
  await expect
    .poll(() => target.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))), {
      timeout: 20_000,
    })
    .toBe(true);
}
