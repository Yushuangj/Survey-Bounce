import { expect, it } from "vitest";
import { Run } from "../../src/game/core/Run";
import { Enemy } from "../../src/game/core/Encounter";

function benchmark(strafe: boolean) {
  const r = new Run();
  r.enemies = [
    new Enemy(51, "practice", 550, 360, 1),
    new Enemy(52, "practice", 450, 450, 1),
  ];
  while (r.elapsed < 5000 && r.enemies.length) {
    if (r.disc.phase === "ready") r.queue(r.enemies[0]!);
    if (strafe) r.move.y = r.clock >= 180 && r.clock < 715 ? 1 : 0;
    r.advance(5);
  }
  expect(r.enemies).toHaveLength(0);
  return { ms: r.elapsed, returns: r.returns, throws: r.throws };
}
it("clears the staggered pair at least 20% faster by pulling the return line", () => {
  const stationary = benchmark(false),
    moving = benchmark(true);
  expect(moving.returns).toBe(1);
  expect(moving.throws).toBe(1);
  expect(moving.ms).toBeLessThanOrEqual(stationary.ms * 0.8);
  console.log({ stationary, moving });
});

it("chains throws and dashes 100 times without losing an action", () => {
  const r = new Run();
  for (let i = 0; i < 100; i++) {
    r.move.x = i % 2 === 0 ? 1 : -1;
    r.dashRequest = true;
    r.advance(120);
    expect(r.skill.dashCooldown.remainingMs).toBeGreaterThan(0);
    r.move.x = 0;
    r.queue({ x: r.p.x, y: 0 });
    r.advance(890);
    r.queue({ x: r.p.x, y: 0 });
    r.advance(220);
    expect(r.throws).toBe(2 * i + 2);
    r.advance(1100);
  }
});
