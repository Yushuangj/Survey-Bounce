import { describe, expect, it } from "vitest";
import { AbilityModel } from "../../src/game/core/AbilityModel";

describe("AbilityModel", () => {
  it("clamps F to one second in ultimate and keeps the remainder afterwards", () => {
    const ability = new AbilityModel();
    ability.update(1000);
    ability.consumeF();
    expect(ability.fCooldown.remainingMs).toBe(10_000);
    ability.addActualDamage(50);
    expect(ability.activateUltimate()).toBe(true);
    expect(ability.fCooldown.remainingMs).toBe(1000);
    ability.update(9600);
    expect(ability.ultimateRemainingMs).toBe(400);
    ability.consumeF();
    expect(ability.fCooldown.remainingMs).toBe(1000);
    ability.update(400);
    expect(ability.ultimateRemainingMs).toBe(0);
    expect(ability.fCooldown.remainingMs).toBeGreaterThan(0);
    expect(ability.fCooldown.remainingMs).toBeLessThan(1000);
  });
});
