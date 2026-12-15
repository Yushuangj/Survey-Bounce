import { lamps, lightGround, sky } from "../game/Lighting";
import { style } from "../game/look";
import { surface } from "../game/terrain";
import { ranger } from "../game/Ranger";
import { WorldRenderer, enabled } from "../game/WorldRenderer";
import { actor } from "../game/actors";
import { whirlwind } from "../game/whirlwind";
import { tree, stone, crystal, tuft, lantern } from "../game/terrain";
import { map, bases, camps, prices, duration, landing } from "./map";
import type { WorldSnapshot, GameEvent } from "./simulation";
import type { Vec2 } from "../game/types";
type C = CanvasRenderingContext2D;
const team = ["#51e4ff", "#ff7463"],
  gold = "#ffdc80",
  ink = "#102736ee";
function ring(c: C, p: Vec2, r: number, color: string, w = 3) {
  c.beginPath();
  c.arc(p.x, p.y, r, 0, Math.PI * 2);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
function dot(c: C, p: Vec2, r: number, color: string) {
  c.beginPath();
  c.arc(p.x, p.y, r, 0, 7);
  c.fillStyle = color;
  c.fill();
}
function text(
  c: C,
  x: number,
  y: number,
  t: string,
  color = "#fff6da",
  size = 16,
) {
  c.font = "bold " + size + "px Microsoft YaHei, sans-serif";
  c.textAlign = "center";
  c.lineWidth = 4;
  c.strokeStyle = "#102736";
  c.strokeText(t, x, y);
  c.fillStyle = color;
  c.fillText(t, x, y);
}
function panel(c: C, x: number, y: number, w: number, h: number) {
  c.fillStyle = ink;
  c.strokeStyle = "#ffe49b88";
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(x, y, w, h, 15);
  c.fill();
  c.stroke();
}
export function landscape() {
  const layer = document.createElement("canvas");
  layer.width = map.width;
  layer.height = map.height;
  const c = layer.getContext("2d")!;
  c.lineCap = "round";
  c.lineJoin = "round";
  let seed = 83;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const g = c.createLinearGradient(0, 0, 3200, 2000);
  g.addColorStop(0, "#37888a");
  g.addColorStop(0.47, "#96bf75");
  g.addColorStop(1, "#cea06a");
  c.fillStyle = g;
  c.fillRect(0, 0, 3200, 2000);
  for (let i = 0; i < 2000; i++)
    dot(
      c,
      { x: rand() * 3200, y: rand() * 2000 },
      rand() * 90,
      i % 2 ? "#e3f37918" : "#20645613",
    );
  for (const w of [215, 188, 164, 136]) {
    c.lineWidth = w;
    c.strokeStyle = ["#335c4a35", "#f2ce8466", "#ddbd86", "#f2d89c"][
      [215, 188, 164, 136].indexOf(w)
    ]!;
    for (const y of [285, 1000, 1715]) {
      c.beginPath();
      c.moveTo(240, 1000);
      c.bezierCurveTo(750, y, 960, y, 1600, y);
      c.bezierCurveTo(2240, y, 2450, y, 2960, 1000);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(1600, 285);
    c.lineTo(1600, 1715);
    c.stroke();
  }
  for (let i = 0; i < 4800; i++) {
    const x = rand() * 3200,
      y = rand() * 2000;
    if (i % 4) dot(c, { x, y }, rand() * 6, i % 2 ? "#74593926" : "#ffffb744");
    else tuft(c, x, y, 0.28 + rand() * 0.55, 0, i % 5 === 0);
  }
  for (const y of [0, 2000]) {
    c.beginPath();
    c.moveTo(0, y);
    for (let x = 0; x <= 3200; x += 20) c.lineTo(x, y + 12 * Math.sin(x / 110));
    c.lineWidth = 40;
    c.strokeStyle = "#58b9c6";
    c.stroke();
  }
  for (let i = 0; i < 120; i++) {
    c.save();
    c.translate(
      i < 76 ? (i % 38) * 88 : i % 2 ? 3185 : 12,
      i < 76 ? (i < 38 ? 30 : 2010) : (i - 76) * 47,
    );
    tree(c, 0.55 + rand() * 0.45, 0);
    c.restore();
  }
  // Ruined flagstones and moss break the long road into short, readable sections.
  for (let i = 0; i < 300; i++) {
    const x = rand() * 2800 + 200,
      y = 995 + (rand() - 0.5) * 148;
    c.save();
    c.translate(x, y);
    c.rotate(rand() * 0.7 - 0.35);
    c.fillStyle = i % 2 ? "#936c4930" : "#fff5b844";
    c.beginPath();
    c.roundRect(-18, -9, 14 + rand() * 36, 7 + rand() * 13, 6);
    c.fill();
    c.restore();
  }
  for (const a of map.rocks) {
    for (let k = 0; k < 17; k++) {
      const angle = rand() * Math.PI * 2;
      const x = a.x + Math.cos(angle) * (a.r + 8),
        y = a.y + Math.sin(angle) * (a.r + 9);
      tuft(c, x, y, 0.7 + rand(), 0, k % 3 === 0);
    }
    c.save();
    c.translate(a.x, a.y);
    c.scale(0.83, 0.83);
    const moss = c.createRadialGradient(0, 0, 0, 0, 0, a.r * 2);
    moss.addColorStop(0, "#143d43aa");
    moss.addColorStop(1, "#143d4300");
    c.fillStyle = moss;
    c.fillRect(-2 * a.r, -2 * a.r, 4 * a.r, 4 * a.r);
    c.restore();

    c.save();
    c.translate(a.x, a.y);
    stone(c, a.r, 0);
    c.restore();
    c.save();
    c.translate(a.x, a.y - a.r * 0.5);
    crystal(c);
    c.restore();
  }
  for (const [i, p] of [...bases, ...camps].entries()) {
    const radius = i < 2 ? 123 : i === 8 ? 169 : 86;
    dot(c, p, radius, "#4558667a");
    ring(c, p, radius, "#3b454c", 14);
    ring(c, p, radius, team[i] ?? gold, 6);
    ring(c, p, radius - 15, "#fff4c381", 2);
    for (let k = 0; k < 12; k++) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate((k * Math.PI) / 6);
      c.fillStyle = team[i] ?? gold;
      c.fillRect(-4, radius - 12, 8, 20);
      c.restore();
    }
    if (i === 8) {
      for (const sign of [-1, 1]) {
        c.save();
        c.translate(p.x + sign * 180, p.y - 75);
        c.scale(-sign * 0.8, 0.8);
        lantern(c);
        c.restore();
      }
      c.save();
      c.translate(p.x, p.y);
      c.rotate(Math.PI / 4);
      for (let k = 0; k < 4; k++) {
        c.rotate(Math.PI / 2);
        c.fillStyle = "#ffecb559";
        c.beginPath();
        c.moveTo(-9, -18);
        c.quadraticCurveTo(-36, -100, 47, -111);
        c.quadraticCurveTo(-4, -87, 9, -18);
        c.fill();
      }
      c.restore();
    }
    if (i < 2) {
      c.save();
      c.translate(p.x + (i ? 145 : -145), p.y);
      c.scale(1.7, 1.7);
      crystal(c);
      c.restore();
    }
  }
  return layer;
}
export interface Renderer {
  draw(
    s: WorldSnapshot,
    id: number,
    aim: Vec2,
    time: number,
    fx: (GameEvent & { at: number })[],
    note: string,
  ): void;
}
export class Field implements Renderer {
  bg = landscape();
  cam = { x: 0, y: 0 };
  readonly renderer: WorldRenderer;
  constructor(
    private c: C,
    gl = enabled(),
  ) {
    this.renderer = new WorldRenderer(c.canvas, gl, true);
  }
  draw(
    s: WorldSnapshot,
    id: number,
    aim: Vec2,
    time: number,
    fx: (GameEvent & { at: number })[],
    note: string,
  ) {
    let c = this.renderer.begin(this.c);
    const p = s.players[id]!,
      v = this.cam;
    v.x = Math.max(0, Math.min(1920, p.x - 640));
    v.y = Math.max(0, Math.min(1280, p.y - 360));
    const hit = fx.find(
      (f) =>
        f.owner === id &&
        time - f.at < 100 &&
        ["spin", "ultimateStart", "playerDamage"].includes(f.kind),
    );
    if (style.shake && hit) {
      const k = (100 - time + hit.at) * 0.03;
      v.x = Math.max(0, Math.min(1920, v.x + k * Math.cos(time)));
      v.y = Math.max(0, Math.min(1280, v.y + k * Math.sin(time)));
    }
    c.save();
    c.translate(-v.x, -v.y);
    c.lineJoin = c.lineCap = "round";
    const gpu = this.renderer;
    gpu.camera(c);
    const lights = s.players.flatMap((o) =>
      o.respawn ? [] : lamps(o, o.ult, o.spinMs, o.dashMs, o.disc),
    );
    lightGround(gpu.ground, v, time, lights);
    if (gpu.ground) {
      gpu.ground.add(this.bg, -v.x, -v.y);
      gpu.ground.flush();
    } else c.drawImage(this.bg, 0, 0);
    sky(c, v, time, 0, lights, !!gpu.ground);
    const base = c;
    function local(
      x: number,
      y: number,
      size: number,
      key: string,
      draw: () => void,
    ) {
      if (!gpu.sprites) return draw();
      gpu.stamp(x, y, size, key, (ctx) => {
        c = ctx;
        c.translate(-x, -y);
        draw();
        c = base;
      });
    }
    for (let i = 0; i < 50; i++)
      dot(
        c,
        {
          x: v.x + ((i * 227 + time * 0.01) % 1280),
          y: v.y + 360 + Math.sin(i + time * 0.001) * 330,
        },
        1.9,
        "#fffdbd99",
      );
    for (const [i, a] of camps.entries()) {
      const wait = s.spawn[i]! - s.time;
      text(
        c,
        a.x,
        a.y - (i === 6 ? 162 : 97),
        ["林地营地", "精英守卫", "晶核祭坛"][a.tier]! +
          (wait > 0 ? " · " + Math.ceil(wait / 1000) + "s" : ""),
        gold,
      );
    }
    for (const e of s.mobs) {
      if (e.pose === "windup" && e.pulse)
        local(e.x, e.y, 456, "pulse", () => ring(c, e, 215, "#ff735a", 10));
      else if (e.pose === "windup") {
        local(e.x, e.y, e.kind === "boss" ? 280 : 120, "warning" + e.kind, () =>
          ring(c, e, e.kind === "boss" ? 130 : 54, "#ff543d", 5),
        );
        local(
          e.x + 200 * Math.cos(e.angle),
          e.y + 200 * Math.sin(e.angle),
          424,
          "",
          () => {
            c.save();
            c.translate(e.x, e.y);
            c.rotate(e.angle);
            c.fillStyle = "#fa372d70";
            c.fillRect(0, -14, 400, 28);
            c.restore();
          },
        );
      }
      if (e.state === "quake")
        local(e.x, e.y, 504, "", () =>
          ring(c, e, (450 - e.remaining!) * 0.56, "#ff9760", 16),
        );
      local(
        e.x,
        e.y,
        e.kind === "boss" ? 320 : 120,
        e.kind === "boss" || e.pose === "hurt"
          ? ""
          : [
              e.id,
              e.kind,
              e.hp,
              e.max,
              e.pose,
              Math.round((e.angle * 12) / Math.PI),
              Math.floor(
                (time % (e.pose === "run" ? 110 * Math.PI : 1200)) /
                  (e.pose === "idle" ? 58 : 33),
              ),
            ].join("/"),
        () => {
          actor(c, e.kind, e.x, e.y, e.angle, e.pose, time, 0.75);
          text(
            c,
            e.x,
            e.y - (e.kind === "boss" ? 100 : 47),
            e.hp + " / " + e.max,
          );
        },
      );
    }
    for (const a of s.shots) {
      local(a.x, a.y, 26, "shot", () => {
        dot(c, a, 10, "#da4b32");
        dot(c, a, 6, gold);
      });
    }
    for (const o of s.players) {
      const col = team[o.id]!;
      if (o.respawn) {
        if (o.respawn > 4500)
          local(o.x, o.y, 248, "", () =>
            ranger(c, this, o, time, "", 5000 - o.respawn),
          );
        continue;
      }
      local(o.x, o.y, o.pose === "spin" ? 480 : 248, "", () => {
        if (o.ult) ring(c, o, 42 + Math.sin(time / 70) * 4, gold, 4);
        if (o.pose === "spin")
          whirlwind(c, o.x, o.y, 200 - o.spinMs, !!o.ult, false);
        ring(c, o, 32, col, 3);
        c.save();
        if (o.guard && style.flash)
          c.globalAlpha = 0.7 + 0.22 * Math.sin(time / 40);
        if (o.dashMs && style.echo)
          for (let i = 2; i > 0; i--) {
            c.save();
            c.globalAlpha = 0.32 / i;
            ranger(
              c,
              this,
              {
                ...o,
                x: o.x - i * 26 * Math.cos(o.angle),
                y: o.y - i * 26 * Math.sin(o.angle),
              },
              time,
              "",
              0,
              true,
            );
            c.restore();
          }
        ranger(c, this, o, time, surface(o.x, o.y, true));
        c.restore();
        text(
          c,
          o.x,
          o.y - 54,
          (id === o.id ? "我方  " : "敌方  ") + o.hp + "/" + o.max,
          col,
        );
        c.fillStyle = ink;
        c.fillRect(o.x - 42, o.y - 49, 84, 7);
        c.fillStyle = col;
        c.fillRect(o.x - 40, o.y - 48, (80 * o.hp) / o.max, 5);
      });
      if (o.disc) {
        const d = o.disc;
        const landingSpot = landing(d);
        local(d.x, d.y, 112, "", () => {
          const flight =
            Math.atan2(d.y - o.y, d.x - o.x) +
            (d.phase === "returning" ? Math.PI : 0);
          for (let i = 1; i < 9; i++)
            dot(
              c,
              {
                x: d.x - i * 6 * Math.cos(flight),
                y: d.y - i * 6 * Math.sin(flight),
              },
              12 - i,
              col + "64",
            );
          ring(c, d, 41, col);
        });
        if (id === o.id && !o.f)
          local(landingSpot.x, landingSpot.y, 100, "landing", () =>
            ring(c, landingSpot, 46, "#fffbe0", 2),
          );
        local(d.x, d.y, 160, "", () => {
          actor(c, "disc", d.x, d.y, 0, o.ult ? "burst" : "spin", time);
        });
      }
    }
    for (const f of fx) {
      const age = time - f.at;
      local(
        f.x,
        f.y,
        f.kind === "spin" ? 480 : f.kind === "ultimateStart" ? 320 : 248,
        "",
        () => {
          if (f.kind === "playerDamage" && age < 150) {
            for (let j = 0; j < 8; j++)
              dot(
                c,
                {
                  x: f.x + Math.cos(j * 0.785) * (22 + age * 0.33),
                  y: f.y + Math.sin(j * 0.785) * (22 + age * 0.33),
                },
                4,
                "#fff3b0",
              );
          }
          if (f.kind === "throw" && age < 120)
            ring(c, f, 20 + age * 0.24, team[f.owner]! + "88", 2);

          if (f.kind === "spin")
            whirlwind(c, f.x, f.y, age, !!s.players[f.owner]?.ult, true);
          if (f.kind === "ultimateStart") ring(c, f, 20 + age * 0.25, gold, 4);
          if (f.damage)
            text(
              c,
              f.x,
              f.y - 30 - age * 0.13,
              "−" + f.damage.amount,
              gold,
              24,
            );
        },
      );
    }
    c = gpu.overlay(c);
    c.restore();
    ring(c, aim, 10, ink, 5);
    ring(c, aim, 10, "#fff", 2);
    const secs = Math.ceil((duration - Math.max(0, s.time)) / 1000);
    panel(c, 414, 14, 452, 65);
    text(
      c,
      640,
      45,
      Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0"),
      gold,
      23,
    );
    s.players.forEach((o, i) =>
      text(
        c,
        496 + i * 288,
        47,
        (i ? "赤焰  " : "苍蓝  ") + o.score,
        team[i],
        22,
      ),
    );
    text(c, 640, 69, "双生遗迹   /   晶核争夺战", undefined, 13);
    panel(c, 18, 15, 249, 79);
    text(
      c,
      143,
      46,
      "生命 " + p.hp + " / " + p.max + "    金币 " + p.coins,
      gold,
      19,
    );
    text(
      c,
      143,
      76,
      p.ult
        ? "爆发 " + Math.ceil(p.ult / 1000) + "s"
        : "能量 " + p.energy.toFixed(1) + " / 25",
    );
    panel(c, 1060, 15, 201, 131);
    const mini = (a: Vec2) => ({ x: 1070 + a.x * 0.056, y: 24 + a.y * 0.056 });
    for (const a of map.rocks) dot(c, mini(a), 5, "#608379");
    for (const a of s.mobs) dot(c, mini(a), a.kind === "boss" ? 7 : 3, gold);
    for (const o of s.players) if (!o.respawn) dot(c, mini(o), 6, team[o.id]!);
    panel(c, 16, 643, 422, 60);
    const cd = (ms: number) => (ms ? (ms / 1000).toFixed(1) + "s" : "就绪");
    text(
      c,
      227,
      680,
      "F " +
        cd(p.f) +
        "    Shift " +
        cd(p.shift) +
        "    Space 爆发    Esc 设置",
    );
    p.levels.forEach((l, i) => {
      panel(c, 463 + 201 * i, 643, 192, 60);
      const price = i === 2 && l >= 2 ? undefined : prices[l];
      text(
        c,
        559 + i * 201,
        668,
        i + 1 + "   " + ["生命", "飞刃", "旋风", "灵巧"][i] + "  Lv." + l,
      );
      text(
        c,
        559 + i * 201,
        692,
        price ? price + " 金币" : "已满级",
        price && price <= p.coins ? gold : "#c1d3ca",
        14,
      );
    });
    if (note) text(c, 640, 114, note, gold, 21);
    else if (s.time > 135000 && s.time < 150000)
      text(
        c,
        640,
        114,
        "中央首领即将出现 · " + Math.ceil((150000 - s.time) / 1000),
        gold,
        21,
      );
    if (s.time < 0 || p.respawn)
      text(
        c,
        640,
        300,
        s.time < 0
          ? "开战  " + Math.ceil(-s.time / 1000)
          : "复活  " + Math.ceil(p.respawn / 1000),
        gold,
        44,
      );
  }
}
