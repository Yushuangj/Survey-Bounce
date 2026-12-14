import { build } from "vite";
import { chromium } from "@playwright/test";
import fs from "node:fs";
import { resolve } from "node:path";
const paired = process.argv[3];
const version = process.argv[2] || "current",
  base = version === "base",
  soak = version === "soak";
const dir = "output/051/";
const result = await build({
  configFile: false,
  resolve: {
    alias: { "@game": resolve(base ? dir + "base/src05/src/game" : "src/game") },
  },
  build: {
    write: false,
    lib: { entry: "benchmarks/scene.ts", name: "Bench", formats: ["iife"] },
  },
});
const glCode =
  version === "gl"
    ? (
        await build({
          configFile: false,
          build: {
            write: false,
            lib: {
              entry: "src/game/TileBatch.ts",
              name: "Tiles",
              formats: ["iife"],
            },
          },
        })
      )[0].output[0].code
    : "";
const b = await chromium.launch({channel:"chromium"});
try {
  for (const mode of soak || paired ? ["720"] : ["720", "1080", "auto"]) {
    const width = mode === "720" ? 1280 : 1920;
    const p = await b.newPage({
      viewport: { width, height: (width * 9) / 16 },
    });
    await p.addScriptTag({ content: glCode + ";" + result[0].output[0].code });
    for (let i = 0; i < (soak || paired ? 1 : 3); i++) {
      const data = await p.evaluate(
        async ({ mode, soak }) => await Bench.profile(mode, soak),
        { mode, soak },
      );
      fs.writeFileSync(
        dir + (paired ? "paired-" : "") + version + mode + "-" + (paired || i) + ".json",
        JSON.stringify(data),
      );
      console.log(version, mode, i, data.fps, data.backend);
    }
    await p.close();
  }
} finally {
  await b.close();
}
