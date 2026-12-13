import { it, expect } from "vitest";
import { Run } from "../../src/game/core/Run";
import { GAMEPLAY as G } from "../../src/game/config/gameplay";
it("on burst heal once, keep in-flight throw, 1.35 both ways and no overheal", () => {
  const r = new Run();
  r.hurt({ x: 300, y: 0 });
  r.ultRequest = true;
  r.advance(5);
  expect(r.health.current).toBe(2);
  r.queue({ x: 300, y: 600 });
  r.advance(175);
  const first = r.disc.position.y;
  r.skill.addActualDamage(25);
  r.ultRequest = true;
  r.advance(100);
  expect(r.disc.position.y - first).toBeCloseTo(91.8);
  expect(r.health.current).toBe(3);
  r.advance(240);
  const p = r.disc.position.y;
  r.advance(100);
  expect(p - r.disc.position.y).toBeCloseTo(114.75);
  r.advance(450);
  r.hurt();
  r.ultRequest = true;
  r.advance(100);
  expect(r.health.current).toBe(2);
  expect(G.spin.damage).toBe(3);
});
it("allows movement and throwing throughout a spawn warning", () => {
  const r = new Run();
  r.transition = 900;
  r.move.x = 1;
  r.queue({ x: 300, y: 0 });
  r.advance(300);
  expect(r.p.x).toBeCloseTo(381);
  expect(r.disc.phase).toBe("outbound");
});
it("100 input sequences teleport once and accept subsequent throws", () => {
  const r = new Run();
  for (let n = 0; n < 100; n++) {
    r.move.y = n % 2 ? 1 : -1;
    r.dashRequest = true;
    r.advance(120);
    r.move.y = 0;
    r.queue({ x: r.p.x, y: 0 });
    r.advance(65);
    r.spinRequest = true;
    r.advance(5);
    expect(r.spin).toBe(195);
    r.advance(200);
    r.queue({ x: r.p.x, y: 0 });
    r.advance(5100);
    expect(r.throws).toBe(2 * n + 2);
  }
});
import { landing, formation } from "../../src/game/systems/EncounterDirector";
import { nodes, rocks } from "../../src/game/world";
it("blinks across the wall to the marked destination", () => {
  const r = new Run();
  r.p = { x: 950, y: 310 };
  r.queue({ x: 1500, y: 310 });
  r.enemies = [];
  r.advance(470);
  const target = r.blinkTarget();
  expect(r.disc.position.x).toBeGreaterThan(1200);
  r.spinRequest = true;
  r.advance(5);
  expect(r.p).toEqual(target);
  expect(r.p.x).toBeCloseTo(1222);
});
it("never lets a stone push the explorer past the shore", () => {
  for (const stone of rocks)
    for (let a = 0; a < 6.28; a += 0.1) {
      const p = landing({ x: stone.x + Math.cos(a), y: stone.y + Math.sin(a) });
      const q = landing(p, []);
      expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(0.001);
    }
});
it("keeps spawn positions apart and blocks the first exit until cleared", () => {
  const r = new Run();
  const [a, b] = formation(0, 0, { x: 1325, y: 360 });
  expect(Math.hypot(a!.x - b!.x, a!.y - b!.y)).toBeGreaterThan(100);
  expect(r.safe(nodes[5]!).x).toBeLessThan(2200);
  r.cleared = true;
  expect(r.safe(nodes[5]!).x).toBe(2670);
});
it("does not freeze held movement or reset a flying disc when a wave actually clears", () => {
  const r = new Run();
  r.fighting = true;
  r.enemies = [];
  r.move.x = 1;
  r.queue({ x: 300, y: 0 });
  r.advance(5);
  expect(r.transition).toBe(900);
  r.advance(890);
  expect(r.p.x).toBeGreaterThan(530);
  expect(r.disc.phase).toBe("returning");
  r.advance(15);
  expect(r.move.x).toBe(1);
  expect(r.enemies.length).toBeGreaterThan(0);
});
it("keeps a cleared gate open on backtracking and saves exactly one new checkpoint", () => {
  const r = new Run();
  r.cleared = true;
  r.health.tryDamage(1, 0);
  r.skill.addActualDamage(14);
  r.p = { x: 2620, y: 344 };
  r.move.x = 1;
  r.advance(5);
  expect(r.stage).toBe(1);
  expect(r.health.current).toBe(3);
  expect(r.p.x).toBeCloseTo(2621.35);
  r.move.x = -1;
  r.advance(1600);
  expect(r.p.x).toBeLessThan(2240);
  expect(r.stage).toBe(1);
  expect(r.fighting).toBe(false);
  r.skill.addActualDamage(5);
  r.retry();
  expect(r.skill.energy.value).toBe(14);
  expect(r.p).toEqual({ x: 2670, y: 335 });
});
it("preserves an outgoing disc when burst expires and never overheals", () => {
  const r = new Run();
  r.skill.addActualDamage(25);
  r.ultRequest = true;
  r.advance(5); // First tick accepts Space and starts the ten-second timer.
  r.advance(9840);
  expect(r.heals).toBe(0);
  expect(r.health.current).toBe(3);
  r.queue({ x: 300, y: 0 });
  r.advance(155);
  const pos = r.disc.position.y;
  r.advance(5);
  expect(r.disc.phase).toBe("outbound");
  expect(pos - r.disc.position.y).toBeCloseTo(3.4);
});
it("keeps idle roadside groups local even when the explorer passes them", () => {
  const r = new Run();
  r.stage = 1;
  r.retry();
  const foe = r.enemies[0]!;
  expect(foe.home).toBeDefined();
  r.p = { x: 3700, y: 305 };
  r.advance(2500);
  expect(Math.hypot(foe.x - foe.home!.x, foe.y - foe.home!.y)).toBeLessThan(
    490,
  );
  expect(r.fighting).toBe(false);
});
