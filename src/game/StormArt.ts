import type { Run } from "./core/Run";
import type { Enemy } from "./core/Encounter";
import { bearing } from "./core/Encounter";
import { nodes } from "./world";
type C = CanvasRenderingContext2D;
const ink = "#182747",
  ivory = "#fff9d9",
  gold = "#ffcb60",
  ice = "#93fffa",
  tau = Math.PI * 2;
function shape(c: C, path: string, fill: string, w = 2) {
  const p = new Path2D(path);
  if (w >= 2 && fill.startsWith("#") && fill.length === 7) {
    const g = c.createLinearGradient(-8, -22, 12, 28);
    g.addColorStop(0, fill);
    g.addColorStop(0.48, fill);
    g.addColorStop(1, ink);
    c.fillStyle = g;
  } else c.fillStyle = fill;
  c.fill(p);
  if (w) {
    c.strokeStyle = ink;
    c.lineWidth = w;
    c.stroke(p);
  }
}
function oval(c: C, x: number, y: number, w: number, h: number, fill: string) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, tau);
  c.fillStyle = fill;
  c.fill();
}
function arc(
  c: C,
  x: number,
  y: number,
  r: number,
  color: string,
  w: number,
  a = 0,
  b = tau,
) {
  c.beginPath();
  c.arc(x, y, r, a, b);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
export function lance(c: C, r: Run) {
  const s = r.spear;
  if (!s.held || r.status === "defeat") return;
  c.save();
  c.translate(r.p.x, r.p.y + 6);
  const t = 420 - s.thrust,
    thrust = s.extension;
  c.rotate(
    (s.busy || s.rushing ? s.angle : bearing(r.p, r.aim)) +
      (0.65 * Math.max(0, s.swap - 90)) / 90,
  );
  if (s.guard) {
    arc(c, 0, 0, 61, "#43f8f94a", 26, -1.05, 1.05);
    arc(c, 0, 0, 70, ice, 4, -1.05, 1.05);
    c.rotate(1.2);
  }
  const end =
    88 +
    thrust * (s.counter ? 122 : s.rushing ? 102 : 87) -
    (s.thrust && t < 55 ? 16 : 0);
  const glow = s.rushing ? gold : ice;
  if (thrust > 0.15) {
    c.save();
    c.globalAlpha = thrust * 0.58;
    c.scale(end / 175, 1);
    shape(c, "M18 2 Q86 -17 183 0 Q87 19 18 2", glow, 0);
    shape(c, "M39 0 L153 -3 L182 0 L153 3Z", ivory, 0);
    c.restore();
  }
  c.translate(end, 0);
  // Keep the rear hand on the shaft even at full counter reach.
  c.save();
  c.scale(Math.max(1, (end + 12) / 145), 1);
  shape(c, "M-145 -3 L-24 -3 L-24 3 L-145 3Z", "#724637");
  shape(c, "M-145 -2 L-28 -2 L-28 0 L-145 0Z", "#edbb70", 0);
  c.restore();
  shape(c, "M-32 1 Q-45 9 -58 5 Q-47 16 -33 8 L-43 15 L-27 6Z", gold, 1);
  shape(c, "M0 0 L-24 -8 L-34 0 L-24 8Z", "#4186a7");
  shape(c, "M0 0 L-24 -7 L-29 -1Z", ivory, 0);
  shape(c, "M-24 7 L-3 1 L-21 2Z", glow, 0);
  shape(c, "M-37 -5 H-29 V5 H-37Z", gold, 1);
  for (const x of [12 + thrust * 13, -9 + thrust * 12]) {
    oval(c, x - end, 0, 6, 5, ink);
    oval(c, x - end, -1, 4, 3, "#da8941");
  }
  if (s.counter > 130) {
    c.rotate(0.8);
    c.fillStyle = ivory;
    c.fillRect(-24, -2, 48, 4);
    c.fillRect(-2, -24, 4, 48);
  }
  c.restore();
}
export function creature(c: C, e: Enemy) {
  const t = e.age;
  c.save();
  oval(c, 0, 17, e.falcon ? 66 : 27, e.falcon ? 23 : 10, "#14243752");
  if (e.flash) c.globalAlpha = 0.68;
  c.rotate(e.angle);
  if (e.falcon) {
    if (e.boss?.state === "warn")
      arc(c, 0, 0, 72, "#fffbbc", 3, t * 0.007, t * 0.007 + 4);
    const beat = e.boss?.state === "stun" ? -0.34 : Math.sin(t / 132) * 0.38;
    c.scale(e.boss?.state === "warn" ? 1.08 : 1, 1);
    shape(
      c,
      "M0 -23 L-105 -32 L-66 -6 L-111 0 L-71 12 L-94 34 L0 23Z",
      "#263561",
      4,
    );
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(1, sign);
      c.rotate(beat);
      for (let i = 0; i < 6; i++) {
        c.save();
        c.translate(26 - i * 10, 5);
        c.rotate(i * 0.15);
        shape(
          c,
          "M0 0 Q27 43 -13 119 Q-27 61 -23 19Z",
          i % 2 ? "#335192" : "#476cc0",
          3,
        );
        shape(c, "M8 44 L-12 114 L-8 68 L-16 72Z", i % 2 ? ice : "#98b4ff", 0);
        c.restore();
      }
      shape(
        c,
        "M38 1 Q62 44 21 84 L25 59 L5 71 L7 43 L-20 58 L-39 6Z",
        "#539ee0",
        4,
      );
      shape(c, "M34 5 Q57 45 25 73 L32 45 L11 56 L14 33 L-18 47Z", ivory, 0);
      c.restore();
    }
    shape(c, "M47 0 Q18 -64 -58 -10 L-78 0 L-58 12 Q17 62 47 0Z", "#193864", 4);
    shape(
      c,
      "M65 0 Q47 -30 -9 -34 L4 -17 L-20 -14 L2 0 L-20 14 L4 17 L-9 34 Q47 30 65 0Z",
      ivory,
      3,
    );
    shape(c, "M37 -12 Q74 -16 73 9 L62 4 L42 14Z", gold, 3);
    for (const y of [-14, 14]) {
      oval(c, 29, y, 10, 6, ink);
      oval(c, 31, y, 5, 4, ice);
      oval(c, 33, y, 2, 3, ink);
    }
    shape(c, "M-7 0 L-30 -16 L-54 0 L-30 16Z", gold);
    shape(
      c,
      "M-14 0 L-30 -11 L-46 0 L-30 11Z",
      e.boss?.state === "stun" ? ivory : ice,
    );
  } else if (e.role === "H") {
    c.translate(e.windup ? -5 : 0, 0);
    oval(c, -6, 0, 22, 13, ink);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(1, side);
      oval(c, -11 + Math.sin(t / 55) * 6, 12, 10, 5, "#37647a");
      shape(c, "M11 7 L-3 19 L0 5Z", "#fff3cf");
      c.restore();
    }
    for (const k of [-1, 1]) {
      c.save();
      c.scale(1, k);
      oval(c, Math.sin(t / 55) * 7 * k + 7, 13, 11, 5, ink);
      shape(c, "M-7 1 L-21 15 L5 12 L13 20 L26 6 L38 1Z", "#357a88");
      shape(c, "M22 8 L1 15 L-16 22 L-5 6 L-27 3 L0 0Z", "#ecba65");
      oval(c, 23, 5, 6, 4, ink);
      oval(c, 24, 5, 4, 2, ice);
      c.restore();
    }
    oval(c, 36, 0, 4, 4, ink);
    shape(c, "M-6 -9 Q-35 -17 -42 6 Q-21 -5 -8 8Z", "#256476");
  } else if (e.role === "S") {
    oval(c, 0, 0, 24, 24, ink);
    oval(c, -3, 0, 19, 18, "#97715b");
    shape(c, "M-21 0 L-10 -13 L7 -9 L10 9 L-10 13Z", gold);
    c.rotate(e.ai.stun ? 1.5 : 0);
    shape(c, "M6 -28 Q46 0 6 28 L0 17 Q19 0 0 -17Z", "#b66633", 3);
    arc(c, -10, 0, 32, gold, 5, -0.94, 0.94);
    shape(c, "M14 0 L23 -9 L30 0 L23 9Z", ice);
  } else {
    c.translate(0, Math.sin(t / 220) * 3);
    const mage = e.role === "L";
    arc(c, 0, 0, 24, mage ? gold : ink, 4);
    shape(
      c,
      "M-32 0 L-10 -21 L16 -13 L24 0 L16 13 L-10 21Z",
      mage ? "#7849bd" : "#285883",
    );
    shape(
      c,
      "M-26 -19 L8 -15 L20 0 L8 15 L-26 19 L-10 0Z",
      mage ? "#c68aff" : gold,
    );
    oval(c, 10, 0, 11, 12, ink);
    oval(c, 13, 0, 6, 8, mage ? "#ffaaff" : ice);
    if (mage)
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2 + t * 0.0006 * (i === 0 ? 1 : 0));
        oval(c, 26, 0, 5, 5, ivory);
      }
    else {
      arc(c, -12, 0, 36, ink, 6, -1.13, 1.13);
      arc(c, -12, 0, 36, gold, 3, -1.13, 1.13);
      shape(c, "M9 0 L30 -4 L41 0 L30 4Z", ivory);
    }
  }
  c.restore();
}
export function storm(c: C, r: Run) {
  const t = r.clock;
  c.save();
  if (r.gate) {
    c.translate(r.portal.x, r.portal.y - 20);
    c.scale(0.76, 1);
    oval(c, 0, 0, 70, 70, "#136892");
    arc(c, 0, 0, 74, ink, 13);
    arc(c, 0, 0, 74, gold, 6);
    for (let i = 0; i < 12; i++) {
      c.rotate(t * 0.00025 + 0.52);
      arc(c, 0, 0, 12 + i * 5, ice, 3, 0, 3.9);
      oval(c, 74, 0, 5, 5, ivory);
    }
  } else if (r.stage >= 5) {
    if (r.stage === 5 && r.stageTime < 3700) {
      // A passing wing shadow foreshadows the second boss.
      c.save();
      c.translate(9200 + r.stageTime * 0.65, 280 + Math.sin(t / 480) * 95);
      c.globalAlpha = 0.21;
      shape(
        c,
        "M62 0 L16 -19 Q-16 -94 -6 -142 Q-66 -76 -45 -13 L-88 -26 L-77 0 L-88 26 L-45 13 Q-66 76 -6 142 Q-16 94 16 19Z",
        ink,
        0,
      );
      c.restore();
    }
    if (r.stage === 7 && r.stageTime < 1800) {
      const m = { x: 14300, y: -1030 };
      arc(c, m.x, m.y, 81, "#ff8b68", 3);
      if (r.stageTime < 1350)
        arc(c, m.x, m.y, 81 * (1 - r.stageTime / 1350), gold, 3);
      else lightning(c, m.x, m.y, 1 - (r.stageTime - 1350) / 450);
    }
    for (const effect of r.effects)
      if (effect.type === "thunder")
        lightning(c, effect.x, effect.y, 1 - effect.age / 450);

    const n = nodes[r.area.end]!;
    c.save();
    c.translate(n.x, n.y);
    c.scale(1, 0.8);
    for (const rad of [198, 207, 246]) arc(c, 0, 0, rad, "#fce6a873", 4);
    for (let i = 0; i < 16; i++) {
      c.rotate(tau / 16);
      shape(c, "M203 0 L225 -9 L244 0 L225 9Z", "#ffe79599", 0);
    }
    c.restore();
    for (const a of nodes.slice(23)) {
      if (Math.abs(a.x - r.p.x) > 950 || Math.abs(a.y - r.p.y) > 650) continue;
      c.save();
      c.translate(a.x - 60, a.y - a.r * 0.72);
      shape(c, "M-13 5 L-4 -101 L2 -121 L6 -101 L15 4Z", "#366080", 3);
      shape(c, "M-6 -99 L6 -99 L13 -4 L2 -1Z", "#a7c9cb", 0);
      c.translate(0, -97);
      c.rotate(Math.sin(t * 0.004 + a.x) * 0.08);
      shape(
        c,
        "M0 0 Q40 -20 85 0 L60 12 L73 24 Q47 14 0 31Z",
        a.stage === 5 ? ivory : "#55cec9",
      );
      shape(c, "M7 12 L27 2 L35 8 L22 20Z", gold, 0);
      c.restore();
    }
    if (r.stage === 7) {
      c.strokeStyle = "#b2f3ff73";
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < 125; i++) {
        const x = r.p.x - 830 + ((i * 137 + t * 0.18) % 1640),
          y = r.p.y - 490 + ((i * 189 + t * 0.68) % 970);
        c.moveTo(x, y);
        c.lineTo(x + 6, y + 22);
      }
      c.stroke();
    }
  }
  c.restore();
}

function lightning(c: C, x: number, y: number, life: number) {
  c.save();
  c.translate(x, y);
  c.globalAlpha *= life;
  c.beginPath();
  c.moveTo(39, -410);
  c.lineTo(-12, -173);
  c.lineTo(18, -188);
  c.lineTo(-17, -79);
  c.lineTo(8, -90);
  c.lineTo(0, 0);
  for (const [w, col] of [
    [22, "#7168ffa0"],
    [9, "#b1fbff"],
    [4, ivory],
  ] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  arc(c, 0, 0, 81, ice, 5 * life);
  c.restore();
}
