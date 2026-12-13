import { expect, test } from "@playwright/test";

test("supports movement throw catch and dash", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-action=start]").click();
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
test("world aim follows the cursor while the camera moves", async ({
  page,
}) => {
  await page.goto("/?test=1");
  await expect(page.locator("#game-status")).toContainText("playing");
  await page.mouse.move(780, 530);
  await page.keyboard.down("d");
  await page.waitForTimeout(430);
  const before = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  await page.mouse.click(780, 530);
  await page.waitForTimeout(180);
  const after = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  await page.keyboard.up("d");
  expect(after.cameraX).toBeGreaterThan(before.cameraX);
  expect(after.boomerangPhase).toBe("outbound");
  expect(after.throwOrigin.x).toBeGreaterThan(before.playerX);
  const a = Math.atan2(
    530 + before.cameraY - before.playerY,
    780 + before.cameraX - before.playerX,
  );
  const b = Math.atan2(
    after.boomerangY - after.throwOrigin.y,
    after.boomerangX - after.throwOrigin.x,
  );
  expect(Math.abs(a - b)).toBeLessThan(0.17);
});
test("pause mixer controls are independent", async ({ page }) => {
  await page.goto("/?test=1");
  await expect(page.locator("#game-status")).toContainText("playing");
  await page.keyboard.press("Escape");
  await page.locator('[data-action="music-"]').click();
  await expect(page.locator("#volume")).toHaveText("06");
  await expect(page.locator("#music")).toHaveText("03");
  await expect(page.locator("#ambience")).toHaveText("04");
  await page.locator('[data-action="ambience+"]').click();
  await expect(page.locator("#ambience")).toHaveText("05");
});
