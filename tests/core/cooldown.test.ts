import { describe, expect, it } from "vitest";
import { Cooldown } from "../../src/game/core/Cooldown";

describe("Cooldown", () => {
  it("counts down in game time and clamps at zero", () => {
    const cooldown = new Cooldown();
    expect(cooldown.ready).toBe(true);
    cooldown.start(1000);
    cooldown.update(400);
    expect(cooldown.remainingMs).toBe(600);
    expect(cooldown.ready).toBe(false);
    cooldown.update(700);
    expect(cooldown.remainingMs).toBe(0);
    expect(cooldown.ready).toBe(true);
  });
});
