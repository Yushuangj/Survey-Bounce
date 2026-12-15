import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const dir = "output/052/";
const browser = await chromium.launch({ channel: "chromium" });
try {
  const size = { width: 1280, height: 720 };
  const p = await browser.newPage({
    viewport: size,
    recordVideo: { dir: dir + "demo", size },
  });
  await p.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...args) {
      if (dest === this.context.destination && !window.rec) {
        const audio = this.context.createMediaStreamDestination();
        connect.call(this, audio);
        window.rec = new MediaRecorder(audio.stream);
        window.chunks = [];
        window.rec.ondataavailable = (e) => window.chunks.push(e.data);
        window.offset = performance.now();
        window.rec.start();
      }
      return connect.call(this, dest, ...args);
    };
  });
  await p.goto(pathToFileURL(dir + "Survey-Bounce-WebGL.html").href);
  await p.click("[data-action=start]");
  const delay = (ms) => p.waitForTimeout(ms);
  const press = (k) => p.keyboard.press(k);
  await delay(450);
  await p.mouse.move(1050, 358);
  await p.keyboard.down("d");
  await delay(240);
  await p.mouse.click(1050, 358);
  await delay(570);
  await press("f");
  await delay(610);
  await press("Shift");
  await delay(430);
  await p.mouse.click(1050, 358);
  await delay(900);
  await p.keyboard.up("d");
  await p.keyboard.down("s");
  await press("Shift");
  await delay(240);
  await p.keyboard.up("s");
  await p.mouse.click(1000, 180);
  await delay(860);
  await p.keyboard.down("a");
  await press("Shift");
  await delay(300);
  await p.keyboard.up("a");
  await p.mouse.click(1000, 300);
  await delay(1250);
  await p.keyboard.down("d");
  await p.mouse.click(1050, 360);
  await delay(525);
  await press("f");
  await delay(420);
  await p.keyboard.up("d");
  await delay(620);
  const { audio, offset } = await p.evaluate(async () => {
    const data = await new Promise((resolve) => {
      window.rec.onstop = () => resolve(new Blob(window.chunks));
      window.rec.stop();
    });
    return {
      audio: Array.from(new Uint8Array(await data.arrayBuffer())),
      offset: window.offset / 1000,
    };
  });
  const video = p.video();
  await p.close();
  writeFileSync(dir + "demo/audio.webm", Buffer.from(audio));
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    await video.path(),
    "-itsoffset",
    String(offset),
    "-i",
    dir + "demo/audio.webm",
    "-map",
    "0:v",
    "-map",
    "1:a",
    "-c",
    "copy",
    dir + "Gale.webm",
  ]);
  await video.delete();
} finally {
  await browser.close();
}
