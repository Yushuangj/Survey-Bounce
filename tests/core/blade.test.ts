import { expect, it } from "vitest";
import { Run } from "../../src/game/core/Run";
import { Enemy } from "../../src/game/core/Encounter";

it.each([0, 0.01])(
  "uses the full swept radius on both legs at offset %f",
  (extra) => {
    const r = new Run();
    const e = new Enemy(90, "practice", 469, 360, 10);
    e.y += e.radius + 40 + extra;
    r.enemies = [e];
    r.skill.addActualDamage(25);
    r.ultRequest = true;
    r.queue({ x: 800, y: 360 });
    r.advance(395);
    expect(e.hp).toBe(extra ? 10 : 9);
    r.advance(600);
    expect(e.hp).toBe(extra ? 10 : 7);
  },
);
it("takes the latest aim on release at 70ms and allows movement", () => {
  const r = new Run();
  r.move.x = 1;
  r.queue({ x: 1000, y: 360 });
  r.advance(65);
  expect(r.throws).toBe(0);
  expect(r.p.x).toBeGreaterThan(300);
  r.aim = { x: r.p.x, y: 100 };
  r.advance(5);
  expect(r.throws).toBe(1);
  r.advance(100);
  expect(r.disc.position.y).toBeCloseTo(292);
});
it("buffers F during windup and clears it on dash or pause", () => {
  for (const interrupt of ["dash", "pause", "none"]) {
    const r = new Run();
    r.queue({ x: 800, y: 360 });
    r.advance(15);
    r.spinRequest = true;
    r.advance(15);
    if (interrupt === "dash") r.dashRequest = true;
    if (interrupt === "pause") r.clearInput();
    r.advance(40);
    expect(r.spin).toBe(interrupt === "none" ? 195 : 0);
    expect(r.throws).toBe(interrupt === "none" ? 1 : 0);
    if (interrupt === "dash") expect(r.dash).toBeGreaterThan(0);
  }
});
it("one impact per second, directional recoil, no extension on repeated hits", () => {
  const r = new Run();
  r.enemies = [];
  r.hurt({ x: 100, y: 360 });
  r.hurt({ x: 600, y: 360 });
  r.advance(140);
  expect(r.p.x).toBeCloseTo(320);
  expect(r.effects.filter((e) => e.type === "hurt")).toHaveLength(1);
  r.advance(855);
  r.hurt();
  expect(r.health.current).toBe(2);
  r.advance(5);
  r.hurt();
  expect(r.health.current).toBe(1);
});
it("recoil stops at the wall and leaves input enabled", () => {
  const r = new Run(() => [{ x: 375, y: 360, r: 50 }]);
  r.hurt({ x: 0, y: 360 });
  r.advance(140);
  expect(r.p.x).toBeCloseTo(307);
  r.move.x = -1;
  r.queue({ x: 900, y: 360 });
  r.advance(80);
  expect(r.p.x).toBeLessThan(300);
  expect(r.throws).toBe(1);
});

it("projects a blink back inside the locked road limit", () => {
  const r = new Run();
  const end = r.direction;
  r.p = r.safe({ x: 1e4, y: end.y });
  r.queue({ x: r.p.x + 500, y: r.p.y });
  r.enemies = [];
  r.advance(300);
  const dest = r.blinkTarget();
  expect(dest.x).toBeLessThan(r.disc.position.x - 100);
  r.spinRequest = true;
  r.advance(5);
  expect(r.p).toEqual(dest);
  expect(r.stage).toBe(0);
  expect(r.cleared).toBe(false);
});

it("can spin on the same tick that Space refreshes F", () => {
  const r = new Run();
  r.skill.consumeF();
  r.queue({ x: 800, y: 360 });
  r.advance(220);
  const target = r.blinkTarget();
  r.skill.addActualDamage(25);
  r.ultRequest = r.spinRequest = true;
  r.advance(5);
  expect(r.p).toEqual(target);
  expect(r.spin).toBeGreaterThan(0);
  expect(r.skill.fCooldown.remainingMs).toBe(1000);
});
