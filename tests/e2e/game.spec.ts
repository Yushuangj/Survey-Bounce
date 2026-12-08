import { expect, test } from "@playwright/test";

test("loads the game canvas", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator("#game-status")).toContainText("loading");
});
