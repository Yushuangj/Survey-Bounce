import { expect, test } from "@playwright/test";

test("shows defeat and restarts a fresh run", async ({ page }) => {
  await page.goto("/?test=1");
  await page.evaluate(() => window.__GAME_DEBUG__!.defeatForTest());
  await expect(page.locator("#game-status")).toContainText("defeat");
  await page.keyboard.press("KeyR");
  await expect(page.locator("#game-status")).toContainText("playing");
  await expect
    .poll(() =>
      page.evaluate(() => window.__GAME_DEBUG__?.snapshot().health ?? 0),
    )
    .toBe(3);
});

test("freezes cooldowns while paused", async ({ page }) => {
  await page.goto("/?test=1");
  await page.locator("canvas").click({ position: { x: 640, y: 360 } });
  await page.keyboard.press("ShiftLeft");
  await page.waitForTimeout(50);
  await page.keyboard.press("Escape");

  const before = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(before.paused).toBe(true);
  expect(before.dashCooldownMs).toBeGreaterThan(0);
  await page.waitForTimeout(350);
  const after = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(after.dashCooldownMs).toBe(before.dashCooldownMs);

  await page.keyboard.press("Escape");
  await expect
    .poll(() =>
      page.evaluate(() => window.__GAME_DEBUG__?.snapshot().paused ?? true),
    )
    .toBe(false);
});
