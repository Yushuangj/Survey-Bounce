import { WebSocket } from "ws";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const port = 8797;
const server = spawn(process.execPath, ["output/051/host/server.cjs"], {
  env: { ...process.env, PORT: String(port) },
  windowsHide: true,
});
server.stderr.pipe(process.stderr);
const result = [];
try {
  await once(server.stdout, "data");
  const open = async () => {
    const s = new WebSocket("ws://127.0.0.1:" + port + "/arena");
    await once(s, "open");
    return s;
  };
  const first = await open(),
    second = await open();
  const send = (s, m) => s.send(JSON.stringify(m));
  const seat = async (s, m) => {
    const reply = once(s, "message");
    send(s, m);
    return JSON.parse((await reply)[0]);
  };
  const { code } = await seat(first, { type: "create" });
  const join = await seat(second, { type: "join", code });
  assert.equal(join.id, 1);
  const third = await open();
  assert.equal((await seat(third, { type: "join", code })).type, "error");
  third.close();
  let latest,
    seq = 0,
    bytes = 0,
    frames = 0,
    rtt = 0;
  const times = new Map(),
    samples = [],
    drifts = [];
  let seed = 31;
  const jitter = () => {
    seed = (seed * 16807) % 2147483647;
    return rtt === 0
      ? 0
      : Math.max(0, rtt / 2 + 12 * (seed / 2147483647 - 0.5));
  };
  first.on("message", (buf) => {
    const msg = JSON.parse(buf);
    if (!msg.world) return;
    const w = msg.world;
    latest = w;
    bytes += buf.length;
    frames++;
    setTimeout(() => {
      const me = w.players[0];
      if (times.has(me.seq)) {
        const { at, pred } = times.get(me.seq);
        times.delete(me.seq);
        samples.push(performance.now() - at);
        drifts.push(Math.abs(me.y - pred));
      }
    }, jitter());
  });
  send(first, { type: "ready" });
  send(second, { type: "ready" });
  await sleep(3200);
  assert.ok(latest.time >= 0);
  for (rtt of [0, 50, 100, 150, 250]) {
    times.clear();
    samples.length = drifts.length = 0;
    bytes = frames = 0;
    const start = performance.now();
    for (let i = 0; i < 80; i++) {
      const y = i % 40 < 20 ? 1 : -1;
      const c = {
        type: "input",
        x: 0,
        y,
        ax: 500,
        ay: 900,
        seq: ++seq,
        time: performance.now(),
        key: "",
      };
      times.set(seq, {
        at: c.time,
        pred: latest.players[0].y + (y * 0.27 * rtt) / 2,
      });
      setTimeout(() => send(first, c), jitter());
      await sleep(50);
    }
    await sleep(400);
    const sec = (performance.now() - start) / 1000;
    samples.sort((x, y) => x - y);
    assert.ok(samples.length > 35);
    result.push({
      rtt,
      frames,
      bytesPerSec: bytes / sec,
      hz: frames / sec,
      medianAck: samples[samples.length >> 1],
      p95Ack: samples[Math.floor(samples.length * 0.95)],
      meanAbsProjectedError: drifts.reduce((a, b) => a + b, 0) / drifts.length,
      acks: samples.slice(),
    });
    console.log(rtt, frames, samples.length);
  }
  second.close();
  await sleep(700);
  const resumed = await open();
  assert.equal(
    (await seat(resumed, { type: "join", code, token: join.token })).id,
    1,
  );
  resumed.close();
  await sleep(30500);
  assert.equal(latest.winner, 0);
  first.close();
  writeFileSync("output/051/network.json", JSON.stringify(result, null, 2));
  console.log("full room, reconnect and 30 second forfeit passed");
} finally {
  server.kill();
}
