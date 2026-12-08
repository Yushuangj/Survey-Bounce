import { describe, expect, it } from "vitest";
import { PlayerHealth } from "../../src/game/core/PlayerHealth";

describe("PlayerHealth", () => {
  it("accepts one damage per 800 ms window", () => {
    const health = new PlayerHealth();
    expect(health.tryDamage(1, 0)).toBe(true);
    expect(health.current).toBe(2);
    expect(health.tryDamage(1, 100)).toBe(false);
    expect(health.tryDamage(1, 800)).toBe(true);
    expect(health.current).toBe(1);
  });
});
