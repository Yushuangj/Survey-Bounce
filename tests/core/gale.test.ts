import { describe, it, expect } from "vitest";
import { BoomerangModel } from "../../src/game/core/BoomerangModel";
import { Run } from "../../src/game/core/Run";
import { Arena } from "../../src/arena/simulation";
describe("gale projection", () => {
  for (const boost of [false, true])
    for (const a of [0, 30, 45, 60, 90, 135, 180]) {
      it("locks " + a + " degrees burst=" + boost, () => {
        const b = new BoomerangModel(),
          p = { x: 0, y: 0 },
          v = boost ? 918 : 680;
        b.setSpeedMultiplier(boost ? 1.35 : 1);
        b.throwAt(
          p,
          { x: 1, y: 0 },
          0,
          {
            x: Math.cos((a * Math.PI) / 180),
            y: Math.sin((a * Math.PI) / 180),
          },
          boost,
        );
        const r =
          (360 * v) / (v - 270 * Math.max(0, Math.cos((a * Math.PI) / 180)));
        expect(b.lockedRange).toBeCloseTo(r, 6);
        b.update(200, p);
        b.setSpeedMultiplier(boost ? 1 : 1.35);
        b.update(1000, { x: -260, y: 70 });
        expect(b.position.x).toBeCloseTo(r, 6);
        expect(b.phase).toBe("returning");
        b.update(3000, p);
        expect(b.lockedRange).toBe(360);
      });
    }
  it("uses release tick movement and ignores later dash and turn", () => {
    const r = new Run();
    r.queue({ x: 1000, y: r.p.y });
    r.advance(60);
    r.move.x = 1;
    r.advance(10);
    expect(r.disc.lockedRange).toBeCloseTo(597.07, 1);
    r.move.x = -1;
    r.dashRequest = true;
    r.advance(120);
    expect(r.disc.lockedRange).toBeCloseTo(597.07, 1);
    r.spinRequest = true;
    r.advance(5);
    expect(r.disc.lockedRange).toBe(360);
  });
  it("independent server range", () => {
    const a = new Arena();
    a.advance(3010);
    for (const p of a.players) {
      p.queue({ x: p.p.x + 250, y: p.p.y });
      p.inputAt = a.time;
    }
    a.players[0]!.move.x = 1;
    a.advance(75);
    expect(a.snapshot().players[0]!.range).toBeCloseTo(597.07, 1);
    expect(a.snapshot().players[1]!.range).toBe(360);
  });
});
