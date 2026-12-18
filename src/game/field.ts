import { lance, creature, storm } from "./StormArt";
import { lamps, lightGround, sky } from "./Lighting";
import { style } from "./look";
import { surface } from "./terrain";
import { ranger } from "./Ranger";
import { actor, draw } from "./actors";
import { whirlwind } from "./whirlwind";
import { drawTerrain, drawForeground } from "./terrain";
import { bearing, dist, step } from "./core/Encounter";
import type { Vec2 } from "./types";
import type { Run } from "./core/Run";
import type { Camera } from "./camera";
import { nodes } from "./world";
import art from "./dawn041.png?inline";
const splash = new Image();
splash.src = art;
const ink = "#13233b",
  red = "#ff4930",
  gold = "#ffbd43",
  ice = "#5efffa",
  tau = Math.PI * 2;
const flashCanvas = document.createElement("canvas");
flashCanvas.width = flashCanvas.height = 240;
const lit = flashCanvas.getContext("2d")!;
export function paint(
  c: CanvasRenderingContext2D,
  r: Run,
  shake: boolean,
  flash: boolean,
  title: number | undefined,
  death: number,
  v: Camera,
  batch?: import("./TileBatch").TileBatch,
  renderer?: import("./WorldRenderer").WorldRenderer,
) {
  const gpu = title === undefined && renderer?.sprites ? renderer : undefined;
  if (gpu) {
    c = gpu.begin(c);
    batch = gpu.ground;
  }
  const t = title ?? r.clock;
  c.save();
  c.lineJoin = c.lineCap = "round";
  if (title !== undefined) {
    c.fillStyle = "#103443";
    c.fillRect(0, 0, 1280, 720);
    if (splash.naturalWidth) {
      const scale = Math.max(1280 / splash.width, 720 / splash.height);
      const w = scale * splash.width,
        h = scale * splash.height;
      c.drawImage(splash, (1280 - w) / 2, (720 - h) / 2, w, h);
    }
    const shadow = c.createLinearGradient(0, 360, 0, 720);
    shadow.addColorStop(0, "#04202a00");
    shadow.addColorStop(1, "#001c2acf");
    c.fillStyle = shadow;
    c.fillRect(0, 360, 1280, 360);
    for (let i = 0; i < 42; i++) {
      c.fillStyle = "#fff7b7b0";
      c.beginPath();
      c.arc(
        (i * 259 + t * 0.016) % 1280,
        (i * 137 + 720 - ((t * 0.016) % 720) + 10 * Math.sin(t / 450 + i)) %
          720,
        1 + (i % 3) * 0.75,
        0,
        tau,
      );
      c.fill();
    }
    c.restore();
    return;
  }
  if (batch) {
    c.clearRect(0, 0, 1280, 720);
    const layer = batch.gl.canvas as HTMLCanvasElement;
    if (layer.width !== c.canvas.width) {
      layer.width = c.canvas.width;
      layer.height = c.canvas.height;
    }
    if (batch.gl.isContextLost()) batch = undefined;
  }
  c.translate(-v.x, -v.y);
  const shock = r.effects.find(
    (e) =>
      ["hurt", "death", "double", "break", "spin"].includes(e.type) &&
      e.age < 110,
  );
  if (shake && shock && r.status === "play") {
    const k = (1 - shock.age / 110) * (shock.type === "double" ? 2 : 5);
    c.translate(k * Math.sin(t * 0.19), k * Math.cos(t * 0.23));
  }
  gpu?.camera(c);
  const lights = lamps(
    r.p,
    r.skill.isUltimateActive,
    r.spin,
    r.dash,
    r.disc.isMoving ? r.disc.position : null,
  );
  for (const e of r.enemies)
    if (e.kind === "boss")
      lights.push({ x: e.x, y: e.y, radius: 250, power: 0.53 });
  lightGround(batch, v, t, lights);
  drawTerrain(c, v, t, r.p, batch);
  sky(c, v, t, r.stage, lights, !!batch);
  const on = (p: Vec2) =>
    Math.abs(p.x - v.x - 640) < 775 && Math.abs(p.y - v.y - 360) < 490;
  const ring = (p: Vec2, d: number, color: string, width = 2, fill = false) => {
    c.beginPath();
    c.arc(p.x, p.y, d, 0, tau);
    c.strokeStyle = color;
    c.lineWidth = width;
    if (fill) {
      c.fillStyle = color + "38";
      c.fill();
    }
    c.stroke();
  };
  const line = (a: Vec2, b: Vec2, color: string, width = 2, dot = false) => {
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.lineWidth = width;
    c.strokeStyle = color;
    if (dot) {
      c.setLineDash([10, 10]);
      c.lineDashOffset = -t * 0.04;
    }
    c.stroke();
    if (dot) c.setLineDash([]);
  };
  storm(c, r);
  const aim = bearing(r.p, r.aim);
  if (r.disc.isMoving) {
    const pos = r.disc.position;
    if (!r.spear.held && r.skill.canUseF()) {
      const dest = r.blinkTarget();
      ring(dest, 45, "#fffbe0", 2);
      if (dist(pos, dest) > 15) line(pos, dest, gold, 2, true);
    }
  } else if (!r.spin && !r.spear.held) {
    line(step(r.p, aim, 42), step(r.p, aim, 132), ink + "74", 4, true);
    line(step(r.p, aim, 42), step(r.p, aim, 132), "#fff6b9", 2, true);
  }
  for (const point of r.preview) {
    ring(point, 32, red, 2, true);
    ring(point, 32 + (36 * r.transition) / 900, "#fff2b5", 2);
  }
  if (!r.cleared && !r.area.boss) {
    const center = nodes[r.area.end]!,
      next = nodes[r.area.end + 1]!,
      a = bearing(center, next);
    if (on(center) || on(next)) {
      c.save();
      c.translate(center.x, center.y);
      c.rotate(a);
      c.strokeStyle = "#ffab4a";
      c.lineWidth = 4;
      c.shadowColor = "#ff7d00";
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(0, 0, center.r - 18, -0.42, 0.42);
      c.stroke();
      for (let i = -3; i <= 3; i++) {
        const x = Math.cos(i * 0.12) * (center.r - 18),
          y = Math.sin(i * 0.12) * (center.r - 18);
        c.fillStyle = "#ffed9e";
        c.beginPath();
        c.arc(x, y, 5, 0, tau);
        c.fill();
      }
      c.restore();
    }
  }
  for (const e of r.enemies) {
    const b = e.boss;
    const f = e.falcon;
    if (e.ai.mark || f?.marks.length) {
      for (const m of e.ai.mark
        ? [{ ...e.ai.mark, delay: e.windup }]
        : f!.marks) {
        ring(m, e.ai.mark ? 81 : 90, red, 4, true);
        ring(m, Math.max(2, m.delay * 0.08), gold, 3);
      }
      continue;
    }
    if (f && b?.state === "warn" && f.move !== "dive") {
      const angle = Math.acos(-0.35);
      c.save();
      c.beginPath();
      c.moveTo(e.x, e.y);
      c.arc(
        e.x,
        e.y,
        f.move === "claw" ? 180 : 240,
        e.angle - angle,
        e.angle + angle,
      );
      c.closePath();
      c.fillStyle = "#ff493046";
      c.fill();
      c.strokeStyle = red;
      c.lineWidth = 3;
      c.stroke();
      c.restore();
      continue;
    }
    if (e.role === "H" && e.windup) {
      line(e, step(e, e.angle, 185), "#ff492d88", 38);
      continue;
    }
    if (b?.state === "quake") ring(e, (450 - b.time) * 0.56, "#ffc156", 14);
    if (b?.state === "warn") {
      if (b.pulse) ring(e, 276, red, 4, true);
      else {
        const end = step(e, e.angle, 541);
        line(e, end, "#a719385c", 148);
        line(e, end, "#fff08d", 4, true);
      }
    } else if (e.windup) {
      if (e.kind === "melee") ring(e, 68, red, 4, true);
      else {
        const end = step(e, e.angle, 480);
        line(e, end, "#891832", 6);
        line(e, end, "#ffb38b", 2, true);
      }
    }
  }
  const base = c;
  const local = (
    x: number,
    y: number,
    size: number,
    key: string,
    draw: () => void,
  ) => {
    if (!gpu?.sprites) return draw();
    gpu.stamp(x, y, size, key, (ctx) => {
      c = ctx;
      c.translate(-x, -y);
      draw();
      c = base;
    });
  };
  for (const e of r.effects) {
    if (!on(e)) continue;
    const trail = e.type === "trail" || e.type === "return";
    const size =
      e.type === "spin" ||
      e.type === "burst" ||
      e.type === "break" ||
      e.kind === "boss"
        ? 480
        : trail
          ? 48
          : 248;
    const key =
      e.type === "spin"
        ? "back" + style.particles + "/" + e.age + !!e.boosted
        : trail
          ? e.type + e.age + !!e.boosted
          : "";
    local(e.x, e.y, size, key, () => {
      c.save();
      const f = e.age / 450;
      c.globalAlpha = 1 - f;
      switch (e.type) {
        case "spin":
          c.globalAlpha = 1;
          whirlwind(c, e.x, e.y, e.age, !!e.boosted, false);
          break;
        case "trail":
        case "return": {
          const color = e.type === "return" ? ice : gold;
          c.globalAlpha = 1 - e.age / 110;
          if (e.boosted) {
            ring(e, 12, gold, 5);
            ring(e, 19, "#ffda80", 2);
          }
          ring(e, 5, color, 7);
          break;
        }
        case "echo":
          c.globalAlpha = 0.22 * (1 - e.age / 155);
          if (style.echo)
            ranger(
              c,
              r,
              {
                ...e,
                id: -1,
                pose: "dash",
                progress: 0,
                facing: aim,
                walk: r.move,
                ult: r.skill.isUltimateActive,
                disc: true,
                dashMs: 60,
                spinMs: 0,
                catchAngle: 0,
                throwAngle: 0,
                recoil: 0,
              },
              t,
              "",
              0,
              true,
            );
          break;
        case "death":
          if (e.kind) actor(c, e.kind, e.x, e.y, e.angle, "death", e.age);
          break;
        case "slash":
          c.strokeStyle = "#fff3aa";
          c.lineWidth = 9 * (1 - f);
          c.beginPath();
          c.arc(e.x, e.y, 45 + f * 40, e.angle - 1.2, e.angle + 1.2);
          c.stroke();
          break;
        case "burst":
        case "break":
          ring(
            e,
            22 + 180 * Math.sqrt(f),
            e.type === "burst" ? gold : ice,
            7 * (1 - f),
            true,
          );
          ring(e, 22 + 148 * Math.sqrt(f), "#fffce6", 2);
          break;
        case "heal":
          c.globalAlpha = 1 - e.age / 800;
          for (let i = 0; i < 14; i++) {
            const x = e.x + Math.sin(i * 2.5 + f) * 48,
              y = e.y + 20 - ((i * 11 + e.age * 0.15) % 120);
            line({ x: x - 3, y }, { x: x + 3, y }, "#88ffb6", 3);
            line({ x, y: y - 3 }, { x, y: y + 3 }, "#88ffb6", 3);
          }
          break;
        default:
          for (let i = 0; i < 10; i++) {
            const a = e.angle + i * 2.4,
              d =
                5 +
                Math.sqrt(f) * ((i % 3) + 1) * (e.type === "launch" ? 7 : 18);
            const col =
              e.type === "double" || e.type === "catch"
                ? ice
                : e.type === "hurt"
                  ? red
                  : gold;
            line(
              step(e, a, d * 0.74),
              step(e, a, d),
              i % 2 ? col : "#fff2c8",
              2 + (i % 3),
            );
          }
      }
      c.restore();
    });
  }
  for (const e of r.enemies) {
    if (!on(e)) continue;
    const b = e.boss,
      action =
        b?.state === "stun"
          ? "stun"
          : e.windup || b?.state === "warn"
            ? "windup"
            : e.attack || b?.state === "charge" || b?.state === "quake"
              ? "attack"
              : e.flash
                ? "hurt"
                : e.speed
                  ? "run"
                  : "idle";
    const custom = ["S", "H", "C", "L", "F"].includes(e.role);
    if (gpu?.sprites) {
      const period = action === "run" ? 55 * Math.PI * 2 : 1200;
      const frame = Math.floor(
        (e.age % period) / (action === "idle" ? 58 : 33),
      );
      const direction =
        (((Math.round((e.angle * 12) / Math.PI) % 24) + 36) % 24) - 12;
      const mirrored = Math.abs(direction) > 6;
      const canonical = mirrored
        ? Math.sign(direction) * 12 - direction
        : direction;
      const key =
        custom || b || e.flash
          ? ""
          : [e.kind, action, canonical, frame].join("/");
      gpu.stamp(
        e.x,
        e.y,
        b ? 320 : 112,
        key,
        (ctx) => {
          if (key)
            draw(
              ctx,
              e.kind,
              0,
              0,
              (canonical * Math.PI) / 12,
              action,
              frame * (action === "idle" ? 58 : 33),
            );
          else drawEnemy(ctx);
        },
        key && mirrored ? -e.scale : e.scale,
        1 / e.scale,
      );
      if (!b) {
        const w = (42 * e.hp) / e.max,
          color = e.kind === "practice" ? ice : "#ff8056";
        gpu.stamp(e.x, e.y - 45, 56, color + w, (ctx) => {
          ctx.beginPath();
          ctx.moveTo(-21, 0);
          ctx.lineTo(21, 0);
          ctx.lineWidth = 8;
          ctx.strokeStyle = ink;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-21, 0);
          ctx.lineTo(-21 + w, 0);
          ctx.lineWidth = 4;
          ctx.strokeStyle = color;
          ctx.stroke();
        });
      }
      continue;
    }
    c.save();
    c.translate(e.x, e.y);
    c.scale(e.scale, 1 / e.scale);
    drawEnemy(c);
    c.restore();
    function drawEnemy(c: CanvasRenderingContext2D) {
      if (custom) return creature(c, e);
      const heat = !b
        ? 0
        : b.state === "warn"
          ? 1 - b.time / (e.hp <= e.max / 2 ? 670 : 950)
          : b.state === "charge" || b.state === "quake"
            ? 1
            : 0.22 + 0.17 * Math.sin(t / (e.hp <= e.max / 2 ? 78 : 170));
      if (e.flash && flash) {
        lit.clearRect(0, 0, 240, 240);
        actor(lit, e.kind, 120, 120, e.angle, action, e.age, heat);
        lit.globalCompositeOperation = "source-atop";
        lit.fillStyle = "#fffad6a8";
        lit.fillRect(0, 0, 240, 240);
        lit.globalCompositeOperation = "source-over";
        c.globalAlpha = 0.82;
        c.drawImage(flashCanvas, -120, -120);
      } else actor(c, e.kind, 0, 0, e.angle, action, e.age, heat);
    }
    if (!b) {
      line({ x: e.x - 21, y: e.y - 45 }, { x: e.x + 21, y: e.y - 45 }, ink, 8);
      line(
        { x: e.x - 21, y: e.y - 45 },
        { x: e.x - 21 + (42 * e.hp) / e.max, y: e.y - 45 },
        e.kind === "practice" ? ice : "#ff8056",
        4,
      );
    }
  }
  local(r.p.x, r.p.y, 248, "", () => {
    c.save();
    if (
      r.status === "play" &&
      r.health.isInvulnerable(t) &&
      flash &&
      !r.hurtTime
    )
      c.globalAlpha = 0.75 + 0.22 * Math.sin(t * 0.036);
    if (r.skill.isUltimateActive) {
      c.shadowColor = gold;
      c.shadowBlur = style.bloom ? 10 : 0;
      ring(r.p, 38 + 3 * Math.sin(t * 0.018), gold, 3, true);
      for (let i = 0; i < 8; i++)
        ring(step(r.p, (i * tau) / 8 + t * 0.007, 45), 1, "#fff69c", 3);
    }
    const injured = r.hurtTime > 0;
    const pose =
      r.status === "defeat"
        ? "death"
        : r.spin
          ? "spin"
          : r.dash
            ? "dash"
            : injured
              ? "hurt"
              : r.windup
                ? "draw"
                : r.actionTime
                  ? r.action
                  : r.move.x || r.move.y
                    ? "run"
                    : "idle";
    const progress =
      pose === "hurt"
        ? 1 - r.hurtTime / 250
        : pose === "draw"
          ? 1 - r.windup / 70
          : pose === "throw"
            ? 1 - r.actionTime / 230
            : pose === "catch"
              ? 1 - r.actionTime / 115
              : 0;
    const face =
      r.spear.busy || r.spear.rushing
        ? r.spear.angle
        : r.dash
          ? r.dashAngle
          : pose === "hurt"
            ? r.recoilAngle + Math.PI
            : pose === "throw"
              ? r.throwAngle
              : aim;
    if (pose === "throw" && progress < 0.6) {
      c.save();
      c.translate(r.p.x, r.p.y);
      c.rotate(face);
      c.globalAlpha *= 1 - progress / 0.6;
      const end = -0.4 + progress * 3;
      for (const radius of [40, 48, 51]) {
        c.beginPath();
        c.arc(0, 0, radius, end - 1.8, end);
        c.strokeStyle = radius === 48 ? "#fffcea" : "#80f7ff";
        c.lineWidth = radius === 48 ? 4 : 1.5;
        c.stroke();
      }
      c.restore();
    }
    ranger(
      c,
      r,
      {
        ...r.p,
        id: 0,
        pose,
        progress,
        facing: aim,
        angle: face,
        walk: r.move,
        ult: r.skill.isUltimateActive,
        lance: r.spear.extension,
        brace: !!r.spear.guard,
        disc: r.disc.isMoving,
        dashMs: r.dash,
        spinMs: r.spin,
        catchAngle: r.disc.catchAngle,
        throwAngle: r.throwAngle,
        recoil: r.recoilAngle,
      },
      t,
      surface(r.p.x, r.p.y),
      death,
    );
    c.restore();
  });
  if (r.spear.held) local(r.p.x, r.p.y, 480, "", () => lance(c, r));
  for (const e of r.effects)
    if (e.type === "spin")
      local(
        e.x,
        e.y,
        480,
        "wind" + style.particles + "/" + e.age + !!e.boosted,
        () => whirlwind(c, e.x, e.y, e.age, !!e.boosted, true),
      );
  if (r.disc.isMoving) {
    const d = r.disc.position;
    local(d.x, d.y, 160, "", () => {
      c.save();
      c.globalAlpha = Math.min(1, 0.25 + dist(d, r.p) / 78);
      actor(
        c,
        "disc",
        d.x,
        d.y,
        r.throwAngle,
        r.skill.isUltimateActive && !r.spear.rushing ? "burst" : "spin",
        t,
      );
      c.restore();
    });
  }
  if (gpu) c = gpu.overlay(c);
  drawForeground(c, v, t, r.p);
  for (const s of r.shots) {
    line(step(s, s.angle, -36), s, red, 9);
    ring(s, 10, ink, 4);
    c.fillStyle = red;
    c.fill();
    ring(s, 4, "#fffdb5", 5);
  }
  for (const e of r.effects)
    if (e.value || e.type === "heal") {
      c.save();
      const text = e.type === "heal" ? "+1" : String(e.value),
        x = e.x,
        y = e.y - 48 - e.age * 0.1;
      c.font = "900 24px system-ui";
      c.lineWidth = 5;
      c.strokeStyle = ink;
      c.fillStyle =
        e.type === "heal" ? "#91ffb3" : e.type === "double" ? ice : "#fff4b0";
      c.strokeText(text, x, y);
      c.fillText(text, x, y);
      c.restore();
    }
  if (shock?.type === "hurt" && flash && r.status === "play") {
    c.strokeStyle = "#ff452b88";
    c.lineWidth = 24;
    c.strokeRect(v.x, v.y, 1280, 720);
  }
  const target = r.fighting
    ? r.enemies
        .filter((e) => !e.home)
        .sort((a, b) => dist(a, r.p) - dist(b, r.p))[0]
    : r.direction;
  if (
    target &&
    (!r.fighting ||
      Math.abs(target.x - v.x - 640) > 590 ||
      Math.abs(target.y - v.y - 360) > 285) &&
    dist(target, r.p) > 90 &&
    !(r.cleared && r.stage === 8)
  ) {
    const a = bearing(r.p, target),
      m = step(r.p, a, 102 + 6 * Math.sin(t * 0.004));
    c.save();
    c.translate(m.x, m.y);
    c.rotate(a);
    c.fillStyle = r.fighting ? red : "#ffda66";
    c.strokeStyle = "#512e21";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(14, 0);
    c.lineTo(-9, -11);
    c.lineTo(-4, 0);
    c.lineTo(-9, 11);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
  ring(r.aim, 11, ink, 5);
  ring(r.aim, 11, "#fffddd", 2);
  for (let i = 0; i < 4; i++)
    line(step(r.aim, (i * tau) / 4, 9), step(r.aim, (i * tau) / 4, 18), ink, 3);
  c.restore();
}
