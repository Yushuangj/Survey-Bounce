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
  const backup = process.argv.includes("--backup");
  const log = path.join(__dirname, "public.log");
  fs.writeFileSync(log, new Date().toISOString() + "\n");
  function report(data) {
    process.stdout.write(data);
    fs.appendFileSync(log, data);
  }
  console.log(
    "Publish via " + (backup ? "localhost.run" : "Cloudflare") + "? Type YES and press Enter.",
  );
  process.stdin.once("data", (answer) => {
    if (String(answer).trim().toUpperCase() !== "YES") {
      report("Cancelled. No public URL created. Type YES to confirm.\n");
      process.exit(1);
    }
    process.stdin.pause();
    tunnel = spawn(
      backup ? path.join(process.env.SystemRoot, "System32", "OpenSSH", "ssh.exe") : path.join(__dirname, "cloudflared.exe"),
      backup ? ["-F", "none", "-T", "-o", "BatchMode=yes", "-o", "IdentityAgent=none",
        "-o", "PubkeyAuthentication=no", "-o", "StrictHostKeyChecking=yes",
        "-o", "UserKnownHostsFile=localhost.run.keys", "-o", "GlobalKnownHostsFile=none",
        "-o", "ExitOnForwardFailure=yes", "-o", "ServerAliveInterval=20",
        "-R", "80:127.0.0.1:8787", "nokey@localhost.run"] :
      ["tunnel", "--no-autoupdate", "--url", "http://127.0.0.1:8787"],
      { cwd: __dirname, stdio: ["ignore", "pipe", "pipe"], windowsHide: true },
    );
    tunnel.stdout.on("data", report);
    tunnel.stderr.on("data", report);
    tunnel.on("error", (error) => report(error.message + "\n"));
    tunnel.on("close", (code, signal) => {
      report("\nTunnel disconnected (" + (signal ?? code) + "). See public.log in the game folder.\n");
      process.exit(1);
    });
  });
}
