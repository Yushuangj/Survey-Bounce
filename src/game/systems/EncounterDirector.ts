import { detour, nodes, rocks, type Rock } from "../world";
import type { Vec2 } from "../types";
export type { Rock };
const regions = [
  {
    name: "晨曦营地",
    start: 0,
    end: 3,
    roads: ["T", "TT"],
    waves: ["TT", "MM", "MMM"],
    hp: 5,
  },
  {
    name: "赤岩峡谷",
    start: 5,
    end: 8,
    roads: ["MM", "MM"],
    waves: ["MMM", "MMMM", "MMMMM", "MMMMMM"],
    hp: 10,
  },
  {
    name: "遗迹矿谷",
    start: 10,
    end: 13,
    roads: ["H", "MRH"],
    waves: ["HMM", "MMMR", "MMRRH", "RMMRMH"],
    hp: 12,
  },
  {
    name: "幽光水境",
    start: 15,
    end: 18,
    roads: ["SM", "RMHH"],
    waves: ["SMMR", "RMMHR", "MMHRRS", "MRHRMS"],
    hp: 13,
  },
  { name: "熔火神殿", start: 20, end: 22, roads: [], waves: ["B"], hp: 235 },
  {
    name: "云帆渡口",
    start: 23,
    end: 26,
    roads: ["HM", "CMH"],
    waves: ["HMMR", "CMMHS", "MMRHSC"],
    hp: 11,
  },
  {
    name: "断翼回廊",
    start: 28,
    end: 31,
    roads: ["SMH", "CRM"],
    waves: ["SMMHC", "HHRMMS", "SCMRHMM"],
    hp: 12,
  },
  {
    name: "鸣雷庭院",
    start: 33,
    end: 36,
    roads: ["LM", "CHMS"],
    waves: ["LMMHR", "SMMHRC", "LSMHRMCH"],
    hp: 13,
  },
  { name: "风眼圣坛", start: 38, end: 40, roads: [], waves: ["B"], hp: 185 },
];
export const areas = regions.map((region, index) => ({
  ...region,
  id: index,
  next: index + 1 < regions.length ? index + 1 : null,
  boss: region.waves.includes("B"),
}));
export function route(p: Vec2, last = p.x > 9000 ? nodes.length - 1 : 22) {
  let best = Infinity,
    progress = 0;
  for (let i = last >= 23 ? 23 : 0; i < last; i++) {
    const a = nodes[i]!,
      b = nodes[i + 1]!,
      dx = b.x - a.x,
      dy = b.y - a.y;
    const u = Math.min(
      1,
      Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)),
    );
    const d = (p.x - a.x - u * dx) ** 2 + (p.y - a.y - u * dy) ** 2;
    if (d < best) {
      best = d;
      progress = i + u;
    }
  }
  return progress;
}
export function at(u: number) {
  const i = Math.min(nodes.length - 2, Math.max(0, Math.floor(u))),
    a = nodes[i]!,
    b = nodes[i + 1]!;
  const f = Math.min(1, Math.max(0, u - i));
  return { x: a.x + f * (b.x - a.x), y: a.y + f * (b.y - a.y) };
}
// Project onto the union of tapered disks. A locked exit truncates the walkable chain.
export function landing(
  p: Vec2,
  obstacles: Rock[] = rocks,
  radius = 18,
  last = p.x > 9000 ? nodes.length - 1 : 22,
) {
  let x = p.x,
    y = p.y,
    best = Infinity;
  for (let i = last >= 23 ? 23 : 0; i < last; i++) {
    const a = nodes[i]!,
      b = nodes[i + 1]!,
      dx = b.x - a.x,
      dy = b.y - a.y;
    const d2 = dx * dx + dy * dy,
      dr = b.r - a.r;
    const offX = p.x - a.x,
      offY = p.y - a.y;
    const u = Math.min(
      1,
      Math.max(
        0,
        (offX * dx +
          offY * dy +
          (dr * Math.abs(offX * dy - offY * dx)) / Math.sqrt(d2 - dr * dr)) /
          d2,
      ),
    );
    const vx = offX - u * dx,
      vy = offY - u * dy,
      d = Math.hypot(vx, vy);
    const outer = d - (a.r + dr * u - radius);
    if (outer <= 0) {
      best = 0;
      x = p.x;
      y = p.y;
      break;
    }
    if (outer < best) {
      best = outer;
      x = p.x - (vx * outer) / d;
      y = p.y - (vy * outer) / d;
    }
  }
  if (last >= 23) {
    for (let i = 1; i < detour.length; i++) {
      const a = detour[i - 1]!,
        b = detour[i]!,
        dx = b.x - a.x,
        dy = b.y - a.y;
      const u = Math.max(
        0,
        Math.min(
          1,
          ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy),
        ),
      );
      const vx = p.x - a.x - dx * u,
        vy = p.y - a.y - dy * u,
        d = Math.hypot(vx, vy);
      const excess = Math.max(0, d - a.r + radius);
      if (excess < best && best > 0) {
        best = excess;
        x = p.x - (vx * excess) / (d || 1);
        y = p.y - (vy * excess) / (d || 1);
      }
    }
  }
  // The camp lodge sits on the northwestern edge of the meadow.
  if (x < 170 + radius && y < 224 + radius) {
    if (170 - x < 224 - y) x = 170 + radius;
    else y = 224 + radius;
  }
  for (const stone of obstacles) {
    const dx = x - stone.x,
      dy = y - stone.y,
      d = Math.hypot(dx, dy),
      min = stone.r + radius;
    if (d < min) {
      x = stone.x + (d ? dx / d : 1) * min;
      y = stone.y + (d ? dy / d : 0) * min;
    }
  }
  return { x, y };
}
export function formation(stage: number, wave: number, player: Vec2) {
  const area = areas[stage]!,
    c = nodes[area.end]!;
  const group = area.waves[wave]!;
  return Array.from(group, (letter, i) => {
    const a = (i / group.length) * 2 * Math.PI + wave * 1.23 + 0.3;
    let point = { x: c.x + Math.cos(a) * 300, y: c.y + Math.sin(a) * 210 };
    if (letter === "B") point = { x: c.x, y: c.y + 65 };
    if (Math.hypot(point.x - player.x, point.y - player.y) < 190) {
      point = { x: c.x + Math.cos(a) * 112, y: c.y + Math.sin(a) * 100 };
      if (Math.hypot(point.x - player.x, point.y - player.y) < 150)
        point = { x: c.x - Math.cos(a) * 115, y: c.y - Math.sin(a) * 110 };
    }
    return { ...landing(point, rocks, 30, area.end), letter };
  });
}
export const kindOf = (code: string) =>
  code === "T"
    ? "practice"
    : "MHS".includes(code)
      ? "melee"
      : "RCL".includes(code)
        ? "ranged"
        : "boss";
