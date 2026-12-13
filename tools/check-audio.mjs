import { build } from "vite";
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const res = await build({
  configFile: false,
  build: {
    write: false,
    minify: false,
    lib: {
      entry: "src/game/systems/AudioController.ts",
      name: "Sound",
      formats: ["iife"],
    },
  },
});
const file = path.resolve(".cache/sound03/test.html");
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(
  file,
  "<body>Go<script>" +
    res[0].output[0].code +
    ";window.a=new Sound.AudioController();</script></body>",
);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ offline: true });
  page.on("console", (msg) => console.log(msg.text()));
  page.on("pageerror", (msg) => console.error(msg));
  await page.goto(pathToFileURL(file).href);
  await page.mouse.click(30, 10);
  await page.waitForFunction(() => a.bank && a.tracks[0] && a.tracks[1], null, {
    timeout: 5000,
  });
  console.log(
    await page.evaluate(async () => {
      const wait = (t) => new Promise((r) => setTimeout(r, t));
      const must = (b, s) => {
        if (!b) throw Error(s);
      };
      const c = a.context;
      const original = c.createBufferSource.bind(c),
        live = new Set();
      c.createBufferSource = () => {
        const s = original();
        live.add(s);
        s.addEventListener("ended", () => live.delete(s));
        return s;
      };
      const analyzer = c.createAnalyser();
      a.buses.effects.connect(analyzer);
      const energy = () => {
        let f = new Float32Array(1024);
        analyzer.getFloatTimeDomainData(f);
        return Math.max(...f.map(Math.abs));
      };
      a.setVolume(10);
      a.setMusic(6);
      a.setAmbience(4);
      a.update(true, 0, "outbound", -320, 0, false);
      a.play("throw");
      await wait(300);
      let pan = a.flight.stereo.pan.value,
        pitch = a.flight.source.playbackRate.value;
      must(energy() > 0.001 && pan < -0.6, "outbound signal");
      a.update(true, 0, "returning", 310, 0, true);
      await wait(120);
      let pan2 = a.flight.stereo.pan.value,
        pitch2 = a.flight.source.playbackRate.value;
      must(pan2 > 0.6 && pitch2 > pitch && a.variants.has("turn"), "turn");
      a.update(true, 4, "ready", 0, 0, false);
      must(!a.flight && a.theme.source.buffer === a.tracks[1], "boss");
      await wait(110);
      for (let k of "catch hit double dash break enemyShot enemyWindup enemyDeath playerDamage slam ultimateStart ultimateEnd heal spin".split(
        " ",
      ))
        a.play(k);
      must(a.voices.size === 12, "cap");
      await wait(80);
      must(a.theme.level.gain.value < 0.15, "duck");
      a.play("defeat");
      a.update(false, 4, "ready", 0, 0, false);
      await wait(130);
      must(live.size === 1 && a.ending, "death");
      a.update(true, 0, "ready", 0, 0, false);
      await wait(120);
      must(live.size === 2, "reset");
      a.update(false, 0, "ready", 0, 0, false);
      await wait(120);
      must(live.size === 0, "pause");
      a.update(true, 0, "ready", 0, 0, false);
      a.play("victory");
      await wait(140);
      must(energy() > 0.001, "victory");
      let report = {
        pan,
        pan2,
        pitch,
        pitch2,
        bank: a.bank.duration,
        tracks: a.tracks.map((b) => b.duration),
      };
      a.destroy();
      await wait(20);
      must(c.state === "closed", "destroy");
      return report;
    }),
  );
} finally {
  await browser.close();
}
