const { chromium } = require("@playwright/test");
const { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch();
  try {
    for (const width of [1280, 1920]) {
      const p = await b.newPage({
        viewport: { width, height: (width * 9) / 16 },
        offline: true,
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("request", (r) => {
        if (r.url().startsWith("http")) errors.push(r.url());
      });
      await p.goto(pathToFileURL("output/05/Survey-Bounce.html").href);
      await p.waitForTimeout(500);
      await p.screenshot({ path: "output/05/title-" + width + ".png" });
      await p.locator("[data-action=start]").click({ timeout: 2500 });
      await p.waitForTimeout(400);
      const click = () => p.mouse.click(width * 0.78, (width * 9) / 32);
      await click();
      await p.waitForTimeout(235);
      await p.keyboard.press("f");
      await p.waitForTimeout(120);
      await p.screenshot({ path: "output/05/wind-" + width + ".png" });
      await p.keyboard.press("Escape");
      for (const k of ["flash", "shake", "volume-", "music-", "ambience-"])
        await p.locator('[data-action="' + k + '"]').click({ timeout: 2500 });
      await p.waitForTimeout(150);
      for (const id of ["flash", "shake"]) await p.locator("#" + id).click();
      for (const [id, val] of Object.entries({
        volume: "05",
        music: "03",
        ambience: "03",
      })) {
        if ((await p.locator("#" + id).textContent()) !== val)
          throw Error("Mixer " + id);
      }
      await p.keyboard.press("Escape");
      await p.waitForTimeout(200);
      await p.evaluate(() => {
        window.framesList = [];
        const a = (t) => {
          window.framesList.push(t);
          requestAnimationFrame(a);
        };
        requestAnimationFrame(a);
      });
      await p.keyboard.down("d");
      for (let i = 0; i < 14; i++) {
        if (i % 2 === 0) await click();
        if (i === 5) await p.keyboard.up("d");
        if (i === 12) await p.keyboard.press("f");
        await p.waitForTimeout(470);
      }
      console.log(
        width,
        errors,
        await p.evaluate(() => {
          const f = window.framesList,
            ms = f
              .slice(1)
              .map((t, i) => t - f[i])
              .sort((a, b) => a - b);
          return {
            fps: (ms.length * 1000) / (f.at(-1) - f[0]),
            frames: f.length,
            p95: ms[Math.floor(ms.length * 0.95)],
            over34: ms.filter((v) => v > 34).length,
            resolution: document.querySelector("canvas").width,
            mode: document.querySelector("#game-status").textContent,
          };
        }),
      );
      if (
        errors.length ||
        (await p.locator("#game-status").textContent()) !== "playing"
      )
        throw Error("Offline smoke test failed");
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
