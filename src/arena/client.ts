import { options } from "../game/look";
import { surface } from "../game/terrain";
import { resolution } from "../game/camera";
import { enabled, switchBackend } from "../game/WorldRenderer";
import { Field } from "./render";
import {
  AudioController,
  type SoundName,
} from "../game/systems/AudioController";
import { landing, type InputCommand } from "./map";
import type { GameEvent, WorldSnapshot } from "./simulation";
import art from "../game/dawn041.png?inline";
export function arenaClient() {
  const shell = document.querySelector<HTMLElement>("#game-shell")!,
    audio = new AudioController();
  shell.innerHTML =
    '<canvas width="1280" height="720"></canvas><div id="lobby"></div>';
  shell.style.background = 'center/cover url("' + art + '")';
  const canvas = shell.querySelector("canvas")!,
    ui = shell.querySelector<HTMLElement>("#lobby")!;
  if (enabled()) {
    canvas.width = Math.round(1280 * resolution);
    canvas.height = Math.round(720 * resolution);
    canvas
      .getContext("2d")!
      .setTransform(canvas.width / 1280, 0, 0, canvas.height / 720, 0, 0);
  }
  const field = new Field(canvas.getContext("2d")!);
  window.addEventListener(
    "pagehide",
    (e) => {
      if (!e.persisted) field.renderer.destroy();
    },
    { once: true },
  );
  let ws: WebSocket | undefined,
    code = "",
    token = "",
    id = -1,
    seq = 0,
    menu = false,
    exit = false,
    lastEvent = 0,
    lastSend = 0,
    note = "",
    until = 0,
    prev = 0,
    feedback = 0;
  const keys = new Set<string>(),
    aim = { x: 860, y: 360 };
  let history: { at: number; s: WorldSnapshot }[] = [],
    pending: InputCommand[] = [],
    fx: (GameEvent & { at: number })[] = [];
  const show = (html: string) => {
    ui.className = html ? "arena" : "";
    ui.innerHTML = html ? "<article>" + html + "</article>" : "";
  };
  const back = '<button id="back">返回主菜单</button>';
  function lobby(error = "") {
    show(
      "<small>双 生 遗 迹　 /　1 v 1 v E</small><h2>晶核争夺战</h2><p>5 分钟争夺积分 · 猎杀野怪 · 击败对手 · 争夺中央首领</p>" +
        (location.protocol === "file:"
          ? "<p>联机请使用房主启动器，或打开朋友发来的对战网址。</p>"
          : '<button id="create">创建房间</button>　<input id="code" placeholder="六位房间码" maxlength="6"><button id="join">加入</button>') +
        "<p><strong>" +
        error +
        "</strong></p>" +
        back +
        `<button id="renderer">渲染 · ${field.renderer.sprites ? "WebGL 2" : "Canvas"} ⇄</button>`,
    );
  }
  function send(data: unknown) {
    if (ws?.readyState === 1) ws.send(JSON.stringify(data));
  }
  function connect(join: string) {
    show("正在连接… " + back);
    const socket = (ws = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/arena",
    ));
    ws.onopen = () =>
      send(join ? { type: "join", code: join, token } : { type: "create" });
    ws.onclose = () => {
      if (exit || socket !== ws) return;
      keys.clear();
      audio.update(false, 0, "ready", 0, 0, false);
      if (!token) return lobby("请通过房主服务网址打开游戏");
      show("连接中断，正在重连… " + back);
      setTimeout(() => {
        if (!exit) connect(code);
      }, 1000);
    };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.type === "error") {
        token = "";
        sessionStorage.removeItem("arena-seat");
        socket.onclose = null;
        socket.close();
        history = [];
        lobby(m.text);
        return;
      }
      if (m.type === "seat") {
        menu = false;
        show("");
        code = m.code;
        id = m.id;
        token = m.token;
        seq = Math.max(seq, m.seq || 0);
        sessionStorage.setItem("arena-seat", JSON.stringify({ code, token }));
        return;
      }
      const s: WorldSnapshot = m.world,
        now = performance.now();
      if (!s) {
        show(
          "<small>把当前网址和房间码发给朋友</small><h2>房间 " +
            code +
            "</h2><p>你是" +
            (id ? "赤焰" : "苍蓝") +
            "方 · " +
            (m.connected[1] ? "两人已入场" : "等待另一名玩家") +
            '</p><p>WASD 移动　左键投掷　F 旋击　Shift 闪避　Space 爆发<br>数字键 1–4 升级　Esc 设置<br><small>普通野怪 10 分 · 精英 35 分 · 对手 60 分 · 首领 120 分</small></p><button id="ready" ' +
            (m.ready[id] ? "disabled" : "") +
            ">" +
            (m.ready[id] ? "已准备" : "准备") +
            "</button>" +
            back,
        );
        return;
      }
      const old = history.at(-1)?.s;
      if (!old || s.time < old.time) {
        history = [];
        pending = [];
        fx = [];
        lastEvent = 0;
        menu = false;
        keys.clear();
        note = "";
        show("");
      }
      history.push({ at: now, s });
      if (history.length > 12) history.shift();
      pending = pending.filter((a) => a.seq > s.players[id]!.seq);
      for (const e of s.events) {
        if (e.id <= lastEvent) continue;
        lastEvent = e.id;
        if (
          e.kind.startsWith("award") ||
          e.kind === "warning" ||
          e.kind === "upgrade"
        ) {
          note =
            e.kind === "warning"
              ? "15 秒后 · 中央首领降临"
              : (e.owner === id ? "我方" : "敌方") +
                (e.kind === "upgrade"
                  ? "完成强化"
                  : "击败" +
                    ["野怪 +10", "精英 +35", "首领 +120", "对手 +60"][
                      Number(e.kind.slice(-1))
                    ]);
          until = now + 2100;
          continue;
        }
        fx.push({ ...e, at: now });
        const me = s.players[id]!,
          dx = e.x - me.x;
        if (e.owner === id) audio.play(e.kind as SoundName);
        else
          audio.play(
            e.kind as SoundName,
            Math.max(-1, Math.min(1, dx / 640)),
            0.75 * Math.max(0, 1 - Math.hypot(dx, e.y - me.y) / 860),
          );
      }
      if (!m.connected[1 - id]) {
        note = "对手断线 · 等待重连";
        until = now + 400;
      }
      if (s.winner !== null) {
        audio.update(false, 0, "ready", 0, 0, false);
        show(
          "<h2>" +
            (s.winner === -1 ? "平局" : s.winner === id ? "胜利" : "惜败") +
            "</h2><table><tr><th>阵营</th><th>积分</th><th>击杀</th><th>死亡</th><th>野怪</th><th>对人伤害</th><th>强化</th></tr>" +
            s.players
              .map(
                (p) =>
                  "<tr><td>" +
                  (p.id ? "赤焰" : "苍蓝") +
                  "</td><td>" +
                  [
                    p.score,
                    p.kills,
                    p.deaths,
                    p.farm,
                    p.dealt,
                    p.levels.join("/"),
                  ].join("</td><td>") +
                  "</td></tr>",
              )
              .join("") +
            '</table><button id="ready" ' +
            (m.ready[id] || !m.connected[1 - id] ? "disabled" : "") +
            ">" +
            (m.ready[id] ? "等待对方" : "再来一局") +
            "</button>" +
            back,
        );
      }
    };
  }
  const axis = (a: string, b: string) =>
    Number(keys.has(a)) - Number(keys.has(b));
  function command(key = "") {
    if (
      !history.length ||
      history.at(-1)!.s.winner !== null ||
      ws?.readyState !== 1
    )
      return;
    const c = {
      type: "input",
      seq: ++seq,
      time: performance.now(),
      x: axis("KeyD", "KeyA"),
      y: axis("KeyS", "KeyW"),
      ax: aim.x + field.cam.x,
      ay: aim.y + field.cam.y,
      key,
    };
    pending.push(c);
    if (pending.length > 120) pending.shift();
    send(c);
    lastSend = c.time;
    if (["fire", "dash", "f"].includes(key)) feedback = c.time + 75;
  }
  ui.onclick = (e) => {
    const key = (e.target as HTMLElement).id;
    if (key === "renderer") return switchBackend();
    if (key === "back") {
      exit = true;
      if (location.protocol !== "file:")
        sessionStorage.removeItem("arena-seat");
      send({ type: "leave" });
      location.hash = "";
      location.reload();
    }
    if (key === "create") connect("");
    if (key === "join") {
      const n = ui.querySelector("input")!.value;
      if (/^\d{6}$/.test(n)) connect(n);
      else lobby("请输入六位房间码");
    }
    if (key === "ready") send({ type: "ready" });
    if (key === "close") {
      menu = false;
      show("");
    }
  };
  let volume = 6,
    music = 5,
    ambience = 4;
  window.onkeydown = (e) => {
    if (e.repeat || !history.length || history.at(-1)!.s.winner !== null)
      return;
    if (e.code === "Escape") {
      keys.clear();
      command();
      menu = !menu;
      show(
        menu
          ? '<h2>对局仍在继续</h2><label>音效 <input type="range" min="0" max="10" value="' +
              volume +
              '"></label><label>音乐 <input id="music" type="range" min="0" max="10" value="' +
              music +
              '"></label><label>环境 <input id="ambience" type="range" min="0" max="10" value="' +
              ambience +
              '"></label>' +
              options(true) +
              '<button id="close">继续</button>' +
              back
          : "",
      );
      if (menu)
        ui.querySelectorAll<HTMLInputElement>("input:not([data-opt])").forEach(
          (el) =>
            (el.oninput = () => {
              const val = Number(el.value);
              if (el.id === "music") audio.setMusic((music = val));
              else if (el.id === "ambience")
                audio.setAmbience((ambience = val));
              else audio.setVolume((volume = val));
            }),
        );
      return;
    }
    if (menu) return;
    keys.add(e.code);
    command(
      e.code.startsWith("Shift")
        ? "dash"
        : e.code === "Space"
          ? "burst"
          : e.code === "KeyF"
            ? "f"
            : e.code.startsWith("Digit")
              ? e.code.slice(-1)
              : "",
    );
  };
  window.onkeyup = (e) => {
    keys.delete(e.code);
    command();
  };
  window.onblur = () => {
    keys.clear();
    command();
  };
  function point(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    aim.x = ((e.clientX - r.left) * 1280) / r.width;
    aim.y = ((e.clientY - r.top) * 720) / r.height;
  }
  canvas.onpointermove = point;
  canvas.onpointerdown = (e) => {
    point(e);
    if (e.button === 0) command("fire");
  };
  let predicted = { x: 0, y: 0 };
  function frame(now: number) {
    requestAnimationFrame(frame);
    const latest = history.at(-1);
    if (!latest || latest.s.winner !== null || ws?.readyState !== 1) return;
    if (now - lastSend > 45) command();
    const s = latest.s,
      me = s.players[id]!,
      dt = Math.max(0, Math.min(40, now - prev));
    prev = now;
    const x = axis("KeyD", "KeyA"),
      y = axis("KeyS", "KeyW"),
      len = Math.hypot(x, y) || 1;
    const canMove =
      now - latest.at < 300 &&
      s.time >= 0 &&
      !me.respawn &&
      me.pose !== "spin" &&
      me.pose !== "dash";
    const ahead = canMove
      ? Math.max(0, Math.min(140, now - (pending[0]?.time ?? latest.at)))
      : 0;
    const tx = me.x + (ahead * 0.27 * x) / len,
      ty = me.y + (ahead * 0.27 * y) / len;
    const k =
      Math.hypot(predicted.x - tx, predicted.y - ty) > 85
        ? 1
        : 1 - Math.exp(-dt / 45);
    predicted = landing({
      x:
        predicted.x +
        (tx - predicted.x) * k +
        (canMove ? ((dt * 0.27 * x) / len) * (1 - k) : 0),
      y:
        predicted.y +
        (ty - predicted.y) * k +
        (canMove ? ((dt * 0.27 * y) / len) * (1 - k) : 0),
    });
    const target = now - 100,
      a = history.filter((f) => f.at <= target).at(-1) ?? history[0]!,
      b = history.find((f) => f.at >= target) ?? latest;
    const u = Math.min(1, Math.max(0, (target - a.at) / (b.at - a.at || 1)));
    const players = s.players.map((p) => {
      if (p.id === id) {
        const angle = Math.atan2(
          aim.y + field.cam.y - predicted.y,
          aim.x + field.cam.x - predicted.x,
        );
        return {
          ...p,
          ...predicted,
          facing: angle,
          angle: p.pose === "dash" ? p.angle : angle,
        };
      }
      const l = a.s.players[p.id]!,
        r = b.s.players[p.id]!;
      if (r.spinMs > l.spinMs || Math.hypot(l.x - r.x, l.y - r.y) > 90)
        return r;
      const disc =
        l.disc && r.disc
          ? {
              ...r.disc,
              x: l.disc.x + (r.disc.x - l.disc.x) * u,
              y: l.disc.y + (r.disc.y - l.disc.y) * u,
            }
          : r.disc;
      return { ...r, disc, x: l.x + (r.x - l.x) * u, y: l.y + (r.y - l.y) * u };
    });
    fx = fx.filter((f) => now - f.at < 450);
    const mobs = b.s.mobs.map((r) => {
      const l = a.s.mobs.find((o) => o.id === r.id);
      return l
        ? { ...r, x: l.x + (r.x - l.x) * u, y: l.y + (r.y - l.y) * u }
        : r;
    });
    field.draw(
      { ...s, players, mobs },
      id,
      aim,
      now,
      fx,
      now < until ? note : "",
    );
    if (now < feedback) {
      const c = canvas.getContext("2d")!;
      c.beginPath();
      c.arc(aim.x, aim.y, 12 + (feedback - now) / 3, 0, 7);
      c.strokeStyle = "#ffda74";
      c.stroke();
    }
    audio.walk(!me.respawn && !me.dashMs, me, surface(me.x, me.y, true));
    audio.update(
      true,
      s.mobs.some((m) => m.kind === "boss") ? 4 : 0,
      me.disc?.phase ?? "ready",
      (me.disc?.x ?? me.x) - me.x,
      (me.disc?.y ?? me.y) - me.y,
      !!me.ult,
    );
  }
  const saved =
    location.protocol === "file:" ? null : sessionStorage.getItem("arena-seat");
  if (saved) {
    const seat = JSON.parse(saved);
    token = seat.token;
    code = seat.code;
    connect(code);
  } else lobby();
  requestAnimationFrame(frame);
}
