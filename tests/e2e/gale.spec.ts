import { test, expect } from "@playwright/test";
test("visual settings and muted voice survive reload independently", async ({
  page,
}) => {
  await page.goto("/");
  await page.click("[data-action=settings]");
  const level = page.locator('[data-opt="level"]');
  await level.selectOption("0");
  await expect(page.locator('[data-opt="echo"]')).not.toBeChecked();
  await page.locator('[data-opt="light"]').fill("0.8");
  await expect(level).toHaveValue("4");
  await page.locator('[data-opt="voice"]').fill("0");
  await page.reload();
  await page.click("[data-action=settings]");
  await expect(page.locator('[data-opt="light"]')).toHaveValue("0.8");
  await expect(page.locator('[data-opt="voice"]')).toHaveValue("0");
  await expect(level).toHaveValue("4");
  await page.screenshot({ path: "output/052/options.jpg" });
});
