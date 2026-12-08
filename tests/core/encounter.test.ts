import { describe, expect, it } from "vitest";
import { countEnemies } from "../../src/game/systems/EncounterDirector";

describe("encounter composition", () => {
  it("contains 20 enemies and 51 pre-final HP", () => {
    expect(countEnemies()).toEqual({ total: 20, preFinalHp: 51 });
  });
});
