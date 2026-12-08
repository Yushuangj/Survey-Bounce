import { expect, test } from "@playwright/test";

test("damages an enemy once per spin and grants energy", async ({ page }) => {
  await page.goto("/?test=1");
  await page.evaluate(() =>
    window.__GAME_DEBUG__!.startScenario("spin-hit"),
  );
  const before = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  await page.keyboard.press("KeyF");
  await page.waitForTimeout(700);
  const after = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(after.energy - before.energy).toBe(2);
  expect(before.enemyHp - after.enemyHp).toBe(2);
});

test("boomerang damages a target and grants one energy", async ({ page }) => {
  await page.goto("/?test=1");
  await page.evaluate(() =>
    window.__GAME_DEBUG__!.startScenario("throw-hit"),
  );
  await page.locator("canvas").click({ position: { x: 900, y: 360 } });
  await page.waitForTimeout(420);
  const after = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(after.enemyHp).toBe(2);
  expect(after.energy).toBe(1);
});
