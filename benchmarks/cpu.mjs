import { createServer } from "vite";
import fs from "node:fs";
import assert from "node:assert/strict";
const v = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const engines = [];
  for (const root of ["/output/051/base/src05", ""]) {
    const { Run } = await v.ssrLoadModule(root + "/src/game/core/Run.ts");
    const { Enemy } = await v.ssrLoadModule(
      root + "/src/game/core/Encounter.ts",
    );
    engines.push((n) => {
      const r = new Run();
      r.stage = 1;
      r.retry();
      r.p = { x: 4130, y: 365 };
      r.health.tryDamage = () => false;
      r.enemies = Array.from(
        { length: n },
        (_, i) =>
          new Enemy(
            i + 1,
            "melee",
            4130 + ((137 * i) % 760) - 380,
            365 + ((71 * i) % 460) - 230,
            999,
          ),
      );
      return r;
    });
  }
  const output = [];
  for (const n of [10, 50, 100, 200, 500]) {
    const cpu = process.cpuUsage();
    for (let rep = 0; rep < 3; rep++) {
      const runs = engines.map((make) => make(n));
      const times = [[], []];
      for (let i = 0; i < 240; i++) {
        for (const k of [(i + rep) % 2, 1 - ((i + rep) % 2)]) {
          const r = runs[k],
            start = performance.now();
          r.advance(5);
          if (i >= 40) times[k].push(performance.now() - start);
        }
      }
      assert.deepEqual(
        ...runs.map((r) => r.enemies.map((e) => [e.x, e.y, e.angle, e.hp])),
      );
      const metrics = times.map((row) => {
        const a = row.slice().sort((a, b) => a - b);
        return {
          mean: a.reduce((x, y) => x + y, 0) / a.length,
          p95: a[189],
          p99: a[197],
        };
      });
      output.push({
        n,
        rep,
        metrics,
        times,
        checks: runs[1].candidates,
        oldChecks: (n * (n - 1)) / 2,
        cpu: process.cpuUsage(cpu),
      });
      console.log(
        n,
        rep,
        metrics.map((m) => m.mean.toFixed(4)),
      );
    }
  }
  fs.writeFileSync("output/051/cpu.json", JSON.stringify(output));
} finally {
  await v.close();
}
