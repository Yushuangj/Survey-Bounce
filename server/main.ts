import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes, randomInt } from "node:crypto";
import { networkInterfaces } from "node:os";
import { WebSocketServer, WebSocket } from "ws";
import { Arena } from "../src/arena/simulation";

const html = readFileSync(join(__dirname, "Survey-Bounce.html"));
const http = createServer((req, res) => {
  if (req.url?.split("?")[0] !== "/") {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(html);
});
const wss = new WebSocketServer({
  server: http,
  path: "/arena",
  maxPayload: 1024,
});
type Seat = {
  ws?: WebSocket;
  token: string;
  ready: boolean;
  until: number;
  alive: boolean;
};
type Room = {
  code: string;
  seats: Seat[];
  game?: Arena;
  last: number;
  next: number;
};
const rooms = new Map<string, Room>();
function send(ws: WebSocket | undefined, data: unknown) {
  if (ws?.readyState === WebSocket.OPEN && ws.bufferedAmount < 128 * 1024)
    ws.send(JSON.stringify(data));
}
function publish(r: Room) {
  const msg = {
    type: "state",
    connected: r.seats.map((s) => !!s.ws),
    ready: r.seats.map((s) => s.ready),
    world: r.game?.snapshot(),
  };
  for (const s of r.seats) send(s.ws, msg);
}
wss.on("connection", (ws) => {
  let r: Room | undefined,
    seat: Seat | undefined,
    count = 0,
    window = Date.now();
  const invalid = (text: string) => send(ws, { type: "error", text });
  ws.on("pong", () => {
    if (seat) seat.alive = true;
  });
  ws.on("message", (buf) => {
    if (Date.now() - window >= 1000) {
      count = 0;
      window = Date.now();
    }
    if (++count > 180) return;
    let m;
    try {
      m = JSON.parse(buf.toString());
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    if (!seat) {
      if (m.type === "create") {
        if (rooms.size >= 16) return invalid("房间已满");
        let code;
        do {
          code = String(randomInt(100000, 1000000));
        } while (rooms.has(code));
        r = { code, seats: [], last: 0, next: 0 };
        rooms.set(code, r);
      } else if (m.type === "join") r = rooms.get(m.code);
      if (!r) return invalid("找不到房间，请确认房间码");
      seat = r.seats.find(
        (s) => s.token === m.token && !s.ws && s.until > Date.now(),
      );
      if (!seat) {
        if (m.token || r.seats.length >= 2 || r.game)
          return invalid("房间已满或重连已过期");
        seat = {
          token: randomBytes(18).toString("hex"),
          ready: false,
          until: 0,
          alive: true,
        };
        r.seats.push(seat);
      }
      seat.ws = ws;
      seat.alive = true;
      send(ws, {
        type: "seat",
        code: r.code,
        id: r.seats.indexOf(seat),
        token: seat.token,
        seq: r.game?.players[r.seats.indexOf(seat)]?.ack,
      });
      publish(r);
      return;
    }
    if (!r || seat.ws !== ws) return;
    if (m.type === "ready" && (!r.game || r.game.winner !== null)) {
      seat.ready = true;
      if (r.seats.length === 2 && r.seats.every((s) => s.ready && s.ws)) {
        r.game = new Arena();
        r.next = r.last = performance.now();
        for (const s of r.seats) s.ready = false;
      }
      publish(r);
    } else if (m.type === "input" && r.game?.winner === null)
      r.game.players[r.seats.indexOf(seat)]!.input(m);
    else if (m.type === "leave") {
      seat.until = -1;
      ws.close();
    }
  });
  ws.on("error", () => ws.terminate());
  ws.on("close", () => {
    if (!seat || seat.ws !== ws || !r) return;
    seat.ws = undefined;
    seat.ready = false;
    seat.until = Date.now() + (seat.until === -1 ? 0 : 30000);
    r.game?.players[r.seats.indexOf(seat)]?.clearInput();
    publish(r);
  });
});
setInterval(() => {
  for (const r of rooms.values())
    for (const s of r.seats)
      if (s.ws) {
        if (!s.alive) s.ws.terminate();
        else {
          s.alive = false;
          s.ws.ping();
        }
      }
}, 10000);
setInterval(() => {
  const now = performance.now();
  for (const r of rooms.values()) {
    const expired = r.seats.findIndex((s) => !s.ws && s.until <= Date.now());
    if (expired >= 0) {
      if (r.game?.winner === null) {
        r.game.winner = 1 - expired;
        publish(r);
      }
      if (!r.seats.some((s) => s.ws)) {
        rooms.delete(r.code);
        continue;
      }
      if (!r.game) {
        r.seats.splice(expired, 1);
        r.seats.forEach((s, id) =>
          send(s.ws, { type: "seat", id, code: r.code, token: s.token }),
        );
        publish(r);
      }
    }
    if (!r.game || r.game.winner !== null) continue;
    r.game.advance(now - r.last);
    r.last = now;
    if (now >= r.next || r.game.winner !== null) {
      r.next = Math.max(r.next + 50, now);
      publish(r);
    }
  }
}, 20);
const lan = process.argv.includes("--lan");
const port = Number(process.env.PORT || 8787);
http.listen(port, lan ? "0.0.0.0" : "127.0.0.1", () => {
  console.log("Host http://127.0.0.1:" + port);
  if (lan)
    for (const a of Object.values(networkInterfaces()).flat())
      if (a?.family === "IPv4" && !a.internal)
        console.log("LAN http://" + a.address + ":" + port);
});
