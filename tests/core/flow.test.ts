import { it, expect } from "vitest";
import { Run } from "../../src/game/core/Run";
const aim = { x: 300, y: 160 };
it("accepts the final 150ms once, never after a pause clear", () => {
  const run = new Run();
  for (let i = 1; i <= 200; i++) {
    run.queue(aim);
    run.advance(70);
    expect(run.throws).toBe(i);
    run.advance(800);
    run.queue(aim);
    run.advance(230);
    expect(run.throws).toBe(i + 1);
    run.queue(aim);
    run.clearInput();
    run.advance(1100);
    expect(run.throws).toBe(i + 1);
    i++;
  }
});
it.each([30, 60, 120])("moves 270px/s and dashes 145px at %i fps", (fps) => {
  const r = new Run();
  const x = r.p.x;
  r.move.x = 1;
  for (let i = 0; i < fps; i++) r.advance(1000 / fps);
  expect(r.p.x - x).toBeCloseTo(270);
  r.dashRequest = true;
  r.advance(120);
  expect(r.p.x - x).toBeCloseTo(415);
});
it.each([150, 155])("counts hit pause in the %i ms buffer boundary", (ms) => {
  const run = new Run();
  run.queue(aim);
  run.advance(995 - (ms - 50));
  run.freeze(50);
  run.queue(aim);
  run.advance(ms + 70);
  expect(run.throws).toBe(ms === 150 ? 2 : 1);
});
it("keeps a buffered rethrow when clearing a wave", () => {
  const run = new Run();
  run.enemies.length = 1;
  run.enemies[0]!.home = undefined;
  run.fighting = true;
  run.enemies[0]!.x = 340;
  run.queue({ x: 700, y: 360 });
  run.advance(940);
  run.queue(aim);
  run.advance(260);
  expect(run.transition).toBeGreaterThan(0);
  expect(run.throws).toBe(2);
});
