import { describe, expect, it } from "vitest";
import { EnemyBrain } from "../../src/game/core/EnemyBrain";

describe("EnemyBrain", () => {
  it("chases at detection range and attacks only in range", () => {
    const brain = new EnemyBrain("melee");
    expect(brain.nextDecision(321)).toBe("wander");
    expect(brain.nextDecision(200)).toBe("chase");
    expect(brain.nextDecision(56)).toBe("attack");
  });
});
