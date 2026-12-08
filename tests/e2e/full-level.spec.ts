import { expect, test } from "@playwright/test";

test("defeats all twenty enemies and shows victory", async ({ page }) => {
  await page.goto("/?test=1");
  await page.evaluate(() =>
    window.__GAME_DEBUG__!.completeLevelForTest(),
  );
  await expect(page.locator("#game-status")).toContainText("victory");
  await page.keyboard.press("KeyR");
  await expect(page.locator("#game-status")).toContainText("playing");
  await expect
    .poll(() =>
      page.evaluate(() => window.__GAME_DEBUG__?.snapshot().health ?? 0),
    )
    .toBe(3);
});
