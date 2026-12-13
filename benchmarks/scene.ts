import { Run } from "@game/core/Run";
import { Enemy } from "@game/core/Encounter";
import { paint } from "@game/field";
import { nodes } from "@game/world";
export async function profile(mode, soak) {
  const gl = document.createElement("canvas").getContext("webgl2");
  const ext = gl?.getExtension("WEBGL_debug_renderer_info");
  const backend = ext
    ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
    : "unknown";
  const canvas = document.createElement("canvas");
  document.body.replaceChildren(canvas);
  const ctx = canvas.getContext("2d");
  canvas.width = mode === "720" ? 1280 : 1920;
  canvas.height = (canvas.width * 9) / 16;
  const batch = window.Tiles?.createLayer(canvas);
  if (window.Tiles && !batch) throw Error("no gl");
  const cases = [
    "zone0",
    "zone1",
    "zone2",
    "zone3",
    "zone4",
    "mob10",
    "mob50",
    "mob100",
    "mob200",
    "mob500",
    "shot100",
    "shot300",
    "shot1000",
    "spin2",
    "spin6",
    "spin12",
  ];
  let run,
    tag = "",
    last = 0,
    frames = [],
    memory = [],
    next = 0,
    sample = [],
    start = performance.now();
  const duration = soak ? 1800000 : 30000;
  while (true) {
    const now = await new Promise(requestAnimationFrame),
      elapsed = now - start - 5000;
    if (elapsed >= duration) break;
    const label =
      cases[
        Math.floor(((Math.max(0, elapsed) % 30000) / 30000) * cases.length)
      ];
    const n = +label.match(/\d+/)[0];
    if (tag !== label) {
      tag = label;
      run = new Run();
      run.stage = label.startsWith("zone") ? n : 1;
      run.retry();
      const center = nodes[run.area.end];
      run.p = { x: center.x, y: center.y };
      run.enemies = Array.from(
        { length: label.startsWith("mob") ? n : run.stage === 4 ? 1 : 6 },
        (_, i) =>
          new Enemy(
            i + 1,
            run.stage === 4 ? "boss" : "melee",
            center.x + ((i * 137) % 760) - 380,
            center.y + ((i * 71) % 460) - 230,
            999,
          ),
      );
      run.health.tryDamage = () => false;
    }
    if (tag.startsWith("shot"))
      run.shots = Array.from({ length: n }, (_, i) => ({
        x: run.p.x + ((i * 41) % 900) - 450,
        y: run.p.y + ((i * 71) % 500) - 250,
        angle: i,
        range: 500,
      }));
    if (tag.startsWith("spin")) {
      run.effects = [];
      for (let i = 0; i < n; i++) {
        run.effect(
          {
            x: run.p.x + ((i * 173) % 800) - 400,
            y: run.p.y + ((i * 97) % 420) - 210,
          },
          "spin",
          0,
        );
        run.effects.at(-1).age = run.clock % 410;
      }
    }
    const t = performance.now();
    run.advance(15);
    const t1 = performance.now();
    ctx.setTransform(canvas.width / 1280, 0, 0, canvas.width / 1280, 0, 0);
    paint(
      ctx,
      run,
      true,
      true,
      undefined,
      0,
      { x: run.p.x - 640 + Math.sin(run.clock / 300) * 50, y: run.p.y - 360 },
      batch,
    );
    const dt = now - last;
    if (elapsed >= 0)
      frames.push([
        tag,
        dt,
        t1 - t,
        performance.now() - t1,
        canvas.width,
        run.candidates ?? run.enemies.length ** 2,
      ]);
    if (elapsed >= next) {
      memory.push([elapsed, performance.memory?.usedJSHeapSize]);
      next += 10000;
    }
    if (mode === "auto" && last) {
      sample.push(dt);
      if (sample.length === 36) {
        if (canvas.width > 1280 && sample.reduce((x, y) => x + y) > 650) {
          canvas.width = 1280;
          canvas.height = 720;
        }
        sample = [];
      }
    }
    last = now;
  }
  return {
    backend,
    uploads: batch?.uploads,
    memory,
    frames,
    fps: (frames.length * 1000) / duration,
  };
}
