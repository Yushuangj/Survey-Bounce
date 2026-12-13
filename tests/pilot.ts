import type { debugApi } from "../src/game/debug";
type Snapshot = ReturnType<ReturnType<typeof debugApi>["snapshot"]>;
export function guide(s: Snapshot) {
  const x = s.playerX,
    y = s.playerY;
  const distance = (p: { x: number; y: number }) =>
    Math.hypot(p.x - x, p.y - y);
  const near = s.targets
    .filter((e) => !e.optional || distance(e) < 370)
    .sort((a, b) => distance(a) - distance(b));
  const target = near[0];
  const e = target ?? { ...s.goal, state: "", optional: false, kind: "" };
  const d = distance(e),
    angle = Math.atan2(e.y - y, e.x - x);
  let dx = 0,
    dy = 0;
  if (!s.fighting || !target) {
    dx = s.goal.x - x;
    dy = s.goal.y - y;
    const length = Math.hypot(dx, dy) || 1;
    dx /= length;
    dy /= length;
  } else {
    const head = d > 295 ? 1 : d < 135 ? -1 : 0;
    dx = head * Math.cos(angle);
    dy = head * Math.sin(angle);
    if (
      s.shots.some((q) => distance(q) < 175) ||
      e.state === "warn" ||
      e.state === "charge"
    ) {
      const side =
        (x - s.goal.x) * Math.sin(angle) - (y - s.goal.y) * Math.cos(angle) > 0
          ? 1
          : -1;
      dx = -Math.sin(angle) * side;
      dy = Math.cos(angle) * side;
    }
    if (x < s.goal.x - 340 && dx <= 0) dx = 0.75;
    if (x > s.goal.x + 340 && dx >= 0) dx = -0.75;
    if (y < s.goal.y - 285 && dy <= 0) dy = 0.75;
    if (y > s.goal.y + 285 && dy >= 0) dy = -0.75;
  }
  const keys: string[] = [];
  if (Math.abs(dx) > 0.29) keys.push(dx < 0 ? "a" : "d");
  if (Math.abs(dy) > 0.29) keys.push(dy < 0 ? "w" : "s");
  const dash =
    !s.dashCooldownMs &&
    (s.shots.some((q) => distance(q) < 62) ||
      near.some((a) => a.windup > 0 && a.windup < 155 && distance(a) < 110) ||
      (e.state === "charge" && d < 165) ||
      (e.state === "quake" && d < 200));
  const fire =
    !!target &&
    d < 395 &&
    (s.boomerangPhase === "ready" ||
      (s.boomerangPhase === "returning" &&
        Math.hypot(s.boomerangX - x, s.boomerangY - y) < 102));
  const spin =
    !s.fCooldownMs &&
    s.stage !== 4 &&
    s.boomerangPhase === "outbound" &&
    near.filter((a) => Math.hypot(s.boomerangX - a.x, s.boomerangY - a.y) < 118)
      .length >= 2;
  return {
    keys,
    fire,
    spin,
    dash,
    ult: s.energy === 25 && !s.ultimateRemainingMs && s.fighting,
    aim: { x: e.x, y: e.y },
  };
}
