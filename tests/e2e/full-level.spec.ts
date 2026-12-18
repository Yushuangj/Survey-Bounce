import { guide } from "../pilot";
import { expect, test } from "@playwright/test";
test("surveys nine areas using only keyboard and mouse", async ({ page }) => {
  test.setTimeout(900000);
  const keys = new Set<string>();
  const setKeys = async (next: string[]) => {
    for (const key of keys)
      if (!next.includes(key)) {
        await page.keyboard.up(key);
        keys.delete(key);
      }
    for (const key of next)
      if (!keys.has(key)) {
        await page.keyboard.down(key);
        keys.add(key);
      }
  };
  const fast = !process.env.REALTIME;
  if (fast) {
    const at = new Date("2026-01-01T00:00:00Z");
    await page.clock.install({ time: at });
    await page.clock.pauseAt(new Date(+at + 1000));
  }
  await page.goto(process.env.GL_RUN ? "/?render=gl" : "/");
  if (fast)
    for (let tries = 0; tries < 40; tries++) {
      await page.clock.runFor(96);
      if (await page.locator("[data-action=start]").count()) break;
      await page.waitForTimeout(50);
    }
  await page.locator("[data-action=start]").waitFor({ timeout: 5000 });
  await page.keyboard.press("Enter");
  const seen = new Set<number>();
  let failures = 0,
    prev = "",
    ultimate = false;
  for (let i = 0; i < 9000; i++) {
    if (fast) await page.clock.fastForward(96);
    else await page.waitForTimeout(86);
    const s = await page.evaluate(() => window.__GAME_DEBUG__!.snapshot());
    if (s.mode === "victory") {
      await setKeys([]);
      console.log("victory", s.elapsed, s.throws, s.returns, s.taken);
      expect(seen.size).toBe(9);
      expect(ultimate).toBe(true);
      expect(s.returns).toBeGreaterThan(0);
      await page.keyboard.press("r");
      if (fast) await page.clock.runFor(80);
      await expect(page.locator("#game-status")).toContainText("playing");
      return;
    }
    if (s.mode === "defeat") {
      console.log("retry", s.stage, s.wave, s.enemyHp);
      expect(++failures).toBeLessThan(8);
      await setKeys([]);
      await page.keyboard.press("r");
      continue;
    }
    const id = s.stage + "-" + s.wave;
    if (id !== prev) {
      console.log(id, s.elapsed, s.health, s.energy);
      prev = id;
    }
    if (!seen.has(s.stage) && s.fighting && !s.transition) {
      seen.add(s.stage);
      await page.screenshot({
        path:
          "output/06/" +
          (process.env.GL_RUN ? "gl-" : "") +
          "area-" +
          s.stage +
          ".png",
      });
    }
    if (s.gate) await page.keyboard.press("e");
    const a = guide(s);
    await setKeys(a.keys);
    if (a.ult) await page.keyboard.press("Space");
    if (s.ultimateRemainingMs && s.stage < 4) ultimate = true;
    if (a.dash) await page.keyboard.press("ShiftLeft");
    if (a.fire) {
      const x = a.aim.x - s.cameraX,
        y = a.aim.y - s.cameraY;
      if (x >= 0 && x < 1280 && y >= 0 && y < 720) await page.mouse.click(x, y);
    } else if (a.spin) await page.keyboard.press("f");
  }
  throw new Error("Did not finish all areas");
});
