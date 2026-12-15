import type { Vec2 } from "./types";
import type { TileBatch } from "./TileBatch";
import { style, reduced } from "./look";
type Light = Vec2 & { radius: number; power: number };
type C = CanvasRenderingContext2D;
export function lamps(
  p: Vec2,
  boost: unknown,
  spin: number,
  dash: number,
  disc?: Vec2 | null,
) {
  const lights: Light[] = [
    {
      x: p.x,
      y: p.y,
      radius: spin ? 202 : boost ? 163 : dash ? 106 : 88,
      power: spin ? (boost ? 1 : -1) : boost ? 0.55 : dash ? -0.48 : 0.15,
    },
  ];
  if (disc)
    lights.push({
      x: disc.x,
      y: disc.y,
      radius: 92,
      power: boost ? 0.55 : -0.45,
    });
  return lights;
}
export function lightGround(
  g: TileBatch | undefined,
  v: Vec2,
  t: number,
  lights: Light[],
) {
  if (!g) return;
  g.sky.set([
    t / 1000,
    g.gl.drawingBufferHeight,
    Number(style.air && !reduced),
    style.light,
  ]);
  g.lamps.fill(0);
  lights
    .slice(0, 6)
    .forEach((l, i) =>
      g.lamps.set(
        [l.x - v.x, l.y - v.y, l.radius, l.power * style.light],
        4 * i,
      ),
    );
}
export function sky(
  c: C,
  v: Vec2,
  t: number,
  stage: number,
  lights: Light[],
  gpu: boolean,
) {
  c.save();
  c.globalCompositeOperation = "lighter";
  for (const l of lights) {
    if (gpu && !style.bloom) continue;
    const g = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.radius);
    g.addColorStop(0, l.power > 0 ? "#ffad33" : "#24edff");
    g.addColorStop(1, "transparent");
    c.globalAlpha = Math.min(
      1,
      Math.abs(l.power) * style.light * (gpu ? 0.28 : style.bloom ? 1 : 0.75),
    );
    c.fillStyle = g;
    c.fillRect(l.x - l.radius, l.y - l.radius, l.radius * 2, l.radius * 2);
  }
  c.globalCompositeOperation = "source-over";
  const time = reduced ? 0 : t * 0.001;
  const tint =
    ["#ffef99", "#ffba6b", "#96ffee", "#73beff", "#ff641a"][stage] ?? "#ffef99";
  const x0 = Math.floor(v.x / 512) * 512;
  for (let i = 0; i < 4; i++) {
    const x = x0 + i * 512 + Math.sin(time * 0.38 + i + x0 / 512) * 25;
    const g = c.createLinearGradient(x, v.y, x + 285, v.y + 150);
    g.addColorStop(0, "transparent");
    g.addColorStop(0.46, tint);
    g.addColorStop(0.51, "transparent");
    g.addColorStop(0.6, tint);
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.globalAlpha = style.light * 0.063;
    c.fillRect(x - 440, v.y, 940, 720);
  }
  if (style.wind) {
    c.fillStyle = tint;
    for (let i = 0; i < 44 * style.particles; i++) {
      const x =
        v.x + ((((i * 457 + time * 18 - v.x) % 1380) + 1380) % 1380) - 50;
      const y =
        v.y +
        ((((i * 287 - time * (stage === 4 ? 45 : 10) - v.y) % 800) + 800) %
          800) -
        40;
      const a = time * 1.7 + i;
      c.globalAlpha = 0.32 + 0.28 * Math.sin(a);
      c.beginPath();
      c.ellipse(
        x + Math.cos(a) * 12,
        y,
        stage === 0 ? 4 : 2,
        1.45,
        a,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
  }
  c.restore();
}
