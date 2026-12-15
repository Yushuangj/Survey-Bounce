import { build } from "vite";
import { chromium } from "@playwright/test";
import fs from "node:fs";
import { resolve } from "node:path";
const dir = "output/052/measure/";
fs.mkdirSync(dir, { recursive: true });
const mode = process.argv[2] || "visual",
  visual = mode === "visual",
  soak = mode === "soak",
  quick = mode === "quick";
// A running suite may be asked to finish after its current stage.
if (mode === "matrix" && fs.existsSync("output/052/pause-matrix")) {
  console.log("Matrix deferred by operator. No additional GPU work started.");
  process.exit(0);
}
const code = {};
for (const key of ["old", "current"]) {
  const root = key === "old" ? "output/052/base/src05/src" : "src";
  code[key] = (
    await build({
      configFile: false,
      logLevel: "silent",
      resolve: {
        alias: {
          "@game": resolve(root + "/game"),
          "@arena": resolve(root + "/arena"),
        },
      },
      build: {
        write: false,
        lib: { entry: "benchmarks/world.ts", name: "Bench", formats: ["iife"] },
      },
    })
  )[0].output[0].code;
}
const b = await chromium.launch(
  process.env.WINDOWED ? { headless: false } : { channel: "chromium" },
);
try {
  const { gpu } = await (
    await b.newBrowserCDPSession()
  ).send("SystemInfo.getInfo");
  const meta = {
    featureStatus: gpu.featureStatus,
    device: gpu.auxAttributes.glRenderer,
    canvas:
      gpu.featureStatus["2d_canvas"] ??
      gpu.featureStatus.canvas ??
      gpu.featureStatus.canvas_2d ??
      "unknown",
    webgl: gpu.featureStatus.webgl,
    browser: b.version(),
    headed: !!process.env.WINDOWED,
  };
  console.log(meta.device, meta.webgl, meta.headed);
  if (!/RTX 5060 Laptop/.test(meta.device) || meta.webgl !== "enabled")
    throw Error("hardware required");
  const cases = process.argv.slice(3);
  if (soak && !cases.length) cases.push("tour");
  if (mode === "matrix" && !cases.length)
    cases.push(
      "mob100",
      "arena",
      "zone0",
      "zone4",
      "zone1",
      "zone2",
      "zone3",
      "mob10",
      "mob50",
      "mob200",
      "mob500",
      "shot100",
      "shot300",
      "shot1000",
      "spin2",
      "spin6",
      "spin12",
    );
  for (const label of cases.length
    ? cases
    : ["zone0", "zone1", "zone2", "zone3", "zone4", "arena"])
    for (const res of (process.env.RES || "720").split(","))
      for (let i = 0; i < (visual || quick || soak ? 1 : 3); i++)
        for (const variant of soak
          ? ["gl"]
          : visual
            ? ["old", "canvas", "gl"]
            : i % 2
              ? ["gl", "old"]
              : ["old", "gl"]) {
          const width = res === "720" ? 1280 : 1920;
          const path = dir + [mode, label, res, i, variant].join("-");
          if (
            process.env.RESUME &&
            fs.existsSync(path + (visual ? ".png" : ".json"))
          )
            continue;
          const p = await b.newPage({
            viewport: { width, height: (width * 9) / 16 },
          });
          await p.addScriptTag({
            content: code[variant === "old" ? "old" : "current"],
          });
          if (soak) {
            fs.writeFileSync(path + ".ndjson", "");
            await p.exposeFunction("chunk", (rows) =>
              fs.appendFileSync(path + ".ndjson", JSON.stringify(rows) + "\n"),
            );
          }
          const args = {
            label,
            width,
            gl: variant !== "canvas",
            timers: mode === "matrix",
            auto: res === "auto",
            visual,
            warmup: quick ? 500 : 5000,
            duration: quick ? 2000 : soak ? 1800000 : 30000,
          };
          const result = await p.evaluate((args) => Bench.measure(args), args);
          if (visual)
            fs.writeFileSync(
              path + ".png",
              Buffer.from(result.split(",")[1], "base64"),
            );
          else
            fs.writeFileSync(
              path + ".json",
              JSON.stringify({ meta, args, ...result }),
            );
          console.log(path, result.frames?.length);
          await p.close();
        }
} finally {
  await b.close();
}
