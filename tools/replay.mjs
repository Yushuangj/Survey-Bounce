import { createServer } from "vite";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
const server = await createServer({
  cacheDir: ".cache/replay",
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
try {
  const { guide } = await server.ssrLoadModule("/tests/pilot.ts");
  const versions = await Promise.all(
    ["/output/051/base/src05", ""].map(async (root) => {
      const { Run } = await server.ssrLoadModule(
        root + "/src/game/core/Run.ts",
      );
      const { debugApi } = await server.ssrLoadModule(
        root + "/src/game/debug.ts",
      );
      return { Run, debugApi };
    }),
  );
  const results = [];
  for (const dt of [115, 133, 150]) {
    const tape = [],
      expected = [];
    for (const [index, { Run, debugApi }] of versions.entries()) {
      const r = new Run(),
        dbg = debugApi(
          () => r,
          () => r.status,
          () => {},
          { x: 0, y: 0 },
        );
      let deaths = 0;
      const hash = createHash("sha256");
      for (let i = 0; i < 6000; i++) {
        r.advance(dt);
        const s = dbg.snapshot();
        const frame = {
          ...s,
          shots: s.shots.map(({ owner, ...shot }) => shot),
        };
        const serialized = JSON.stringify(frame);
        hash.update(serialized);
        if (!index) expected.push(serialized);
        else assert.equal(serialized, expected[i]);
        if (s.mode === "victory") {
          if (index)
            results.push({
              dt,
              steps: i + 1,
              deaths,
              ms: s.elapsed,
              digest: hash.digest("hex"),
            });
          break;
        }
        if (!index) tape.push(s.mode === "defeat" ? null : guide(s));
        const a = tape[i];
        if (a === null) {
          deaths++;
          r.retry();
          continue;
        }
        r.move = {
          x: +a.keys.includes("d") - a.keys.includes("a"),
          y: +a.keys.includes("s") - a.keys.includes("w"),
        };
        r.dashRequest = a.dash;
        r.spinRequest = a.spin;
        r.ultRequest = a.ult;
        if (a.fire) {
          r.aim = a.aim;
          r.queue(r.aim);
        }
      }
    }
    writeFileSync("output/051/tape-" + dt + ".json", JSON.stringify(tape));
  }
  console.log(results);
  writeFileSync("output/051/replay.json", JSON.stringify(results, null, 2));
  assert.equal(results.length, 3);
} finally {
  await server.close();
}
