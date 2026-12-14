import { Run } from "@game/core/Run";
import { Enemy } from "@game/core/Encounter";
import { nodes } from "@game/world";
import { paint } from "@game/field";
import { Field } from "@arena/render";
import { Arena } from "@arena/simulation";
import { WorldRenderer } from "../src/game/WorldRenderer";

export function fixture(label, gl, width) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = (width * 9) / 16;
  document.body.style.cssText = "margin:0;overflow:hidden";
  document.body.replaceChildren(canvas);
  const c = canvas.getContext("2d", { alpha: gl || label === "arena" });
  const duel = label === "arena";
  const field = duel ? new Field(c, gl) : null;
  const gpu = duel ? field.renderer : new WorldRenderer(canvas, gl);
  const a = new Arena();
  a.advance(3010);
  const state = a.snapshot();
  state.players.forEach((p, i) =>
    Object.assign(p, {
      x: 1470 + i * 260,
      y: 1000,
      ult: 2000,
      disc: { x: 1510 + i * 190, y: 930, phase: "outgoing" },
    }),
  );
  const run = new Run();
  const n = Number(label.match(/\d+/)?.[0] || 0);
  run.stage = label.startsWith("zone") ? n : 1;
  run.retry();
  let center = nodes[run.area.end];
  run.p = { x: center.x - 120, y: center.y };
  run.aim = { x: center.x + 230, y: center.y };
  run.enemies = Array.from(
    { length: label.startsWith("mob") ? n : run.stage === 4 ? 1 : 6 },
    (_, i) =>
      new Enemy(
        i + 1,
        run.stage === 4 ? "boss" : i % 3 ? "melee" : "ranged",
        center.x + ((i * 137 + 590) % 760) - 380,
        center.y + ((i * 71 + 210) % 460) - 230,
        999,
      ),
  );
  run.health.tryDamage = () => false;
  run.skill.addActualDamage(25);
  run.ultRequest = true;
  run.queue(run.aim);
  run.advance(270);
  const camera = { x: center.x - 640.25, y: center.y - 360.75 };
  function frame(i, still = false) {
    const start = performance.now();
    if (label === "tour" && i % 900 === 0) {
      run.stage = (i / 900) % 5;
      run.retry();
      center = nodes[run.area.end];
      run.p = { x: center.x - 120, y: center.y };
      camera.y = center.y - 360.75;
      run.enemies = Array.from(
        { length: run.stage === 4 ? 1 : 10 },
        (_, j) =>
          new Enemy(
            j + 1,
            run.stage === 4 ? "boss" : "melee",
            center.x + 35 * j,
            center.y - 80,
            999,
          ),
      );
    }
    if (!still && !duel) run.advance(15);
    const age = still ? 130 : (i * 15) % 450;
    if (label.startsWith("shot"))
      run.shots = Array.from({ length: n }, (_, j) => ({
        x: run.p.x + ((j * 41) % 900) - 450,
        y: run.p.y + ((j * 71) % 500) - 250,
        angle: j,
        range: 500,
      }));
    if (still || label === "tour" || label.startsWith("spin")) {
      run.effects = [];
      for (let j = 0; j < (label.startsWith("spin") ? n : 1); j++) {
        run.effect(
          {
            x: center.x + 90 - ((j * 173) % 500),
            y: center.y + ((j * 97) % 420) - 80,
          },
          "spin",
          0,
        );
        run.effects.at(-1).age = age;
      }
    }
    camera.x = center.x - 640.25 + Math.sin(i / 20) * 50;
    const t = performance.now();
    c.setTransform(canvas.width / 1280, 0, 0, canvas.width / 1280, 0, 0);
    if (duel) {
      const time = 130 + i * 15;
      field.draw(
        state,
        0,
        { x: 700, y: 400 },
        time,
        state.players.map((o) => ({
          kind: "spin",
          x: o.x,
          y: o.y,
          at: time - age,
          owner: o.id,
        })),
        "",
      );
    } else paint(c, run, true, true, undefined, 0, camera, gpu?.ground, gpu);
    return [
      t - start,
      performance.now() - t,
      gpu?.sprites?.draws || 0,
      (gpu?.ground?.uploads || 0) + (gpu?.sprites?.uploads || 0),
      canvas.width,
    ];
  }
  return { frame, canvas, gpu };
}
export async function measure({
  label,
  gl,
  width,
  auto,
  duration,
  warmup,
  timers,
  visual,
}) {
  let seed = 707;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const { frame, canvas, gpu } = fixture(label, gl, width);
  const probe = document.createElement("canvas").getContext("webgl2");
  const gpuInfo = (g) => {
    const e = g.getExtension("WEBGL_debug_renderer_info");
    const name = e && g.getParameter(e.UNMASKED_RENDERER_WEBGL);
    if (!/RTX 5060 Laptop/.test(name) || g.getError() !== 0)
      throw Error("invalid renderer " + name);
    return name;
  };
  const names = gl
    ? [gpuInfo(gpu.ground.gl), gpuInfo(gpu.sprites.gl)]
    : [gpuInfo(probe)];
  if (visual) {
    frame(0, true);
    frame(0, true);
    const out = document.createElement("canvas");
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext("2d");
    for (const el of document.querySelectorAll("canvas"))
      ctx.drawImage(el, 0, 0);
    return out.toDataURL();
  }
  // Sparse per-context samples for the optional extended suite. Never wait
  // synchronously or combine independent GPU timelines into a frame duration.
  const passes =
    gl && timers
      ? [gpu.ground.gl, gpu.sprites.gl].map((g) => {
          const ext = g.getExtension("EXT_disjoint_timer_query_webgl2");
          let active = null;
          const ms = [];
          return {
            ms,
            begin() {
              if (!ext) return;
              if (active) {
                if (!g.getQueryParameter(active, g.QUERY_RESULT_AVAILABLE))
                  return;
                if (!g.getParameter(ext.GPU_DISJOINT_EXT))
                  ms.push(g.getQueryParameter(active, g.QUERY_RESULT) / 1e6);
                g.deleteQuery(active);
              }
              active = g.createQuery();
              if (!active) return;
              g.beginQuery(ext.TIME_ELAPSED_EXT, active);
              return true;
            },
            end() {
              g.endQuery(ext.TIME_ELAPSED_EXT);
            },
            close() {
              if (active) g.deleteQuery(active);
            },
          };
        })
      : [];
  let start = performance.now(),
    last = 0,
    frames = [],
    mem = [],
    next = 0,
    i = 0,
    elapsed = 0,
    windowMs = 0;
  while (true) {
    const t = await new Promise(requestAnimationFrame);
    elapsed = t - start - warmup;
    if (elapsed >= duration) break;
    const sampling =
      passes.length && elapsed >= 0 && i % 120 === 0
        ? passes.filter((pass) => pass.begin())
        : null;
    const row = frame(i++);
    if (sampling) for (const pass of sampling) pass.end();
    if (!auto && canvas.width !== width) throw Error("native size changed");
    if (gl && canvas.dataset.backend !== "webgl2") throw Error("lost GPU");
    if (document.hidden) throw Error("background page");
    if (elapsed >= 0 && last) frames.push([t - last, ...row]);
    if (auto && last) {
      windowMs += t - last;
      if (i % 36 === 0) {
        if (windowMs > 650 && canvas.width > 1280) {
          canvas.width = 1280;
          canvas.height = 720;
        }
        windowMs = 0;
      }
    }
    last = t;
    if (elapsed >= next) {
      mem.push([
        elapsed,
        performance.memory?.usedJSHeapSize,
        row[2],
        row[3],
        gpu?.sprites?.slots.size,
        gpu?.ground?.slots.size,
      ]);
      if (duration > 60000 && frames.length)
        await window.chunk(frames.splice(0));
      next += 10000;
    }
  }
  if (gl) {
    for (const g of [gpu.ground.gl, gpu.sprites.gl]) {
      if (
        g.drawingBufferWidth !== canvas.width ||
        g.drawingBufferHeight !== canvas.height
      )
        throw Error("internal size");
    }
    gpuInfo(gpu.ground.gl);
    gpuInfo(gpu.sprites.gl);
  }
  for (const pass of passes) pass.close();
  return {
    names,
    sampledGpuMs: passes.map((p) => p.ms),
    gpuTimerAvailable:
      gl && !!gpu.sprites.gl.getExtension("EXT_disjoint_timer_query_webgl2"),
    frames,
    mem,
    elapsed,
    viewport: [innerWidth, innerHeight, devicePixelRatio],
    actual: [canvas.width, canvas.height],
  };
}
