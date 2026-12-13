const fs = require("node:fs"),
  path = require("node:path");
const { spawn } = require("node:child_process");
const stopFile = path.join(__dirname, "stop.request");
if (process.argv.includes("--stop")) {
  fs.writeFileSync(stopFile, String(Date.now()));
  process.exit(0);
}
const start = Date.now();
process.env.PORT = "8787";
require("./server.cjs");
let tunnel;
function stop() {
  if (tunnel) tunnel.kill();
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {
  if (fs.existsSync(stopFile) && Number(fs.readFileSync(stopFile)) > start)
    stop();
}, 500);
console.log(
  "Open http://127.0.0.1:8787/#arena and create a room. Keep this window open. Press Ctrl+C to stop.",
);
if (process.argv.includes("--public")) {
  console.log(
    "Publish this game with a temporary public URL? Type YES and press Enter.",
  );
  process.stdin.once("data", (answer) => {
    if (String(answer).trim() !== "YES") return stop();
    tunnel = spawn(
      path.join(__dirname, "cloudflared.exe"),
      ["tunnel", "--no-autoupdate", "--url", "http://127.0.0.1:8787"],
      { stdio: "inherit", windowsHide: true },
    );
    tunnel.on("exit", () => {
      console.log("Tunnel closed");
      process.exit(0);
    });
  });
}
