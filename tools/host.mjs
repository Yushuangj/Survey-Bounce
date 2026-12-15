import { build } from "vite";
import { cpSync, copyFileSync, mkdirSync, realpathSync } from "node:fs";
const dir = "output/052/host";
mkdirSync(dir, { recursive: true });
await build({
  configFile: false,
  publicDir: false,
  build: {
    ssr: "server/main.ts",
    target: "node24",
    outDir: dir,
    emptyOutDir: false,
    rollupOptions: {
      external: ["ws"],
      output: { format: "cjs", entryFileNames: "server.cjs" },
    },
  },
});
copyFileSync("node_modules/phaser/LICENSE.md", dir + "/PHASER-LICENSE.md");
copyFileSync("src/game/systems/sounds/CREDITS.md", dir + "/AUDIO-CREDITS.md");
copyFileSync("output/052/Survey-Bounce.html", dir + "/Survey-Bounce.html");
cpSync(realpathSync("node_modules/ws"), dir + "/node_modules/ws", {
  recursive: true,
  dereference: true,
});
cpSync("host", dir, { recursive: true });
if (process.platform === "win32")
  copyFileSync(process.execPath, dir + "/node.exe");
