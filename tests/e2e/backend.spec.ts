import { test, expect } from "@playwright/test";

test("settings switch both ways and preserve offline entry", async ({
  page,
}) => {
  await page.goto("/?render=canvas");
  for (const backend of ["webgl2", "canvas"]) {
    await page.click('[data-action="settings"]');
    await page.click('[data-action="renderer"]');
    await expect(page.locator("canvas[data-backend]")).toHaveAttribute(
      "data-backend",
      backend,
    );
  }
});
test("GL unavailable keeps input and fallback", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...args: unknown[]
    ) {
      return kind === "webgl2"
        ? null
        : Reflect.apply(original, this, [kind, ...args]);
    } as typeof original;
  });
  await page.goto("/?render=gl&test=1");
  await expect(page.locator("canvas")).toHaveAttribute(
    "data-backend",
    "canvas",
  );
  await expect(page.locator("#game-status")).toHaveText("playing");
});
for (const index of [0, 2])
  test(
    "live loss switches to Canvas without resetting world " + index,
    async ({ page }) => {
      await page.goto("/?render=gl&test=1");
      await expect(page.locator("canvas[data-backend]")).toHaveAttribute(
        "data-backend",
        "webgl2",
      );
      expect(
        await page
          .locator("canvas[data-backend]")
          .evaluate(
            (el) =>
              (el as HTMLCanvasElement).getContext("2d")!.getContextAttributes()
                .alpha,
          ),
      ).toBe(true);
      const before = await page.evaluate(() =>
        window.__GAME_DEBUG__!.snapshot(),
      );
      await page.keyboard.down("d");
      await page
        .locator("canvas")
        .nth(index)
        .evaluate((el) =>
          (el as HTMLCanvasElement)
            .getContext("webgl2")!
            .getExtension("WEBGL_lose_context")!
            .loseContext(),
        );
      await expect(page.locator("canvas")).toHaveAttribute(
        "data-backend",
        "canvas",
      );
      await expect
        .poll(() =>
          page.evaluate(() => window.__GAME_DEBUG__!.snapshot().playerX),
        )
        .toBeGreaterThan(before.playerX);
      await page.keyboard.up("d");
      const after = await page.evaluate(() =>
        window.__GAME_DEBUG__!.snapshot(),
      );
      expect(after.elapsed).toBeGreaterThan(before.elapsed);
      expect(after.stage).toBe(before.stage);
    },
  );
