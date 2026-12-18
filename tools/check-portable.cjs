const { chromium } = require("@playwright/test");
const { pathToFileURL } = require("node:url");
(async () => {
  const canvas = process.argv.includes("--canvas");
  const b = await chromium.launch({ channel: "chromium" });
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
      await p.goto(
        pathToFileURL(
          canvas
            ? "output/06/Survey-Bounce.html"
            : "output/06/Survey-Bounce-WebGL.html",
        ).href,
      );
      await p.waitForTimeout(500);
      await p.screenshot({ path: "output/06/title-" + width + ".png" });
      await p.locator("[data-action=start]").click({ timeout: 2500 });
      await p.waitForTimeout(400);
      const top = await p
        .locator("canvas[data-backend]")
        .evaluate((el) => [
          el.dataset.backend,
          el.getContext("2d").getContextAttributes().alpha,
        ]);
      if (canvas ? top[0] !== "canvas" : top[0] !== "webgl2" || !top[1])
        throw Error("Missing GL or opaque foreground");
      const pixels = await p.screenshot({
        path: "output/06/scene-" + width + ".png",
      });
      const covered = await p.evaluate(async (bytes) => {
        const img = await createImageBitmap(
          new Blob([Uint8Array.from(atob(bytes), (s) => s.charCodeAt(0))]),
        );
        const c = document.createElement("canvas").getContext("2d");
        c.drawImage(img, 0, 0, 160, 90);
        return c
          .getImageData(0, 0, 160, 90)
          .data.filter((v, i) => i % 4 === 1 && v > 55).length;
      }, pixels.toString("base64"));
      if (covered < 8000) throw Error("Missing ground on composited screen");
      const click = () => p.mouse.click(width * 0.78, (width * 9) / 32);
      await click();
      await p.waitForTimeout(235);
      await p.keyboard.press("f");
      await p.waitForTimeout(120);
      await p.screenshot({ path: "output/06/wind-" + width + ".png" });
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
            resolution: document.querySelector("canvas[data-backend]").width,
            mode: document.querySelector("#game-status").textContent,
          };
        }),
      );
      const device = await p.evaluate(() => {
        const layer = Array.from(document.querySelectorAll("canvas")).find(
          (x) => x.getContext("webgl2"),
        );
        const gl = layer?.getContext("webgl2");
        const info = gl?.getExtension("WEBGL_debug_renderer_info");
        return info && gl
          ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
          : "unmeasured";
      });
      console.log("backend", top[0], device);
      await p.keyboard.press("q");
      await p.waitForTimeout(250);
      if (!(await p.innerText("#weapon")).includes("长枪"))
        throw Error("Weapon switch unavailable");
      await p.mouse.click(width * 0.74, width * 0.28);
      await p.waitForTimeout(105);
      await p.screenshot({
        path: "output/06/" + top[0] + "-" + width + "-offline.png",
      });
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
