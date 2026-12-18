import { expect, it } from "vitest";
import { Run } from "../../src/game/core/Run";
import { RockBeast } from "../../src/game/core/RockBeast";

it("resets a failed area without carrying pending input or losing run history", () => {
  const r = new Run();
  r.stage = 3;
  r.retry();
  r.queue({ x: 980, y: 300 });
  r.spinRequest = true;
  r.best = 9;
  r.taken = 3;
  r.returns = 14;
  r.status = "defeat";
  r.retry();
  r.advance(25);
  expect([r.wave, r.stage, r.health.current, r.throws, r.spin]).toEqual([
    0, 3, 3, 0, 0,
  ]);
  expect([r.best, r.taken, r.returns]).toEqual([9, 3, 14]);
});
it("keeps the projected teleport outside the stone even at its centre", () => {
  const r = new Run(() => [{ x: 490, y: 360, r: 50 }]);
  r.queue({ x: 900, y: 360 });
  r.advance(350);
  r.spinRequest = true;
  r.advance(5);
  expect(Math.hypot(r.p.x - 490, r.p.y - 360)).toBeGreaterThanOrEqual(68);
  expect(r.spin).toBeGreaterThan(0);
});
it("locks the charge direction during warning, combines attacks after half HP, then opens a stun window", () => {
  const b = new RockBeast();
  const pos = { x: 880, y: 360 };
  const player = { x: 220, y: 360 };
  const states = new Set<string>();
  for (let ms = 0; ms < 5000; ms += 5) {
    b.update(5, pos, player, true);
    states.add(b.state);
    if (b.state === "warn" && !b.pulse) {
      player.y = 600;
      expect(b.angle).toBe(Math.PI);
    }
    if (b.state === "stun") break;
  }
  expect([...states]).toEqual(["track", "warn", "charge", "quake", "stun"]);
  expect(b.time).toBe(1350);
});
it("allows an ordinary frontal throw to finish a stunned boss without a back hit", () => {
  const run = new Run();
  run.stage = 4;
  run.retry();
  run.p = { x: 6400, y: 90 };
  run.advance(910);
  const beast = run.enemies[0]!;
  beast.boss!.state = "stun";
  beast.boss!.time = 1300;
  beast.hp = 2;
  beast.x = 6600;
  beast.y = 90;
  run.queue({ x: 6650, y: 90 });
  run.advance(380);
  expect(run.returns).toBe(0);
  expect(run.transition).toBeGreaterThan(0);
  run.advance(1800);
  expect(run.status).toBe("play");
  expect(run.gate).toBe(true);
  run.p = { ...run.portal };
  run.cross(true);
  expect(run.status).toBe("victory");
});
