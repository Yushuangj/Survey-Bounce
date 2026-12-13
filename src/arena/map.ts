import type { Vec2 } from "../game/types";
export const bases = [
  { x: 260, y: 1000 },
  { x: 2940, y: 1000 },
];
export const map = {
  width: 3200,
  height: 2000,
  rocks: [
    [750, 1000, 105],
    [2450, 1000, 105],
    [1240, 725, 112],
    [1960, 1275, 112],
    [1240, 1275, 112],
    [1960, 725, 112],
    [910, 350, 68],
    [2290, 1650, 68],
    [910, 1650, 68],
    [2290, 350, 68],
  ].map(([x, y, r]) => ({ x: x!, y: y!, r: r! })),
};
export const camps = [
  [695, 580],
  [2505, 1420],
  [695, 1420],
  [2505, 580],
  [1600, 285],
  [1600, 1715],
  [1600, 1000],
].map(([x, y], i) => ({ x: x!, y: y!, tier: i < 4 ? 0 : i < 6 ? 1 : 2 }));
export function landing({ x, y }: Vec2, r = 18) {
  x = Math.min(map.width - r, Math.max(r, x));
  y = Math.min(map.height - r, Math.max(r, y));
  for (const a of map.rocks) {
    const dx = x - a.x,
      dy = y - a.y,
      d = Math.hypot(dx, dy);
    if (d < a.r + r) {
      x = a.x + (d ? dx / d : 1) * (a.r + r);
      y = a.y + (d ? dy / d : 0) * (a.r + r);
    }
  }
  return { x, y };
}
export const prices = [60, 100, 150];
export const caps = [3, 3, 2, 3];
export const rewards = [
  [10, 15, 20000],
  [35, 40, 45000],
  [120, 100, Infinity],
  [60, 50, 5000],
] as const;
export const duration = 300000;
export type InputCommand = {
  seq: number;
  time: number;
  x: number;
  y: number;
  ax: number;
  ay: number;
  key: string;
};
