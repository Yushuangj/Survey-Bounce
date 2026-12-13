import { describe, expect, it } from "vitest";
import { AbilityModel } from "../../src/game/core/AbilityModel";

describe("AbilityModel", () => {
  it("refreshes F on activation and keeps the remainder afterwards", () => {
    const ability = new AbilityModel();
    ability.update(1000);
    ability.consumeF();
    expect(ability.fCooldown.remainingMs).toBe(5000);
    ability.addActualDamage(50);
    expect(ability.activateUltimate()).toBe(true);
    expect(ability.fCooldown.remainingMs).toBe(0);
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

it("refreshes even a short cooldown only on a successful activation", () => {
  const a = new AbilityModel();
  a.consumeF();
  a.update(4800);
  expect(a.activateUltimate()).toBe(false);
  expect(a.fCooldown.remainingMs).toBe(200);
  a.addActualDamage(25);
  expect(a.activateUltimate()).toBe(true);
  expect(a.canUseF()).toBe(true);
  a.consumeF();
  a.addActualDamage(25);
  expect(a.activateUltimate()).toBe(false);
  expect(a.fCooldown.remainingMs).toBe(1000);
});
