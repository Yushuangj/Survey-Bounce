import { expect, test } from "@playwright/test";

test("renders the final game without console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });

  await page.goto("/?test=1");
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForTimeout(1500);
  const snapshot = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(snapshot.assetMode).toBe("painted");
  expect(errors).toEqual([]);
});
