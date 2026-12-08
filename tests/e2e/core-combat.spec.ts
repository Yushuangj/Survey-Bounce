import { expect, test } from "@playwright/test";

test("supports movement throw catch and dash", async ({ page }) => {
  await page.goto("/");
  await page.locator("canvas").click({ position: { x: 640, y: 360 } });
  const initial = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(250);
  await page.keyboard.up("KeyD");
  const moved = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(moved.playerX).toBeGreaterThan(initial.playerX);
  await page.mouse.click(900, 360);
  await page.waitForTimeout(100);
  expect(
    (await page.evaluate(() => window.__GAME_DEBUG__!.snapshot()))
      .boomerangPhase,
  ).not.toBe("ready");
  await page.keyboard.press("ShiftLeft");
  await page.waitForTimeout(150);
  expect(
    (await page.evaluate(() => window.__GAME_DEBUG__!.snapshot()))
      .dashCooldownMs,
  ).toBeGreaterThan(0);
});
