import { it, expect } from "vitest";
import { Arena } from "../../src/arena/simulation";
import { duration } from "../../src/arena/map";
function duel() {
  const g = new Arena();
  g.advance(3000);
  const a = g.players[0]!,
    b = g.players[1]!;
  a.p = { x: 1450, y: 1000 };
  b.p = { x: 1700, y: 1000 };
  return { g, a, b };
}
const cmd = (seq: number, key: string) => ({
  seq,
  time: 0,
  key,
  x: 0,
  y: 0,
  ax: 1800,
  ay: 1000,
});
it("two owners, two discs, blink only to own position", () => {
  const { g, a, b } = duel();
  a.input(cmd(1, "fire"));
  b.input({ ...cmd(1, "fire"), ax: 1200 });
  g.advance(260);
  const dest = a.blinkTarget();
  expect(b.disc.position.x).toBeLessThan(1700);
  a.input(cmd(2, "f"));
  g.advance(5);
  expect(a.p).toEqual(dest);
  expect(a.skill.canUseF()).toBe(false);
  expect(b.skill.canUseF()).toBe(true);
  expect(b.disc.isMoving).toBe(true);
  expect(a.stop + b.stop).toBe(0);
  expect(b.health.current).toBe(5);
  expect(a.skill.energy.value).toBe(3);
});
it("buy only once per input and keep upgrades through death", () => {
  const { g, a, b } = duel();
  a.coins = 400;
  a.input(cmd(1, "1"));
  a.input(cmd(1, "1"));
  a.input(cmd(2, "2"));
  expect(a.coins).toBe(280);
  expect(a.health.current).toBe(10);
  g.advance(5);
  a.hit(b.proxy, "outbound", a.p);
  expect(b.health.current).toBe(6.8);
  g.advance(1000);
  b.hurt(a.p, 8);
  g.advance(5);
  expect(a.score).toBe(60);
  expect(a.kills).toBe(1);
  a.hurt(b.p, 10);
  g.advance(5005);
  expect(a.health.current).toBe(10);
  expect(a.levels).toEqual([1, 1, 0, 0]);
  a.hurt();
  expect(a.health.current).toBe(10);
  a.input(cmd(3, "fire"));
  a.hurt();
  expect(a.health.current).toBe(9);
});
it("neutral respawn, boss warning, single boss, deterministic tie", () => {
  const { g, a } = duel();
  const e = g.mobs.get(0)!;
  g.kill(e, a);
  expect(a.coins).toBe(15);
  g.advance(19995);
  expect(g.mobs.has(0)).toBe(false);
  g.advance(5);
  expect(g.mobs.has(0)).toBe(true);
  g.time = 134995;
  g.advance(5);
  expect(g.events.some((e) => e.kind === "warning")).toBe(true);
  g.time = 149995;
  g.advance(5);
  const boss = g.mobs.get(6)!;
  expect(boss.boss).toBeDefined();
  g.kill(boss, a);
  g.advance(1000);
  expect(g.mobs.has(6)).toBe(false);
  expect(a.score).toBe(130);
  g.time = duration - 5;
  g.advance(5);
  expect(g.winner).toBe(0);
});
it.each([
  [0, 0, -1],
  [1, 0, 0],
  [0, -1, 1],
])("score tie, kills %i, damage diff %i", (kills, damage, winner) => {
  const { g, a, b } = duel();
  a.kills = kills!;
  b.dealt = -damage!;
  g.time = duration - 5;
  g.advance(5);
  expect(g.winner).toBe(winner);
});
it("equal inputs at different batching produce equal snapshots", () => {
  const first = duel(),
    second = duel();
  for (const { a } of [first, second]) a.input(cmd(1, "fire"));
  first.g.advance(1200);
  for (let i = 0; i < 60; i++) second.g.advance(20);
  expect(first.g.snapshot()).toEqual(second.g.snapshot());
});
