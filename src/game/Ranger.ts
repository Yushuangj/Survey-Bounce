import { actor } from "./actors";
import { style, reduced } from "./look";
import type { Vec2 } from "./types";
type C = CanvasRenderingContext2D;
const { sin, cos, PI, hypot, abs, min, max } = Math;
const paths = new Map<string, Path2D>();
const ink = "#182039",
  gold = "#ffd574",
  ivory = "#fff5c6";
type State = {
  last: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  stride: number;
  brake: number;
  chain: Vec2[];
  dust: { x: number; y: number; at: number; dir: number }[];
};
const rigs = new WeakMap<object, Map<number, State>>();
export type PresentationState = Vec2 & {
  id: number;
  facing: number;
  angle: number;
  pose: string;
  walk: Vec2;
  progress: number;
  ult: number | boolean;
  lance?: number;
  brace?: boolean;
  disc: unknown;
  dashMs: number;
  spinMs: number;
  catchAngle: number;
  throwAngle: number;
  recoil: number;
};
export function dashType(angle: number, face: number) {
  const d = cos(angle - face);
  return d >= 0.5 ? 1 : d <= -0.5 ? -1 : 0;
}
export function ranger(
  c: C,
  owner: object,
  p: PresentationState,
  t: number,
  material: string,
  death = 0,
  ghost = false,
) {
  const { x, y, pose, progress: u } = p;
  const dash = pose === "dash",
    spin = pose === "spin",
    hurt = pose === "hurt",
    dead = pose === "death",
    draw = pose === "draw",
    caught = pose === "catch",
    toss = pose === "throw";
  const a = dash ? p.angle : Math.atan2(p.walk.y, p.walk.x);
  const d = dashType(a, p.facing),
    boost = !!p.ult;
  const aim = spin
    ? p.facing + 2 * PI * (1 - p.spinMs / 200)
    : hurt
      ? p.recoil + PI
      : toss
        ? p.throwAngle
        : caught
          ? p.catchAngle
          : p.facing;
  const flip = cos(aim) < 0 ? -1 : 1,
    back = sin(aim) < -0.53;
  let map = rigs.get(owner);
  if (!map) rigs.set(owner, (map = new Map()));
  let m = map.get(p.id);
  if (
    !m ||
    t < m.last ||
    t - m.last > 280 ||
    hypot(x - m.x, y - m.y) > 190 ||
    ghost
  ) {
    m = {
      last: t,
      x,
      y,
      vx: 0,
      vy: 0,
      stride: 0,
      brake: 0,
      chain: [],
      dust: [],
    };
    if (!ghost) map.set(p.id, m);
  }
  const dt = min(60, t - m.last),
    dx = x - m.x,
    dy = y - m.y,
    path = hypot(dx, dy);
  const active = !dead && !spin && (dash || !!(p.walk.x || p.walk.y));
  const vx = active ? cos(a) : 0,
    vy = active ? sin(a) : 0;
  const pace = min(1, hypot(m.vx, m.vy));
  if (dt > 0) {
    const turn =
      pace > 0.68 && m.brake < 0.3 && (!active || m.vx * vx + m.vy * vy < -0.2);
    const prev = m.stride;
    m.stride += min(path, dt * 0.31) / 15;
    if (turn) m.brake = 1;
    if (
      !ghost &&
      (turn || (Math.floor(prev / PI) !== Math.floor(m.stride / PI) && active))
    ) {
      m.dust.push({ x: x + sin(m.stride + 1) * 6, y: y + 29, at: t, dir: a });
    }
    m.dust = m.dust.filter((q) => t - q.at < 285);
    const h = 1 - Math.exp(-dt / 57);
    m.vx += (vx - m.vx) * h;
    m.vy += (vy - m.vy) * h;
    m.brake *= Math.exp(-dt / 85);
    m.x = x;
    m.y = y;
    m.last = t;
  }
  const pulse = sin(PI * max(0, min(1, 1 - p.dashMs / 120))),
    beat = sin(m.stride) * pace;
  const kneel = dead ? min(1, death / 350) : 0;
  const cut = toss ? sin(min(1, u * 1.65) * PI) : 0,
    wind = draw ? sin(u * 1.57) : 0,
    catching = caught ? sin(PI * u) : 0;
  const twist = dash && d === 0 ? sin(a - p.facing) * pulse : 0;
  const lean =
    (p.lance ?? 0) * 0.36 -
    (p.brace ? 0.18 : 0) +
    twist * 0.33 +
    flip * (m.vx * 0.14 + (dash ? cos(a) * (0.23 + 0.32 * pulse) : 0)) +
    cut * 0.32 -
    wind * 0.32 -
    catching * 0.27 -
    (hurt ? 0.46 * (1 - u) : 0) +
    kneel * 0.48;
  const rise =
    (dash ? 5 + pulse * (d === 1 ? 7 : 3) : 0) +
    m.brake * 3 +
    (p.lance ?? 0) * 4 +
    (p.brace ? 3 : 0) +
    wind * 3 +
    kneel * 11 -
    abs(beat) * 3 +
    sin(t / 330) * 0.85;
  const paint = (s: string, color: string | CanvasGradient, w = 0) => {
    let q = paths.get(s);
    if (!q) paths.set(s, (q = new Path2D(s)));
    c.fillStyle = color;
    c.fill(q);
    if (w) {
      c.strokeStyle = ink;
      c.lineWidth = w;
      c.stroke(q);
    }
  };
  function oval(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string | CanvasGradient,
    rot = 0,
  ) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, rot, 0, 2 * PI);
    c.fill();
  }
  function line(
    x: number,
    y: number,
    x1: number,
    y1: number,
    w: number,
    col: string,
  ) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x1, y1);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  }
  function grad(y: number, end: number, ...cols: string[]) {
    const g = c.createLinearGradient(0, y, 2, end);
    cols.forEach((v, i) => g.addColorStop(i / (cols.length - 1), v));
    return g;
  }
  c.save();
  c.shadowBlur = 0;
  c.translate(x, y);
  c.lineJoin = c.lineCap = "round";
  if (dead) c.globalAlpha *= 1 - min(1, max(0, death - 240) / 260);
  oval(0, 29, 23, 6, "#12243155");
  oval(0, 29, 14, 3, "#11233755");
  if (!ghost)
    for (const q of m.dust) {
      const f = (t - q.at) / 285;
      c.save();
      c.translate(q.x - x, q.y - y);
      c.globalAlpha *= 0.72 * (1 - f);
      if (material === "water") {
        c.strokeStyle = "#c4ffff";
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(0, 0, 4 + 25 * f, 2 + 11 * f, 0, 0, 2 * PI);
        c.stroke();
      }
      for (let i = 0; i < 4 * style.particles; i++) {
        const b = i * 2.4 + q.dir,
          leaf = material === "grass";
        oval(
          cos(b) * f * 19 - sin(b) * 4,
          sin(b) * 6 * f - 13 * sin(f * PI),
          leaf ? 3.6 : 1 + f * 3,
          1.4,
          leaf
            ? i % 2
              ? "#c6ef72"
              : "#50995a"
            : material === "water"
              ? "#e9ffff"
              : "#ffe1ae",
          b + f * 5,
        );
      }
      c.restore();
    }
  if (dash && !ghost) {
    c.save();
    c.rotate(a);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(1, side);
      c.globalAlpha = 0.5 + 0.4 * pulse;
      paint(
        "M-91 20 Q-12 36 35 6 Q13 38 -91 20Z",
        boost ? "#ffce40" : "#25cbdc",
      );
      paint("M-82 22 Q-7 34 35 6 Q4 37 -82 22Z", "#fffbdc");
      c.restore();
    }
    for (let i = 0; i < 7 * style.particles; i++) {
      const k = ((i * 17) % 43) - 21;
      c.globalAlpha = 0.85 * (0.5 + 0.5 * pulse);
      line(
        -85 + ((i * 29) % 42),
        k,
        8 - i * 6,
        k * 0.78,
        i % 2 ? 1 : 2,
        boost ? gold : i % 3 ? "#82efff" : "#faffff",
      );
    }
    c.restore();
  }
  // Constrained tail in world space. The knot follows the shoulder immediately.
  if (!ghost) {
    const root = { x: x - flip * 8 + lean * flip * 6, y: y - 6 + rise };
    let prev = root;
    const pts = [root];
    for (let i = 0; i < 9; i++) {
      const q = m.chain[i] ?? { ...prev };
      const targetX =
        prev.x - ((active ? m.vx * 1.45 : 0) + flip * (active ? 0.32 : 1)) * 7;
      const targetY =
        prev.y -
        (active ? m.vy * 8 : -2.6) +
        sin(t / 111 - i * 0.86) * 3 -
        (dash ? 2 : 0);
      const k = !m.chain[i] || reduced ? 1 : 1 - Math.exp(-dt / (26 + 2 * i));
      let ax = q.x + (targetX - q.x) * k - prev.x,
        ay = q.y + (targetY - q.y) * k - prev.y;
      if (abs(ax) + abs(ay) < 0.01) ax = -flip;
      const len = (active ? 7.5 : 5.7) / hypot(ax, ay);
      const point = { x: prev.x + ax * len, y: prev.y + ay * len };
      if (dt || !m.chain[i]) m.chain[i] = point;
      prev = m.chain[i]!;
      pts.push(prev);
    }
    c.save();
    c.translate(-x, -y);
    for (const [color, width, offset] of [
      [ink, 10, 0],
      ["#b71837", 7.6, 0],
      ["#ff412a", 5, -1],
      ["#ff9950", 1.2, -3],
    ] as const) {
      for (let i = 1; i < pts.length; i++) {
        const l = pts[i - 1]!,
          r = pts[i]!;
        line(
          l.x,
          l.y + offset,
          r.x,
          r.y + offset,
          width * (1 - i * 0.046),
          boost && i >= 8 && offset === -3 ? ivory : color,
        );
      }
    }
    c.restore();
  }
  c.scale(flip, 1);
  const step = dead ? 0 : beat,
    localX = flip * cos(a);
  for (const s of [-1, 1]) {
    const travel = dash ? s * (0.45 + pulse * 0.55) : step * s;
    const fx =
      s * 6 + travel * localX * (dash ? 14 : 10) - (dash ? localX * 7 : 0);
    const fy =
      28 -
      (dash && d < 0 ? 0 : 7 * max(0, travel)) +
      travel * sin(a) * 4 -
      kneel * 3;
    const knee = fx * 0.6 + 4 + 6 * kneel;
    line(s * 5, 10 + rise, knee, 19 + rise * 0.7, 10, ink);
    line(knee, 19 + rise * 0.7, fx, fy, 9, ink);
    line(s * 5, 10 + rise, knee, 19 + rise * 0.7, 6, "#405070");
    c.save();
    c.translate(fx, fy);
    c.rotate(travel * 0.28);
    paint(
      "M-4 -8 L4 -8 L4 -2 Q11 1 8 4 H-5Z",
      grad(-8, 5, "#c0733e", "#522634"),
      1.8,
    );
    line(-3, -5, 3, -5, 1.6, gold);
    c.restore();
  }
  c.save();
  c.translate(lean * 8, rise);
  c.rotate(lean);
  if (twist) c.transform(1, 0.16 * twist, -0.25 * twist, 1, 0, 0);
  const movingWeapon = draw || caught;
  const has = !p.disc && !spin && !ghost;
  function weapon() {
    if (!has) return;
    const take = draw ? u : caught ? 1 - u : 0;
    const hand = 24 * cos(Math.asin(sin(aim))),
      height = 24 * sin(aim);
    c.save();
    c.translate(
      (back ? 0 : -9) * (1 - take) + hand * take,
      1 + take * height - 14 * sin(take * PI),
    );
    c.rotate(-0.64 + take * 1.6 + kneel * 0.9);
    c.scale(0.46 + 0.38 * take, 0.61 + 0.23 * take);
    actor(c, "disc", 0, 0, 0.2, boost ? "drawBurst" : "draw", 0);
    c.restore();
  }
  if (!back && !movingWeapon) weapon();
  const teal = grad(-9, 20, "#64efd2", "#087786", "#103e59");
  function arm(s: number) {
    const aimY = Math.asin(sin(aim));
    const extended = s === 1 && (draw || caught || toss || spin || !!p.lance);
    const f =
      p.lance || 0
        ? p.lance!
        : draw
          ? u
          : caught
            ? 1 - u
            : toss
              ? 1 - min(1, u)
              : 1;
    const b = aimY + (toss ? -0.3 + 1.1 * u : draw ? -0.8 * (1 - u) : 0);
    const hx = extended
      ? 9 + f * (26 * cos(b) - 9)
      : s * 13 - step * 8 - (dash ? localX * 13 : 0) + twist * s * 9;
    const hy = extended
      ? 11 +
        f * (25 * sin(b) - 11) -
        12 * sin(f * PI) * (draw || caught ? 1 : 0)
      : 10 - s * step * 5 + (dash ? d * 4 : 0) - s * twist * 13;
    const ex = s * 14 + (hx - s * 14) * 0.46,
      ey = (hy - 5) * 0.5 + 4;
    line(8 * s, -5, ex, ey, 11, ink);
    line(8 * s, -5, ex, ey, 7, "#148d97");
    line(ex, ey, hx, hy, 10, ink);
    line(ex, ey, hx, hy, 6, "#90412a");
    oval(10 * s, -5, 6, 5, ink);
    oval(10 * s, -6, 5, 3.6, "#b17235");
    oval(10 * s, -7, 4, 1.8, gold);
    oval(hx, hy, 4.4, 4.4, ink);
    oval(hx, hy - 1, 3.4, 3.2, "#db8945");
    oval(hx - 1, hy - 2, 1.9, 0.9, ivory);
  }
  arm(1);
  paint(
    "M-10 -8 Q0 -13 10 -7 L9 6 L16 17 L6 16 L3 20 L-1 13 L-7 21 L-16 17 L-10 6Z",
    teal,
    2.2,
  );
  paint("M-8 -4 L-2 1 L-6 14 L-12 16 L-6 5Z", "#2db7b0");
  line(-7, -5, 7, 7, 4, ink);
  line(-7, -5, 7, 7, 2, "#b35d37");
  line(-10, 9, 10, 9, 5, "#522131");
  line(-10, 8, 10, 8, 1.4, "#ffa947");
  paint("M1 6L6 9L1 12L-3 9Z", gold, 1);
  arm(-1);
  if (back && !movingWeapon) weapon();
  c.save();
  c.translate(2 * abs(cos(aim)), -17 + sin(aim) * 1.6);
  c.rotate(-lean * 0.35 + step * 0.052);
  const hair = grad(-17, 10, "#db7541", "#76342d", "#341d31");
  paint(
    "M-14 9 L-13 2 L-18 4 L-16 -5 L-20 -6 L-11 -11 L-13 -16 L-3 -14 L3 -20 L5 -15 Q17 -16 17 -5 L20 -2 L15 0 L17 7 L11 5 L8 11Z",
    hair,
    2,
  );
  if (!back) {
    c.translate(2.2 * abs(cos(aim)), 0);
    oval(0, 1, 13.8, 11.4, ink);
    oval(0, 1, 12.6, 10.4, grad(-9, 10, "#bc5d3d", "#ffbd82", "#ffe0a2"));
    for (const side of [-1, 1]) {
      const eye = side * 5.4 + 1.5 * abs(cos(aim));
      oval(eye, 2, 2.3, hurt || dead || t % 3500 > 3400 ? 0.65 : 3.5, ink);
      if (!hurt && !dead && t % 3500 <= 3400)
        oval(eye - 0.6, 1, 0.85, 0.95, "#fff");
      line(eye - side * 2, -1.5, eye + side * 2, -3, 1.4, "#58222c");
    }
    line(2, 6, 4, 5.7, 1.1, "#923837");
    paint(
      "M-15 -1 L-16 -9 Q-4 -18 14 -10 L16 -4 L8 -6 L5 -3 L5 -7 L-5 -1 L-3 -5 L-10 2 L-10 -3 L-14 6Z",
      hair,
      1.4,
    );
  }
  c.rotate(0.07 * sin(t / 110) + step * 0.09);
  paint("M-15 -8 Q-5 -18 9 -12 L-3 -11 L0 -9 L-10 -6Z", "#ec9350");
  paint("M-15 -4 L-21 -10 L-16 -9 L-17 -13 L-10 -6Z", "#24d5c8", 1.4);
  paint("M-15 -5 L-9 -3 L-12 2 L-17 0Z", gold, 1.2);
  oval(-13, -2, 1.8, 1.6, "#157a91");
  c.restore();
  paint(
    "M-14 -11 Q-2 -5 12 -10 L14 -4 L5 0 L-11 -3Z",
    grad(-11, 0, "#ff9e50", "#ed3122", "#971434"),
    1.9,
  );
  paint("M-12 -10 Q0 -6 11 -9 Q3 -4 -12 -8Z", "#ffbd70");
  if (movingWeapon) weapon();
  if (!back && (draw || caught || toss || spin)) arm(1);
  if (hurt && style.flash && u < 0.46) {
    c.globalAlpha = 1 - u / 0.46;
    for (let i = 0; i < 7; i++) {
      c.rotate((PI * 2) / 7);
      paint("M31 0 L39 -2 L55 0 L38 2Z", i % 2 ? "#fff9dc" : "#ff6436");
    }
  }
  if (boost) {
    c.shadowColor = "#ffb12a";
    c.shadowBlur = 0;
    line(-10, 14, -5, 16, 1.6, gold);
    line(7, 13, 12, 15, 1.6, ivory);
    for (let i = 0; i < 6 * style.particles; i++)
      oval(
        sin(i * 2.5 + t * 0.003) * 22,
        22 - ((i * 31 + t * 0.054) % 60),
        1,
        2,
        ivory,
      );
  }
  c.restore();
  c.restore();
}
