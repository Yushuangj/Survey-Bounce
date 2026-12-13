import { describe, expect, it } from "vitest";
import { GAMEPLAY } from "../../src/game/config/gameplay";

describe("approved gameplay constants", () => {
  it("keeps the accepted combat baseline", () => {
    expect(GAMEPLAY.player.maxHealth).toBe(3);
    expect(GAMEPLAY.player.moveSpeed).toBe(270);
    expect(GAMEPLAY.boomerang.range).toBe(360);
    expect(GAMEPLAY.boomerang.outboundSpeed).toBe(680);
    expect(GAMEPLAY.boomerang.returnSpeed).toBe(850);
    expect(GAMEPLAY.boomerang.bufferMs).toBe(150);
    expect(GAMEPLAY.spin.durationMs).toBe(200);
    expect(GAMEPLAY.enemyFeedback.hitSlowDurationMs).toBe(350);
    expect(GAMEPLAY.enemyFeedback.hitSlowMultiplier).toBe(0.45);
    expect(GAMEPLAY.enemyFeedback.hitFlashDurationMs).toBe(140);
    expect(GAMEPLAY.enemyFeedback.attackMotionDurationMs).toBe(160);
    expect(GAMEPLAY.ultimate.maxEnergy).toBe(25);
    expect(GAMEPLAY.ultimate.durationMs).toBe(10_000);
  });
});
