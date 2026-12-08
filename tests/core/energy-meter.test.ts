import { describe, expect, it } from "vitest";
import { EnergyMeter } from "../../src/game/core/EnergyMeter";

describe("EnergyMeter", () => {
  it("adds actual damage, caps at 50 and consumes all", () => {
    const energy = new EnergyMeter(50);
    energy.addActualDamage(32);
    energy.addActualDamage(30);
    expect(energy.value).toBe(50);
    expect(energy.isReady).toBe(true);
    energy.consumeAll();
    expect(energy.value).toBe(0);
  });
});
