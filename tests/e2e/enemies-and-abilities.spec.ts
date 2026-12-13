import { expect, test } from "@playwright/test";

test("damages an enemy once per spin and grants energy", async ({ page }) => {
  // Freeze between arranging the in-range disc and pressing F. A delayed
  // browser input can otherwise let the disc travel past the target.
  const start = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(+start + 1000));
  await page.goto("/?test=1");
  await page.clock.runFor(320);
  await expect(page.locator("#game-status")).toContainText("playing");
  await page.evaluate(() => window.__GAME_DEBUG__!.startScenario("spin-hit"));
  const before = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  await page.keyboard.press("KeyF");
  await page.clock.runFor(700);
  const after = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(after.spinHits - before.spinHits).toBe(1);
  expect(after.energy - before.energy).toBe(3);
  expect(before.enemyHp - after.enemyHp).toBe(3);
});

test("boomerang damages a target and grants one energy", async ({ page }) => {
  await page.goto("/?test=1");
  await page.evaluate(() => window.__GAME_DEBUG__!.startScenario("throw-hit"));
  await page.locator("canvas").click({ position: { x: 900, y: 360 } });
  await page.waitForTimeout(420);
  const after = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(after.enemyHp).toBe(2);
  expect(after.energy).toBe(1);
});

test("F teleports to the boomerang and spins for 0.2 seconds", async ({
  page,
}) => {
  await page.goto("/?test=1");
  await page.evaluate(() => window.__GAME_DEBUG__!.startScenario("spin-hit"));
  const before = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(before.boomerangY).toBeLessThan(before.playerY - 20);

  await page.keyboard.press("KeyF");
  await expect
    .poll(
      async () =>
        (await page.evaluate(() => window.__GAME_DEBUG__!.snapshot()))
          .spinRemainingMs,
    )
    .toBeGreaterThan(0);

  const during = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(during.playerY).toBeLessThan(before.playerY - 20);
  expect(during.spinRemainingMs).toBeLessThanOrEqual(200);

  await page.waitForTimeout(250);
  const after = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(after.spinRemainingMs).toBe(0);
});

test("shows a visible enemy hit effect", async ({ page }) => {
  await page.goto("/?test=1");
  await page.evaluate(() => window.__GAME_DEBUG__!.startScenario("throw-hit"));
  await page.locator("canvas").click({ position: { x: 900, y: 360 } });
  await expect
    .poll(
      async () =>
        (await page.evaluate(() => window.__GAME_DEBUG__!.snapshot()))
          .hitEffectCount,
    )
    .toBeGreaterThan(0);
});

test("slows a damaged enemy and restores its chase speed", async ({ page }) => {
  await page.goto("/?test=1");
  await page.evaluate(() =>
    window.__GAME_DEBUG__!.startScenario("enemy-hit-slow"),
  );

  await expect
    .poll(
      async () =>
        (await page.evaluate(() => window.__GAME_DEBUG__!.snapshot()))
          .firstEnemySpeed,
    )
    .toBeGreaterThan(0);

  const slowed = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(slowed.firstEnemySlowRemainingMs).toBeGreaterThan(0);
  expect(slowed.firstEnemySpeed).toBeGreaterThan(55);
  expect(slowed.firstEnemySpeed).toBeLessThanOrEqual(68);

  await expect
    .poll(
      async () =>
        (await page.evaluate(() => window.__GAME_DEBUG__!.snapshot()))
          .firstEnemySlowRemainingMs,
      { timeout: 1_000 },
    )
    .toBe(0);

  const recovered = await page.evaluate(() =>
    window.__GAME_DEBUG__!.snapshot(),
  );
  expect(recovered.firstEnemySpeed).toBeGreaterThan(100);
});

test("flashes an enemy body visibly when it is hit", async ({ page }) => {
  await page.goto("/?test=1");
  const flashing = await page.evaluate(() => {
    window.__GAME_DEBUG__!.startScenario("enemy-hit-slow");
    return window.__GAME_DEBUG__!.snapshot();
  });
  expect(flashing.firstEnemyFlashRemainingMs).toBeGreaterThan(0);
  expect(flashing.firstEnemyAlpha).toBeLessThan(0.6);

  await expect
    .poll(
      async () =>
        (await page.evaluate(() => window.__GAME_DEBUG__!.snapshot()))
          .firstEnemyAlpha,
    )
    .toBe(1);

  const restored = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(restored.firstEnemyFlashRemainingMs).toBe(0);
});

test("melee enemies enter a visible attack motion", async ({ page }) => {
  await page.goto("/?test=1");
  const attacking = await page.evaluate(() => {
    window.__GAME_DEBUG__!.startScenario("melee-attack");
    return window.__GAME_DEBUG__!.snapshot();
  });

  expect(attacking.firstEnemyAttackMotionRemainingMs).toBeGreaterThan(0);
  expect(attacking.enemyAttackEffectCount).toBeGreaterThan(0);
  expect(attacking.firstEnemyScaleX).not.toBe(1);

  await expect
    .poll(
      async () =>
        (await page.evaluate(() => window.__GAME_DEBUG__!.snapshot()))
          .firstEnemyAttackMotionRemainingMs,
    )
    .toBe(0);
});

test("ranged enemies recoil visibly while firing", async ({ page }) => {
  await page.goto("/?test=1");
  const attacking = await page.evaluate(() => {
    window.__GAME_DEBUG__!.startScenario("ranged-attack");
    return window.__GAME_DEBUG__!.snapshot();
  });

  expect(attacking.firstEnemyAttackMotionRemainingMs).toBeGreaterThan(0);
  expect(attacking.enemyAttackEffectCount).toBeGreaterThan(0);
  expect(attacking.firstEnemyScaleX).not.toBe(1);
  expect(attacking.projectileCount).toBe(1);
});

test("ranged projectiles fly straight and expire after their range", async ({
  page,
}) => {
  await page.goto("/?test=1");
  await page.evaluate(() =>
    window.__GAME_DEBUG__!.startScenario("ranged-shot"),
  );
  const before = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(before.projectileCount).toBe(1);
  expect(before.projectileVelocityX).toBeLessThan(0);
  expect(Math.abs(before.projectileVelocityY)).toBeLessThan(0.01);

  await page.keyboard.down("KeyS");
  await page.waitForTimeout(500);
  await page.keyboard.up("KeyS");
  const after = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
  expect(after.projectileX).toBeLessThan(before.projectileX - 80);
  expect(Math.abs(after.projectileY - before.projectileY)).toBeLessThan(2);
  expect(Math.abs(after.projectileVelocityY)).toBeLessThan(0.01);

  await expect
    .poll(
      async () =>
        (await page.evaluate(() => window.__GAME_DEBUG__!.snapshot()))
          .projectileCount,
      { timeout: 2_500 },
    )
    .toBe(0);
});
