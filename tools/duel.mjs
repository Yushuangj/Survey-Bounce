import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
const dir = "output/052/",
  host = dir + "host/";
const server = spawn(
  process.platform === "win32" ? host + "node.exe" : process.execPath,
  [host + "server.cjs"],
  { env: { ...process.env, PORT: "8799" }, windowsHide: true },
);
server.stderr.pipe(process.stderr);
await Promise.race([
  once(server.stdout, "data"),
  once(server, "exit").then(() => {
    throw Error("server failed");
  }),
]);
const b = await chromium.launch({ channel: "chromium" });
try {
  const pages = await Promise.all([b.newPage(), b.newPage()]);
  const [a, z] = pages;
  let bad = [];
  for (const p of pages) {
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => {
      console.log(String(e));
      bad.push(e.message);
    });
    await p.addInitScript(() => {
      const Native = WebSocket;
      window.WebSocket = class extends Native {
        constructor(...args) {
          super(...args);
          window.sock = this;
          this.addEventListener("message", (e) => {
            const m = JSON.parse(e.data);
            if (m.world) window.snap = m.world;
          });
        }
      };
    });
    await p.goto("http://127.0.0.1:8799/?render=gl#arena");
  }
  for (const p of pages)
    assert.equal(
      await p.locator("canvas[data-backend]").getAttribute("data-backend"),
      "webgl2",
    );
  await a.click("#create");
  const code =
    (await a.innerText("h2")).match(/\d{6}/)?.[0] ??
    (await a.locator("h2").filter({ hasText: /房间/ }).innerText()).slice(-6);
  await z.fill("#code", code);
  await z.click("#join");
  await a.click("#ready");
  await z.click("#ready");
  await a.waitForFunction(() => window.snap?.time >= 0);
  await a.keyboard.down("d");
  await z.keyboard.down("a");
  await delay(900);
  await a.keyboard.down("w");
  await z.keyboard.down("s");
  await delay(1400);
  await a.keyboard.up("w");
  await z.keyboard.up("s");
  await delay(1300);
  await a.keyboard.up("d");
  await z.keyboard.up("a");
  await a.mouse.click(950, 355);
  await z.mouse.click(330, 355);
  await delay(220);
  await a.screenshot({ path: dir + "arena.jpg", quality: 92 });
  await a.keyboard.press("f");
  await z.keyboard.press("Shift");
  await z.evaluate(() => window.sock.close());
  await delay(1800);
  await z.waitForFunction(
    () => window.snap?.time > 5000 && window.sock.readyState === 1,
  );
  assert.equal(await z.locator("#back").count(), 0);
  await z
    .locator("canvas")
    .nth(2)
    .evaluate((el) =>
      el.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext(),
    );
  await z.waitForSelector("canvas[data-backend=canvas]");
  assert.equal(await z.evaluate(() => window.sock.readyState), 1);
  console.log("arena fallback preserved socket");
  await z.reload();
  await z.waitForFunction(
    () => window.snap?.time > 5000 && window.sock.readyState === 1,
  );
  await z.keyboard.press("Escape");
  await z.locator('[data-opt="level"]').selectOption("1");
  assert.equal(await z.locator('[data-opt="air"]').isChecked(), false);
  await z.locator('[data-opt="voice"]').fill("0");
  await z.screenshot({ path: dir + "arena-settings.jpg" });
  await z.click("#close");
  console.log("reconnected", await a.evaluate(() => window.snap.time));
  if (process.argv.includes("--full")) {
    let last = -1;
    while (true) {
      const w = await a.evaluate(() => window.snap);
      if (w.winner !== null) {
        console.log(
          "final",
          w.time,
          w.winner,
          w.players.map((p) => [p.score, p.deaths, p.farm, p.kills]),
        );
        break;
      }
      if (w.time >= last + 30000) {
        last = w.time;
        console.log("elapsed", w.time);
      }
      if (w.time > 308000) throw Error("timeout");
      for (const [i, p] of pages.entries()) {
        const me = w.players[i];
        if (me.respawn) continue;
        const targets = [...w.mobs, w.players[1 - i]].filter((t) => t.hp > 0);
        const d = (t) => Math.hypot(t.x - me.x, t.y - me.y);
        const t = targets.sort((a, b) => d(a) - d(b))[0];
        if (!t) continue;
        const dx = t.x - me.x,
          dy = t.y - me.y;
        for (const [key, active] of Object.entries({
          w: dy < -80,
          s: dy > 80,
          a: dx < -80,
          d: dx > 80,
        }))
          await p.keyboard[active && d(t) > 210 ? "down" : "up"](key);
        const x = Math.max(
            12,
            Math.min(1260, t.x - Math.max(0, Math.min(1920, me.x - 640))),
          ),
          y = Math.max(
            12,
            Math.min(700, t.y - Math.max(0, Math.min(1280, me.y - 360))),
          );
        if (me.energy >= 25) await p.keyboard.press("Space");
        if (me.coins >= 60)
          await p.keyboard.press(String(1 + (Math.floor(w.time / 4000) % 4)));
        if (!me.disc) await p.mouse.click(x, y);
        else if (!me.f && Math.hypot(me.disc.x - t.x, me.disc.y - t.y) < 100)
          await p.keyboard.press("f");
      }
      await delay(250);
    }
    await z.waitForFunction(() => window.snap.winner !== null);
    assert.equal(
      await a.evaluate(() => window.snap.winner),
      await z.evaluate(() => window.snap.winner),
    );
    await a.screenshot({ path: dir + "result.jpg" });
    await a.click("#ready");
    await z.click("#ready");
    await a.waitForFunction(
      () =>
        window.snap.time < 0 &&
        window.snap.players.every((p) => !p.score && !p.coins),
    );
    console.log("rematch ok");
  }
  assert.deepEqual(bad, []);
} finally {
  await b.close();
  server.kill();
}
