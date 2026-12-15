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
    ["/output/052/base/src05", ""].map(async (root) => {
      const { Run } = await server.ssrLoadModule(
        root + "/src/game/core/Run.ts",
      );
      const { debugApi } = await server.ssrLoadModule(
        root + "/src/game/debug.ts",
      );
      return { Run, debugApi };
    }),
  );
  // Compare full snapshots for inputs unaffected by forward compensation.
  const stationary = versions.map(({Run,debugApi})=>{
    const r=new Run()
    const dbg=debugApi(()=>r,()=>r.status,()=>{},{x:0,y:0})
    const hash=createHash("sha256")
    for(let i=0;i<1800;i++){
      if(i%210===0)r.queue({x:r.p.x+360,y:r.p.y})
      if(i===100)r.spinRequest=true
      if(i===360)r.dashRequest=true
      if(i===590){r.skill.addActualDamage(25);r.ultRequest=true}
      r.advance(5)
      const {lockedRange,throwOrigin,...world}=dbg.snapshot()
      hash.update(JSON.stringify(world))
    }
    return hash.digest("hex")
  })
  assert.equal(stationary[0],stationary[1])
  writeFileSync("output/052/standing.json",JSON.stringify(stationary))
  const results = [];
  for (const dt of [115, 133, 150]) {
    const tape = [],
      expected = [];
    for (const [index, { Run, debugApi }] of [versions[1],versions[1]].entries()) {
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
        if (!index) {
          const a = guide(s);
          // Alternate the boss approach after failed attempts to avoid repeating a lethal path.
          if (s.stage === 4 && deaths && a.fire && deaths % 3 === 1)
            a.keys = [];
          if (s.stage === 4 && deaths % 3 === 2 && !a.dash) {
            const angle = Math.atan2(a.aim.y - s.playerY, a.aim.x - s.playerX);
            const d = Math.hypot(a.aim.y - s.playerY, a.aim.x - s.playerX);
            if (d < 315)
              a.keys = [
                Math.sin(angle) > 0 ? "a" : "d",
                Math.cos(angle) > 0 ? "s" : "w",
              ];
          }
          tape.push(s.mode === "defeat" ? null : a);
        }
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
    writeFileSync("output/052/tape-" + dt + ".json", JSON.stringify(tape));
  }
  console.log(results);
  writeFileSync("output/052/replay.json", JSON.stringify(results, null, 2));
  assert.equal(results.length, 3);
} finally {
  await server.close();
}
