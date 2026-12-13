import { describe, expect, it } from "vitest";
import { BoomerangModel } from "../../src/game/core/BoomerangModel";

describe("BoomerangModel", () => {
  it("flies to range, returns to the live player position and allows a later re-hit", () => {
    const model = new BoomerangModel();
    expect(model.throwAt({ x: 100, y: 100 }, { x: 1, y: 0 }, 0)).toBe(true);
    model.update(700, { x: 100, y: 100 });
    expect(model.phase).toBe("returning");
    model.update(600, { x: 220, y: 100 });
    expect(model.phase).toBe("ready");

    model.throwAt({ x: 100, y: 100 }, { x: 1, y: 0 }, 2000);
    expect(model.canDamage(7, 2000)).toBe(true);
    model.markDamaged(7, 2000);
    expect(model.canDamage(7, 2299)).toBe(false);
    expect(model.canDamage(7, 2300)).toBe(false);
    model.update(530, { x: 100, y: 100 });
    expect(model.canDamage(7, 2301)).toBe(true);
  });

  it("cannot throw while out and can spin only while moving", () => {
    const model = new BoomerangModel();
    expect(model.activateSpin()).toBe(false);
    model.throwAt({ x: 0, y: 0 }, { x: 1, y: 0 }, 0);
    expect(model.throwAt({ x: 0, y: 0 }, { x: 1, y: 0 }, 1)).toBe(false);
    model.update(100, { x: 0, y: 0 });
    const activationPosition = { ...model.position };
    expect(model.activateSpin()).toBe(true);
    expect(model.phase).toBe("spinning");
    expect(model.position).toEqual(activationPosition);
  });
});
