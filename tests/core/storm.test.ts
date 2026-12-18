import { it, expect } from "vitest";
import { Run } from "../../src/game/core/Run";
import { Enemy } from "../../src/game/core/Encounter";
import { areas } from "../../src/game/systems/EncounterDirector";
import { nodes } from "../../src/game/world";
function start() {
  const r = new Run();
  r.spear.switch(r);
  r.enemies = [];
  return r;
}
it("sweeps once, rewards the tip and respects cover", () => {
  const r = start();
  r.enemies = [390, 450, 461].map(
    (x, i) => new Enemy(i, "practice", x, 360, 6),
  );
  r.rocks = [{ x: 455, y: 360, r: 3 }];
  r.queue(r.aim);
  r.advance(300);
  expect(r.enemies.map((e) => e.hp)).toEqual([5, 4, 6]);
});
it("catches behind a spear and preserves return hits", () => {
  const r = new Run();
  r.queue(r.aim);
  r.advance(25);
  r.spear.switch(r);
  r.advance(1100);
  expect(r.spear.held).toBe(true);
  expect(r.disc.phase).toBe("ready");
  expect(r.returns).toBeGreaterThan(0);
});
it("parries once, not behind or after the window", () => {
  for (const [x, ms, hp] of [
    [400, 180, 3],
    [200, 5, 2],
    [400, 185, 2],
  ] as const) {
    const r = start();
    const e = new Enemy(1, "practice", x, 360, 6);
    r.enemies = [e];
    r.spinRequest = true;
    r.advance(ms);
    r.hurt(e);
    expect(r.health.current).toBe(hp);
    expect(e.hp).toBe(hp === 3 ? 3 : 6);
    expect(r.spear.guard).toBe(0 + (x === 200 ? 180 : 0));
  }
});
it("locks turn rate, resets both cooldowns, heals once and makes 12 thrusts", () => {
  const r = start();
  r.health.tryDamage(2, -2000);
  r.skill.fCooldown.start(2000);
  r.spear.cooldown = 3000;
  r.skill.addActualDamage(25);
  r.ultRequest = true;
  r.advance(5);
  r.aim = { x: 0, y: 360 };
  r.advance(100);
  expect(Math.abs(r.spear.angle)).toBeCloseTo(Math.PI / 6);
  expect([
    r.spear.cooldown,
    r.skill.fCooldown.remainingMs,
    r.health.current,
  ]).toEqual([0, 0, 2]);
  r.hurt();
  expect(r.health.current).toBe(2);
  r.advance(100);
  r.hurt();
  expect(r.health.current).toBe(1.5);
  r.advance(1800);
  expect(r.spear.strikes).toBe(12);
  expect(r.spear.rushing).toBe(false);
});
it("dash cancels rush without refund", () => {
  const r = start();
  r.skill.addActualDamage(25);
  r.ultRequest = true;
  r.advance(155);
  r.dashRequest = true;
  r.advance(5);
  expect(r.dash).toBeGreaterThan(0);
  expect(r.skill.isUltimateActive).toBe(false);
  expect(r.skill.energy.value).toBe(0);
});
it("walks connected islands and keeps a chapter checkpoint", () => {
  const r = start();
  r.stage = 4;
  r.retry();
  r.cleared = true;
  r.p = { ...r.portal };
  r.skill.addActualDamage(18);
  r.spear.switch(r);
  r.cross();
  expect(r.stage).toBe(5);
  expect(r.spear.held).toBe(true);
  r.retry();
  expect(r.skill.energy.value).toBe(18);
  expect(r.safe(nodes[22]!).x).toBeGreaterThan(9000);
  for (const area of areas.slice(5)) {
    expect(r.stage).toBe(area.id);
    r.p = { ...nodes[area.end]! };
    r.advance(910);
    for (const wave of area.waves) {
      expect(r.enemies.filter((e) => !e.home)).toHaveLength(wave.length);
      r.enemies = [];
      r.advance(905);
    }
    if (area.next !== null) {
      r.p = { ...nodes[r.limit]! };
      r.advance(5);
    }
  }
  expect(r.status).toBe("victory");
});

it("remembers a sighting, routes around cover and forgets a vanished player", () => {
  const r = new Run();
  r.stage = 5;
  r.retry();
  const e = new Enemy(90, "melee", 10300, 300, 10);
  e.role = "M";
  e.home = { x: e.x, y: e.y };
  r.enemies = [e];
  r.p = { x: 10100, y: 300 };
  r.advance(10);
  expect(e.ai.visible).toBe(true);
  r.rocks = [{ x: 10200, y: 300, r: 45 }];
  r.p.y = 315;
  r.advance(125);
  expect(e.ai.visible).toBe(false);
  expect(e.ai.memory?.y).toBe(300);
  expect(e.ai.waypoint?.y).not.toBe(300);
  r.p = { x: 11200, y: 340 };
  r.advance(140);
  expect(e.ai.mode).toBe("return");
  expect(e.ai.memory).toBeUndefined();
});
it("interrupts the priest before the circle strikes and opens shields on parry", () => {
  const r = start();
  const e = new Enemy(1, "ranged", 450, 360, 10);
  e.role = "L";
  e.windup = 800;
  e.ai.mark = { ...r.p };
  r.enemies = [e];
  r.hit(e, "returning", r.p);
  expect(e.ai.mark).toBeUndefined();
  expect(e.windup).toBe(0);
  const shield = new Enemy(2, "melee", 420, 360, 10);
  shield.role = "S";
  r.enemies = [shield];
  r.advance(r.stop);
  r.spinRequest = true;
  r.advance(5);
  r.hurt(shield);
  expect(shield.ai.stun).toBe(1200);
});
it("gives the falcon two distinct locked strike locations and warns before the second dive", () => {
  const r = new Run();
  r.stage = 8;
  r.retry();
  r.p = { ...nodes[40]! };
  r.advance(905);
  const e = r.enemies[0]!,
    b = e.boss!;
  e.hp = 90;
  b.time = 5;
  r.advance(5);
  expect(e.falcon?.move).toBe("bolt");
  r.p.x += 200;
  r.advance(600);
  expect(e.falcon?.marks.map((m) => m.x)).toEqual([12100, 12300]);
  r.advance(1000);
  expect(e.falcon?.marks).toHaveLength(0);
  e.hp = 25;
  b.state = "track";
  b.time = 5;
  r.advance(1415);
  expect(b.state).toBe("warn");
  expect(e.falcon?.second).toBe(true);
});
it("keeps the two chapters separate even for a blink aimed at the gap", () => {
  const r = start();
  r.stage = 4;
  r.retry();
  r.cleared = true;
  r.cross();
  expect(r.stage).toBe(4);
  expect(r.safe(nodes[23]!).x).toBeLessThan(7300);
  r.p = { ...r.portal };
  r.cross();
  expect(r.safe({ x: 10700, y: 690 })).toEqual({ x: 10700, y: 690 });
  expect(r.safe({ x: 10700, y: 525 }).y).not.toBe(525);
});
