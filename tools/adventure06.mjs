import { build } from "vite";
await build({
  configFile: false,
  build: { ssr: "tools/adventure06.ts", outDir: "output/06/sim" },
});
await import("../output/06/sim/adventure06.js");
