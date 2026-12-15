import { style } from "./look";
// Original procedural wind animation. Both passes use the same world-space
// geometry, split at the waist so the upper arcs can pass behind the explorer.
const { PI, sin, cos, min, max, pow } = Math;
const turn = 2 * PI;
const unit = (t: number) => min(1, max(0, t));

export function whirlwind(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  age: number,
  boosted: boolean,
  front: boolean,
): void {
  if (age < 0 || age >= 450) return;
  const charge = unit(age / 50);
  const release = unit((age - 50) / 90);
  const sweep = unit((age - 140) / 60);
  const fade = unit((age - 200) / 250);
  const radius = 72 - 42 * charge + 55 * (1 - (1 - release) ** 2) + 35 * sweep;
  const phase = age * 0.026 - fade ** 2 * 2.7;
  const tint = boosted ? "#ffb733" : "#00edff";
  const edge = boosted ? "#ffef98" : "#97fff8";
  c.save();
  c.translate(x, y);
  c.lineCap = c.lineJoin = "round";

  if (!front) {
    const r = radius + 26;
    const halo = c.createRadialGradient(0, 0, 0, 0, 0, r);
    halo.addColorStop(0, "#8fffff00");
    halo.addColorStop(0.55, "#53f9ff24");
    halo.addColorStop(0.8, tint + "72");
    halo.addColorStop(1, tint + "00");
    c.save();
    c.globalAlpha *= (1 - fade) ** 2;
    c.fillStyle = halo;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.restore();
  }

  c.scale(1, 0.89);
  c.beginPath();
  c.rect(-220, front ? 0 : -220, 440, 220);
  c.clip();

  // A pressure ring rolls ahead of the three main blades.
  c.save();
  c.globalAlpha *= (0.32 + 0.59 * sweep) * (1 - fade) ** 3;
  c.strokeStyle = edge;
  c.lineWidth = 1 + 3 * sweep;
  c.beginPath();
  c.arc(0, 0, radius + 3 + fade * 38, 0, turn);
  c.stroke();
  c.restore();

  // Each slash has a translucent curved body and a narrow, white-hot lip.
  function blade(r: number, breadth: number, color: string, alpha: number) {
    c.save();
    c.globalAlpha *= alpha;
    c.scale(r, r);
    c.beginPath();
    c.moveTo(0.69, 0.39);
    c.bezierCurveTo(1.26, -0.1, 0.65, -1.11, -0.26, -0.93);
    c.bezierCurveTo(
      0.65,
      -1.11 + breadth,
      1.26 - breadth,
      -0.1 + breadth * 0.35,
      0.69,
      0.39,
    );
    c.fillStyle = color;
    c.fill();
    c.restore();
  }

  for (let i = 0; i < 3; i++) {
    c.save();
    c.rotate(phase + (i * turn) / 3);
    const r = radius + 21 * fade;
    const width = (0.07 + 0.24 * charge + 0.16 * sweep) * (1 - fade);
    c.globalAlpha *= (1 - fade) ** 1.6;
    blade(r * 1.05, width * 1.4, "#04cdea", 0.33);
    blade(r * 1.02, width * 1.13, boosted ? "#ffb421" : "#00bcd8", 0.82);
    blade(r, width, "#24ffed", 0.86);
    blade(r * 0.99, width * 0.68, edge, 0.98);
    blade(r * 1.01, width * 0.28, "#ffffff", 1);
    c.save();
    c.translate(r * 0.79, -r * 0.55);
    const flash = (8 + sin(i * 2 + phase * 2) * 4) * (1 - fade);
    c.scale(flash, flash);
    c.fillStyle = "#fff";
    c.beginPath();
    c.moveTo(0, -1);
    c.quadraticCurveTo(0.06, -0.12, 0.75, 0);
    c.quadraticCurveTo(0.1, 0.05, 0, 1);
    c.quadraticCurveTo(-0.09, 0.05, -0.75, 0);
    c.quadraticCurveTo(-0.1, -0.1, 0, -1);
    c.fill();
    c.restore();
    c.rotate(-0.27);
    blade(r * 1.1, width * 0.1, boosted ? "#fff899" : "#ffffff", 0.9);
    c.rotate(0.68);
    blade(r * 0.76, width * 0.16, boosted ? "#ffba42" : "#70ffff", 0.89);
    c.restore();
  }

  // Fixed per-particle phases keep the two passes in sync even during hit stop.
  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i * PI) / 2 - phase * 0.66);
    c.globalAlpha *= (1 - fade) ** 2 * charge;
    c.translate(radius + fade * 42, 0);
    c.fillStyle = boosted ? "#fff59c" : "#eeffff";
    c.beginPath();
    c.moveTo(0, -22);
    c.lineTo(3, -3);
    c.lineTo(13, 0);
    c.lineTo(3, 3);
    c.lineTo(0, 22);
    c.lineTo(-3, 3);
    c.lineTo(-13, 0);
    c.lineTo(-3, -3);
    c.fill();
    c.restore();
  }
  for (let i = 0; i < 30 * style.particles; i++) {
    const seed = (i * 0.41389 + 0.21) % 1;
    const a = i * 2.4 + phase * (0.8 + 0.08 * sin(5 * i));
    const r = radius * (0.58 + 0.56 * seed) + fade * (27 + seed * 44);
    c.save();
    c.translate(r * cos(a), r * sin(a));
    c.rotate(a);
    c.globalAlpha *= (1 - fade) * (0.4 + 0.59 * seed);
    if (age > 200 && i % 3 === 1) {
      c.globalAlpha *= unit(fade * 8);
      c.scale(1.12, 1.12);
      c.rotate(i + fade * 8);
      c.fillStyle = i % 2 ? "#d3ee64" : "#509b36";
      c.beginPath();
      c.moveTo(-7, 0);
      c.quadraticCurveTo(2, -6, 7, 0);
      c.quadraticCurveTo(-1, 6, -7, 0);
      c.strokeStyle = "#275c52";
      c.lineWidth = 1.25;
      c.stroke();
      c.fill();
      c.fillStyle = "#fcffce";
      c.fillRect(-5, -0.5, 8, 0.8);
    } else if (age > 200 && i % 3 === 0) {
      c.globalAlpha *= unit(fade * 8);
      c.fillStyle = "#ffeab58c";
      c.beginPath();
      c.ellipse(0, 0, 3 + fade * 6, 6 + fade * 10, 0.18, 0, turn);
      c.fill();
    } else {
      c.strokeStyle = i % 2 ? edge : "#fff";
      c.lineWidth = 1 + seed * 1.8;
      c.beginPath();
      c.moveTo(0, 0);
      if (age < 50) c.lineTo((1 - charge) * 22, -5);
      else c.quadraticCurveTo(0, -11 * seed, -3 * seed, -26 * seed);
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}
